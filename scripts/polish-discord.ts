/**
 * P0 Polish Script for Hello CMU (Unofficial) | CMU Community Discord
 *
 * Defaults to --dry-run (read-only preview).
 * Pass --apply to rename all 29 faculty channels, lock VOICE CREATOR to verified members,
 * remove empty Chamber of Secrets, reorder categories member-first, and move MIdS/RIHES roles.
 * Pass --apply --delete-legacy-temp to ALSO remove legacy "Temporary Channels" and its 3 children.
 */

type DiscordRole = {
  id: string;
  name: string;
  position: number;
};

type DiscordPermissionOverwrite = {
  allow: string;
  deny: string;
  id: string;
  type: 0 | 1;
};

type DiscordChannel = {
  id: string;
  name: string;
  parent_id: string | null;
  permission_overwrites?: DiscordPermissionOverwrite[];
  position: number;
  type: number;
};

const DISCORD_API_BASE = "https://discord.com/api/v10";

const VIEW_CHANNEL = 1024;
const SEND_MESSAGES = 2048;
const EMBED_LINKS = 16384;
const READ_MESSAGE_HISTORY = 65536;
const CONNECT = 1048576;
const MANAGE_CHANNELS = 16;
const MOVE_MEMBERS = 16777216;

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const deleteLegacyTemp = args.has("--delete-legacy-temp");

if (deleteLegacyTemp && !apply) {
  console.error("Refusing --delete-legacy-temp without --apply.");
  process.exit(1);
}

const botToken = (process.env.DISCORD_BOT_TOKEN ?? process.env.DISCORD_TOKEN ?? "").trim();
const guildId = (process.env.DISCORD_GUILD_ID ?? "1347892298624794727").trim();

if (!botToken) {
  console.error("DISCORD_BOT_TOKEN (or DISCORD_TOKEN) is required.");
  process.exit(1);
}

const FACULTY_CHANNEL_NAMES: ReadonlyArray<{ code: string; id: string; name: string }> = [
  { code: "MED", id: "1372373116600193034", name: "💬-แพทยศาสตร์" },
  { code: "DENT", id: "1372378305361215630", name: "💬-ทันตแพทยศาสตร์" },
  { code: "NU", id: "1372378579987468288", name: "💬-พยาบาลศาสตร์" },
  { code: "RX", id: "1372375968177590322", name: "💬-เภสัชศาสตร์" },
  { code: "AMS", id: "1372378836423020594", name: "💬-เทคนิคการแพทย์" },
  { code: "VET", id: "1372380536080695326", name: "💬-สัตวแพทยศาสตร์" },
  { code: "PH", id: "1372383240211534006", name: "💬-สาธารณสุขศาสตร์" },
  { code: "RIHES", id: "1585988098314080336", name: "💬-วิจัยวิทยาศาสตร์สุขภาพ" },
  { code: "SCI", id: "1372374229307232306", name: "💬-วิทยาศาสตร์" },
  { code: "ENG", id: "1372377696536891552", name: "💬-วิศวกรรมศาสตร์" },
  { code: "AGRO", id: "1372375972455780452", name: "💬-เกษตรศาสตร์" },
  { code: "AGRO-IND", id: "1372380271315255396", name: "💬-อุตสาหกรรมเกษตร" },
  { code: "ARCH", id: "1372380949525958757", name: "💬-สถาปัตยกรรมศาสตร์" },
  { code: "CAMT", id: "1372381256582561946", name: "💬-camt" },
  { code: "ICDI", id: "1372382968794058852", name: "💬-icdi" },
  { code: "BMEI", id: "1372381538607431740", name: "💬-วิศวกรรมชีวการแพทย์" },
  { code: "HU", id: "1372375462969348228", name: "💬-มนุษยศาสตร์" },
  { code: "SOC", id: "1372374894519779450", name: "💬-สังคมศาสตร์" },
  { code: "EDU", id: "1372376642311294976", name: "💬-ศึกษาศาสตร์" },
  { code: "FA", id: "1372379373809963098", name: "💬-วิจิตรศิลป์" },
  { code: "ECON", id: "1372379605834666064", name: "💬-เศรษฐศาสตร์" },
  { code: "CMUBS", id: "1372379893915979856", name: "💬-บริหารธุรกิจ" },
  { code: "MASSCOMM", id: "1372381783143747635", name: "💬-การสื่อสารมวลชน" },
  { code: "LW", id: "1372382587632353451", name: "💬-นิติศาสตร์" },
  { code: "POL", id: "1372382261491667015", name: "💬-รัฐศาสตร์" },
  { code: "MIDS", id: "1585988094115446786", name: "💬-พหุวิทยาการ-mids" },
  { code: "CMU-SM", id: "1372383465667821588", name: "💬-การจัดการทางทะเล" },
  { code: "GRAD", id: "1372379141567152220", name: "💬-บัณฑิตวิทยาลัย" },
  { code: "SPP", id: "1372383727950499910", name: "💬-นโยบายสาธารณะ" }
];

