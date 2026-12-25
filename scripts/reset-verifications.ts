type DiscordRole = {
  id: string;
  name: string;
  permissions: string;
};

type DiscordGuild = {
  id: string;
  owner_id: string;
};

type DiscordGuildMember = {
  roles: string[];
  user: {
    bot?: boolean;
    id: string;
    username: string;
  };
};

type SupabaseGuildSettings = {
  dek_cmu_role_id: string | null;
  guild_id: string;
  outsider_role_id: string | null;
  staff_role_id: string | null;
  unverified_role_id: string | null;
  year_role_ids?: Record<string, string> | null;
};

type SupabaseFaculty = {
  code: string;
  discord_role_id: string | null;
};

const DISCORD_API_BASE = "https://discord.com/api/v10";
const ADMINISTRATOR_BIT = 0x8n;
const YEAR_ROLE_NAME_PATTERNS = [
  "ปี 1",
  "ปี 2",
  "ปี 3",
  "ปี 4",
  "ปี 5",
  "ปี 6",
  "บัณฑิตศึกษา",
  "ศิษย์เก่า มช."
];

function requireEnv(candidates: string[]): string {
  for (const name of candidates) {
    const value = process.env[name]?.trim();
    if (value) {
      return value;
    }
  }
  throw new Error(`${candidates.join(" or ")} is required`);
}

function getArgValue(flag: string): string | null {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return null;
  }
  return process.argv[index + 1]?.trim() ?? null;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function discordRequest<T>(
  botToken: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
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
      console.log(`[RATE LIMIT] waiting ${retryMs}ms...`);
      await sleep(retryMs);
      continue;
    }

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Discord API ${path} failed (${response.status}): ${text}`);
    }

    if (response.status === 204) {
      return undefined;
    }

    const text = await response.text();
    return (text.trim() ? JSON.parse(text) : undefined) as T;
  }

  throw new Error(`Discord API ${path} exceeded retry limit`);
}

async function supabaseFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T | null> {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/u, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  const headers = new Headers(init.headers);
  headers.set("apikey", serviceRoleKey);
  headers.set("Authorization", `Bearer ${serviceRoleKey}`);
  headers.set("Content-Type", "application/json");

  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase REST ${path} failed (${response.status}): ${text}`);
  }

  if (response.status === 204) {
    return null;
  }

  const body = await response.text();
  return body.trim() ? (JSON.parse(body) as T) : null;
}

async function fetchAllMembers(botToken: string, guildId: string): Promise<DiscordGuildMember[]> {
  const members: DiscordGuildMember[] = [];
  let after = "0";

  for (let page = 0; page < 50; page += 1) {
    const batch = await discordRequest<DiscordGuildMember[]>(
      botToken,
      `/guilds/${guildId}/members?limit=1000&after=${after}`
    );
    if (batch.length === 0) {
      break;
    }
    members.push(...batch);
    after = batch[batch.length - 1]?.user.id ?? after;
    if (batch.length < 1000) {
      break;
    }
    await sleep(300);
  }

  return members;
}

function hasAdminBit(roleIds: string[], roleMap: Map<string, DiscordRole>): boolean {
  for (const roleId of roleIds) {
    const role = roleMap.get(roleId);
    if (!role) {
      continue;
    }
    try {
      if ((BigInt(role.permissions) & ADMINISTRATOR_BIT) === ADMINISTRATOR_BIT) {
        return true;
      }
    } catch {
      // ignore malformed permissions string
    }
  }
  return false;
}

