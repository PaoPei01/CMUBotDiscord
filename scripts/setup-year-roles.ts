type DiscordRole = {
  color: number;
  id: string;
  name: string;
  position: number;
};

type YearRoleDef = {
  code: string;
  color: number;
  name: string;
};

const YEAR_ROLES: YearRoleDef[] = [
  { code: "y1", color: 0x34d399, name: "🌱 ปี 1" },
  { code: "y2", color: 0x10b981, name: "🌿 ปี 2" },
  { code: "y3", color: 0x059669, name: "🌳 ปี 3" },
  { code: "y4", color: 0x6366f1, name: "🎓 ปี 4" },
  { code: "y5", color: 0x8b5cf6, name: "🩺 ปี 5" },
  { code: "y6", color: 0xa855f7, name: "🏅 ปี 6" },
  { code: "grad", color: 0x3b82f6, name: "📘 บัณฑิตศึกษา" },
  { code: "alumni", color: 0x94a3b8, name: "🏛️ ศิษย์เก่า มช." }
];

const DISCORD_API_BASE = "https://discord.com/api/v10";

function requireEnv(candidates: string[]): string {
  for (const name of candidates) {
    const value = process.env[name]?.trim();
    if (value) {
      return value;
    }
  }
  throw new Error(`${candidates.join(" or ")} is required`);
}

function normalizeName(name: string): string {
  return name.replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/gu, " ").trim().toLowerCase();
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function discordRequest<T>(
  botToken: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bot ${botToken}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${DISCORD_API_BASE}${path}`, {
      ...init,
      headers
    });

    if (response.status === 429) {
      const payload = (await response.json().catch(() => ({}))) as { retry_after?: number };
      const retryMs = Math.ceil((payload.retry_after ?? 1.5) * 1000) + 250;
      await sleep(retryMs);
      continue;
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Discord API ${path} failed (${response.status}): ${body}`);
    }

    if (response.status === 204) {
      return undefined;
    }

    const text = await response.text();
    return (text.trim() ? JSON.parse(text) : undefined) as T;
  }

  throw new Error(`Discord API ${path} exceeded retry limit`);
}

async function patchSupabaseYearRoles(guildId: string, yearRoleIds: Record<string, string>): Promise<boolean> {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/u, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return false;
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/guild_settings?guild_id=eq.${encodeURIComponent(guildId)}`,
    {
      body: JSON.stringify({
        updated_at: new Date().toISOString(),
        year_role_ids: yearRoleIds
      }),
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      method: "PATCH"
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase patch failed (${response.status}): ${text}`);
  }
  return true;
}

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const botToken = requireEnv(["DISCORD_BOT_TOKEN", "DISCORD_TOKEN"]);
  const guildId = process.env.DISCORD_GUILD_ID?.trim() || "1347892298624794727";

  console.log(`Mode: ${apply ? "APPLY" : "DRY-RUN (no changes)"}`);
  console.log(`Guild ID: ${guildId}`);

  const existingRoles = await discordRequest<DiscordRole[]>(botToken, `/guilds/${guildId}/roles`);
  const yearRoleIds: Record<string, string> = {};

  for (const def of YEAR_ROLES) {
    const targetNorm = normalizeName(def.name);
    const matched = existingRoles.find(
      (role) => role.name === def.name || normalizeName(role.name) === targetNorm
    );

    if (matched) {
      yearRoleIds[def.code] = matched.id;
      console.log(`[REUSE ROLE] ${def.code}: ${matched.name} (${matched.id})`);
      continue;
    }

    if (!apply) {
      yearRoleIds[def.code] = `DRY_ROLE_${def.code}`;
      console.log(`[CREATE ROLE] ${def.code}: ${def.name}`);
      continue;
    }

    const created = await discordRequest<DiscordRole>(botToken, `/guilds/${guildId}/roles`, {
      body: JSON.stringify({
        color: def.color,
        hoist: false,
        mentionable: false,
        name: def.name
      }),
      method: "POST"
    });
    yearRoleIds[def.code] = created.id;
    console.log(`[CREATED ROLE] ${def.code}: ${created.name} (${created.id})`);
    await sleep(300);
  }

  console.log("\n=== Supabase SQL Update Snippet ===");
  console.log(
    `update public.guild_settings set year_role_ids = '${JSON.stringify(yearRoleIds)}'::jsonb, updated_at = now() where guild_id = '${guildId}';`
  );

  if (apply) {
    const patched = await patchSupabaseYearRoles(guildId, yearRoleIds);
    if (patched) {
      console.log("\n[SYNCED] Updated public.guild_settings.year_role_ids in Supabase.");
    } else {
      console.log(
        "\n[NOTE] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not provided; paste the SQL snippet above into Supabase SQL Editor."
      );
    }
  } else {
    console.log("\nNote: Dry-run only. Re-run with --apply to create the roles.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
});