const VOICE_CREATOR_CATEGORY_ID = "1585988101933768845";
const VOICE_CONTROL_CHANNEL_ID = "1585988106086260779";
const VOICE_GENERAL_CREATOR_ID = "1585988111152848977";
const VOICE_STUDY_CREATOR_ID = "1585988115028385882";

const DEK_CMU_ROLE_ID = "1372432720315158558";
const OUTSIDER_ROLE_ID = "1372231332968792304";
const BOT_ROLE_ID = "1512182224785641542"; // ช้างน้อย CMU managed role

const MIDS_ROLE_ID = "1585987942034448538";
const RIHES_ROLE_ID = "1585987946178281503";
const SPP_ROLE_ID = "1348081434929135616";

const CATEGORY_ORDER: ReadonlyArray<string> = [
  "📊 SERVER STATS 📊",
  "HELLO CMU💜",
  "ประกาศสำคัญ🗯",
  "Role | บทบาท 💜",
  "CMU Talk💜💬",
  "🔬 สายวิทย์-เทคโนโลยีและเกษตร",
  "🩺 สายวิทยาศาสตร์สุขภาพ",
  "📚 สายมนุษย์-สังคมศาสตร์และสหวิทยาการ",
  "CHIT CHAT ALL🩷💬",
  "🔐 VOICE CREATOR | สร้างห้องเสียงอัตโนมัติ",
  "MUSIC🎵",
  "GAME ZONE🎮",
  "BOTS ห้องบอททั่วไป🤖",
  "PROBLEM รายงานปัญหา🛠",
  "Admin & Developer",
  "เครื่องมือสำหรับแอดมิน🛠 | Ticket",
  "log-channel",
  "Top Secrets"
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function discordRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const maxAttempts = 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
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
      const waitMs = Math.ceil((payload.retry_after ?? 1.5) * 1000) + 250;
      console.warn(`Rate limited on ${path}; waiting ${waitMs}ms (attempt ${attempt}/${maxAttempts})`);
      await sleep(waitMs);
      continue;
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Discord API ${init.method ?? "GET"} ${path} failed (${response.status}): ${errorText}`
      );
    }

    if (response.status === 204) {
      return undefined;
    }

    const text = await response.text();
    const parsed: T = text.trim() ? (JSON.parse(text) as T) : (undefined);
    return parsed;
  }

  throw new Error(`Exceeded retry attempts for Discord API ${path}`);
}

async function paceWrite(): Promise<void> {
  await sleep(400);
}

function voiceCreatorOverwrites(): DiscordPermissionOverwrite[] {
  const verifiedAllow = String(VIEW_CHANNEL | CONNECT);
  const botAllow = String(VIEW_CHANNEL | CONNECT | MANAGE_CHANNELS | MOVE_MEMBERS);
  return [
    { allow: "0", deny: String(VIEW_CHANNEL), id: guildId, type: 0 },
    { allow: verifiedAllow, deny: "0", id: DEK_CMU_ROLE_ID, type: 0 },
    { allow: verifiedAllow, deny: "0", id: OUTSIDER_ROLE_ID, type: 0 },
    { allow: botAllow, deny: "0", id: BOT_ROLE_ID, type: 0 }
  ];
}

function voiceControlTextOverwrites(): DiscordPermissionOverwrite[] {
  const verifiedAllow = String(VIEW_CHANNEL | READ_MESSAGE_HISTORY);
  const botAllow = String(VIEW_CHANNEL | SEND_MESSAGES | EMBED_LINKS);
  return [
    { allow: "0", deny: String(VIEW_CHANNEL | SEND_MESSAGES), id: guildId, type: 0 },
    { allow: verifiedAllow, deny: String(SEND_MESSAGES), id: DEK_CMU_ROLE_ID, type: 0 },
    { allow: verifiedAllow, deny: String(SEND_MESSAGES), id: OUTSIDER_ROLE_ID, type: 0 },
    { allow: botAllow, deny: "0", id: BOT_ROLE_ID, type: 0 }
  ];
}

async function main(): Promise<void> {
  console.log(
    `Mode: ${
      apply
        ? deleteLegacyTemp
          ? "APPLY + DELETE-LEGACY-TEMP"
          : "APPLY (safe, keeps legacy Temporary Channels)"
        : "DRY-RUN (no changes)"
    }`
  );
  console.log(`Guild ID: ${guildId}\n`);

  const channels = await discordRequest<DiscordChannel[]>(`/guilds/${guildId}/channels`);
  const roles = await discordRequest<DiscordRole[]>(`/guilds/${guildId}/roles`);

  const channelById = new Map(channels.map((ch) => [ch.id, ch]));
  const roleById = new Map(roles.map((r) => [r.id, r]));

  // 1. Rename all 29 faculty text channels
  console.log("=== 1. Rename Faculty Channels ===");
  for (const target of FACULTY_CHANNEL_NAMES) {
    const existing = channelById.get(target.id);
    if (!existing) {
      console.log(`[SKIP MISSING] ${target.code} (${target.id})`);
      continue;
    }
    if (existing.name === target.name) {
      console.log(`[OK] ${target.code}: #${existing.name}`);
      continue;
    }
    if (!apply) {
      console.log(`[WOULD RENAME] ${target.code} (${target.id}): #${existing.name} -> #${target.name}`);
      continue;
    }
    await discordRequest(`/channels/${target.id}`, {
      body: JSON.stringify({ name: target.name }),
      method: "PATCH"
    });
    await paceWrite();
    console.log(`[RENAMED] ${target.code}: #${existing.name} -> #${target.name}`);
  }

  // 2. Lock VOICE CREATOR category and its 3 child channels to verified members + bot
  console.log("\n=== 2. Lock VOICE CREATOR Permissions ===");
  const lockTargets: Array<{
    id: string;
    label: string;
    overwrites: DiscordPermissionOverwrite[];
  }> = [
    {
      id: VOICE_CREATOR_CATEGORY_ID,
      label: "Category VOICE CREATOR",
      overwrites: voiceCreatorOverwrites()
    },
    {
      id: VOICE_CONTROL_CHANNEL_ID,
      label: "#🎛-ควบคุมห้องเสียง",
      overwrites: voiceControlTextOverwrites()
    },
    {
      id: VOICE_GENERAL_CREATOR_ID,
      label: "🔊➕ สร้างห้องคุยทั่วไป",
      overwrites: voiceCreatorOverwrites()
    },
    {
      id: VOICE_STUDY_CREATOR_ID,
      label: "🔊➕ สร้างห้องอ่านหนังสือ (Study)",
      overwrites: voiceCreatorOverwrites()
    }
  ];

  for (const item of lockTargets) {
    if (!channelById.has(item.id)) {
      console.log(`[SKIP MISSING] ${item.label} (${item.id})`);
      continue;
    }
    if (!apply) {
      console.log(`[WOULD LOCK] ${item.label} (${item.id}) -> verified (Dek CMU + Outsider) + bot only`);
      continue;
    }
    await discordRequest(`/channels/${item.id}`, {
      body: JSON.stringify({ permission_overwrites: item.overwrites }),
      method: "PATCH"
    });
    await paceWrite();
    console.log(`[LOCKED] ${item.label} (${item.id})`);
  }

  // 3. Delete empty "Chamber of Secrets 🔒" & optionally legacy "Temporary Channels"
  console.log("\n=== 3. Remove Empty / Legacy Categories ===");
  const removedIds = new Set<string>();

  const chamberCategory = channels.find(
    (c) => c.type === 4 && c.name.includes("Chamber of Secrets")
  );
  if (chamberCategory) {
    const children = channels.filter((c) => c.parent_id === chamberCategory.id);
    if (children.length > 0) {
      console.log(
        `[KEEP] "${chamberCategory.name}" still has ${children.length} child channel(s)`
      );
    } else if (!apply) {
      console.log(
        `[WOULD DELETE EMPTY] "${chamberCategory.name}" (${chamberCategory.id})`
      );
      removedIds.add(chamberCategory.id);
    } else {
      await discordRequest(`/channels/${chamberCategory.id}`, { method: "DELETE" });
      await paceWrite();
      removedIds.add(chamberCategory.id);
      console.log(`[DELETED EMPTY] "${chamberCategory.name}" (${chamberCategory.id})`);
    }
  } else {
    console.log('[OK] "Chamber of Secrets" not found (already removed)');
  }

  const legacyTempCategory = channels.find(
    (c) => c.type === 4 && c.name === "Temporary Channels"
  );
  if (legacyTempCategory) {
    const children = channels.filter((c) => c.parent_id === legacyTempCategory.id);
    if (!deleteLegacyTemp) {
      console.log(
        `[KEEP LEGACY] "Temporary Channels" (${legacyTempCategory.id}) with ${children.length} child channel(s). Re-run with --apply --delete-legacy-temp to remove.`
      );
    } else {
      for (const child of children) {
        await discordRequest(`/channels/${child.id}`, { method: "DELETE" });
        await paceWrite();
        removedIds.add(child.id);
        console.log(`[DELETED LEGACY CHILD] ${child.name} (${child.id})`);
      }
      await discordRequest(`/channels/${legacyTempCategory.id}`, { method: "DELETE" });
      await paceWrite();
      removedIds.add(legacyTempCategory.id);
      console.log(`[DELETED LEGACY CATEGORY] "Temporary Channels" (${legacyTempCategory.id})`);
    }
  } else {
    console.log('[OK] "Temporary Channels" not found (already removed)');
  }

  // 4. Reorder categories member-first
  console.log("\n=== 4. Reorder Categories ===");
  const remainingCategories = channels
    .filter((c) => c.type === 4 && !removedIds.has(c.id))
    .sort((a, b) => a.position - b.position);

  const ordered: DiscordChannel[] = [];
  for (const name of CATEGORY_ORDER) {
    const match = remainingCategories.find((c) => c.name === name);
    if (match && !ordered.some((item) => item.id === match.id)) {
      ordered.push(match);
    }
  }
  for (const leftover of remainingCategories) {
    if (!ordered.some((item) => item.id === leftover.id)) {
      ordered.push(leftover);
    }
  }

  const positionPayload = ordered.map((cat, index) => ({
    id: cat.id,
    position: index
  }));

  ordered.forEach((cat, index) => {
    console.log(`  [${index}] ${cat.name} (${cat.id})`);
  });

  if (!apply) {
    console.log("[WOULD REORDER] Categories to the order shown above");
  } else {
    await discordRequest(`/guilds/${guildId}/channels`, {
      body: JSON.stringify(positionPayload),
      method: "PATCH"
    });
    await paceWrite();
    console.log(`[REORDERED] ${positionPayload.length} categories updated`);
  }

  // 5. Move MIdS CMU and RIHES CMU roles into the Faculty Role block (next to SPP CMU)
  console.log("\n=== 5. Move MIdS CMU & RIHES CMU Roles ===");
  const sppRole = roleById.get(SPP_ROLE_ID);
  const midsRole = roleById.get(MIDS_ROLE_ID);
  const rihesRole = roleById.get(RIHES_ROLE_ID);

  if (!sppRole || (!midsRole && !rihesRole)) {
    console.log("[SKIP] Could not find SPP CMU or MIdS/RIHES roles.");
  } else {
    const targetPosition = sppRole.position;
    const roleMoves: Array<{ id: string; position: number }> = [];
    if (midsRole) {
      roleMoves.push({ id: midsRole.id, position: targetPosition });
    }
    if (rihesRole) {
      roleMoves.push({ id: rihesRole.id, position: targetPosition });
    }
    if (!apply) {
      console.log(
        `[WOULD MOVE ROLES] MIdS CMU / RIHES CMU -> position ${targetPosition} (next to SPP CMU)`
      );
    } else {
      await discordRequest(`/guilds/${guildId}/roles`, {
        body: JSON.stringify(roleMoves),
        method: "PATCH"
      });
      await paceWrite();
      console.log(
        `[MOVED ROLES] MIdS CMU & RIHES CMU moved to position ${targetPosition} (next to SPP CMU)`
      );
    }
  }

  console.log("\nDone.");
  if (!apply) {
    console.log(
      "Note: Dry-run only. Run with --apply (and optionally --delete-legacy-temp) to execute."
    );
  }
}

main().catch((error) => {
  console.error("Polish script failed:", error);
  process.exit(1);
});