async function main(): Promise<void> {
  const targetAll = process.argv.includes("--all");
  const targetUserId = getArgValue("--user");
  const apply = process.argv.includes("--apply");
  const confirmReset = process.argv.includes("--confirm-reset");
  const includeStaff = process.argv.includes("--include-staff");
  const staffRoleOverride = getArgValue("--staff-role");

  if (targetAll === Boolean(targetUserId)) {
    throw new Error("Specify exactly one of --all or --user <discord_user_id>");
  }

  const canMutate = apply && confirmReset;
  if (apply && !confirmReset) {
    throw new Error("Refusing to mutate without --confirm-reset flag.");
  }

  const botToken = requireEnv(["DISCORD_BOT_TOKEN", "DISCORD_TOKEN"]);
  const guildId = process.env.DISCORD_GUILD_ID?.trim() || "1347892298624794727";

  console.log(`Mode: ${canMutate ? "APPLY (LIVE RESET)" : "DRY-RUN (no changes)"}`);
  console.log(`Target: ${targetAll ? "ALL MEMBERS" : `USER ${targetUserId}`}`);
  console.log(`Include Staff/Admins: ${includeStaff}`);

  const [guild, roles] = await Promise.all([
    discordRequest<DiscordGuild>(botToken, `/guilds/${guildId}`),
    discordRequest<DiscordRole[]>(botToken, `/guilds/${guildId}/roles`)
  ]);

  let settingsRows: SupabaseGuildSettings[] | null = null;
  let facultyRows: SupabaseFaculty[] | null = null;
  try {
    settingsRows = await supabaseFetch<SupabaseGuildSettings[]>(
      `guild_settings?guild_id=eq.${encodeURIComponent(guildId)}&limit=1`
    );
  } catch (err: unknown) {
    console.warn(`[WARN] Could not load guild_settings: ${err instanceof Error ? err.message : "unknown error"}`);
  }
  try {
    facultyRows = await supabaseFetch<SupabaseFaculty[]>("faculties?select=code,discord_role_id");
  } catch (err: unknown) {
    console.warn(`[WARN] Could not load faculties: ${err instanceof Error ? err.message : "unknown error"}`);
  }

  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const settings = settingsRows?.[0] ?? null;

  const staffRoleId = staffRoleOverride ?? settings?.staff_role_id ?? null;
  const unverifiedRoleId =
    settings?.unverified_role_id ??
    roles.find((r) => r.name.includes("รอการยืนยันตัวตน"))?.id ??
    null;

  const verificationRoleIds = new Set<string>();
  const addIfPresent = (id: string | null | undefined) => {
    if (id && id !== unverifiedRoleId) {
      verificationRoleIds.add(id);
    }
  };

  addIfPresent(settings?.dek_cmu_role_id);
  addIfPresent(settings?.outsider_role_id);

  for (const roleId of Object.values(settings?.year_role_ids ?? {})) {
    addIfPresent(roleId);
  }
  for (const faculty of facultyRows ?? []) {
    addIfPresent(faculty.discord_role_id);
  }

  for (const role of roles) {
    if (
      role.name.includes("Verify identity") ||
      role.name.includes("Dek CMU") ||
      role.name.includes("Outsider") ||
      role.name.endsWith(" CMU") ||
      YEAR_ROLE_NAME_PATTERNS.some((pattern) => role.name.includes(pattern))
    ) {
      addIfPresent(role.id);
    }
  }

  console.log(`Unverified role ID: ${unverifiedRoleId ?? "(not found)"}`);
  console.log(`Verification roles targeted for removal: ${verificationRoleIds.size}`);

  let targets: DiscordGuildMember[] = [];
  if (targetAll) {
    targets = await fetchAllMembers(botToken, guildId);
  } else if (targetUserId) {
    const member = await discordRequest<DiscordGuildMember>(
      botToken,
      `/guilds/${guildId}/members/${targetUserId}`
    );
    targets = [member];
  }

  let checked = 0;
  let skippedProtected = 0;
  let unchanged = 0;
  let resetCount = 0;
  let errors = 0;
  const resetUserIds: string[] = [];

  for (const member of targets) {
    checked += 1;
    const isOwner = member.user.id === guild.owner_id;
    const isBot = member.user.bot === true;
    const isAdmin = hasAdminBit(member.roles, roleMap);
    const isStaff = staffRoleId ? member.roles.includes(staffRoleId) : false;

    if (isBot || (!includeStaff && (isOwner || isAdmin || isStaff))) {
      skippedProtected += 1;
      continue;
    }

    const removedRoles = member.roles.filter((roleId) => verificationRoleIds.has(roleId));
    const needsUnverified = unverifiedRoleId ? !member.roles.includes(unverifiedRoleId) : false;

    if (removedRoles.length === 0 && !needsUnverified) {
      unchanged += 1;
      continue;
    }

    const nextRoles = member.roles.filter((roleId) => !verificationRoleIds.has(roleId));
    if (unverifiedRoleId && !nextRoles.includes(unverifiedRoleId)) {
      nextRoles.push(unverifiedRoleId);
    }

    const removedNames = removedRoles.map((id) => roleMap.get(id)?.name ?? id).join(", ");
    if (!canMutate) {
      console.log(
        `[WOULD RESET] ${member.user.username} (${member.user.id}) | remove=[${removedNames}]${needsUnverified ? " | +unverified" : ""}`
      );
      resetCount += 1;
      continue;
    }

    try {
      await discordRequest(botToken, `/guilds/${guildId}/members/${member.user.id}`, {
        body: JSON.stringify({ roles: nextRoles }),
        method: "PATCH"
      });
      console.log(
        `[RESET] ${member.user.username} (${member.user.id}) | removed=${removedRoles.length}${needsUnverified ? " | +unverified" : ""}`
      );
      resetCount += 1;
      resetUserIds.push(member.user.id);
      await sleep(350);
    } catch (error) {
      errors += 1;
      console.error(
        `[ERROR] ${member.user.username} (${member.user.id}): ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  if (canMutate && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const dbFilter = targetAll
        ? `guild_id=eq.${encodeURIComponent(guildId)}&status=eq.approved`
        : `guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=eq.${encodeURIComponent(targetUserId ?? "")}`;
      await supabaseFetch(`verifications?${dbFilter}`, {
        body: JSON.stringify({
          email_hash: null,
          review_note: targetAll ? "Bulk reset via CLI" : "Single reset via CLI",
          reviewed_by: "cli-reset",
          status: "rejected",
          updated_at: new Date().toISOString(),
          verified_at: null,
          year_level: null
        }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      console.log(`[DB SYNC] Cleared verification records (${resetUserIds.length} Discord member(s) modified).`);
    } catch (error) {
      errors += 1;
      console.error(`[DB ERROR] Failed to update Supabase verifications: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log("\n=== Summary ===");
  console.log(`Checked: ${checked}`);
  console.log(`Skipped (bots/staff/admin): ${skippedProtected}`);
  console.log(`Unchanged: ${unchanged}`);
  console.log(`${canMutate ? "Reset" : "Would reset"}: ${resetCount}`);
  console.log(`Errors: ${errors}`);

  if (!canMutate) {
    console.log("\nDry-run only. To execute live, re-run with --apply --confirm-reset.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
});
