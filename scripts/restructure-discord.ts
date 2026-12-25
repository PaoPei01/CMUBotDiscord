/**
 * Phase C: Safe, Zero-Data-Loss Discord Restructuring Script for Hello CMU
 *
 * Defaults to --dry-run (read-only preview).
 * Pass --apply to create/move categories, channels, and missing roles.
 * Pass --apply --prune-voices to ALSO remove redundant empty static voice channels
 * and now-empty legacy faculty categories.
 *
 * NEVER deletes any Text (type 0), Announcement (type 5), or Forum (type 15) channel.
 */

type ClusterKey = "health" | "sci_tech" | "hum_soc";

type DiscordRole = {
  id: string;
  name: string;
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
  type: number;
};

const DISCORD_API_BASE = "https://discord.com/api/v10";
const VIEW_CHANNEL_BIT = "1024";
const SEND_MESSAGES_BIT = "2048";
const PRIVATE_READ_SEND_BITS = String(1024 | 2048 | 65536);

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const pruneVoices = args.has("--prune-voices");

if (pruneVoices && !apply) {
  console.error("Refusing --prune-voices without --apply.");
  process.exit(1);
}

const botToken = (process.env.DISCORD_BOT_TOKEN ?? process.env.DISCORD_TOKEN ?? "").trim();
const guildId = (process.env.DISCORD_GUILD_ID ?? "1347892298624794727").trim();
const supabaseUrl = (process.env.SUPABASE_URL ?? "").trim().replace(/\/$/u, "");
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

if (!botToken) {
  console.error("DISCORD_BOT_TOKEN (or DISCORD_TOKEN) is required.");
  process.exit(1);
}

const CLUSTER_CATEGORIES: Record<ClusterKey, string> = {
  health: "🩺 สายวิทยาศาสตร์สุขภาพ",
  hum_soc: "📚 สายมนุษย์-สังคมศาสตร์และสหวิทยาการ",
  sci_tech: "🔬 สายวิทย์-เทคโนโลยีและเกษตร"
};

const FACULTY_CATEGORY_RULES: Array<{
  cluster: ClusterKey;
  code: string;
  keyword: string;
}> = [
  // Health Sciences
  { cluster: "health", code: "MED", keyword: "แพทยศาสตร์" },
  { cluster: "health", code: "DENT", keyword: "ทันตแพทยศาสตร์" },
  { cluster: "health", code: "NU", keyword: "พยาบาลศาสตร์" },
  { cluster: "health", code: "RX", keyword: "เภสัชศาสตร์" },
  { cluster: "health", code: "AMS", keyword: "เทคนิคการแพทย์" },
  { cluster: "health", code: "VET", keyword: "สัตวแพทยศาสตร์" },
  { cluster: "health", code: "PH", keyword: "สาธารณสุขศาสตร์" },

  // Science, Technology & Agriculture
  { cluster: "sci_tech", code: "SCI", keyword: "วิทยาศาสตร์" },
  { cluster: "sci_tech", code: "ENG", keyword: "วิศวกรรมศาสตร์" },
  { cluster: "sci_tech", code: "AGRO", keyword: "เกษตรศาสตร์" },
  { cluster: "sci_tech", code: "AGRO-IND", keyword: "อุตสาหกรรมเกษตร" },
  { cluster: "sci_tech", code: "ARCH", keyword: "สถาปัตยกรรมศาสตร์" },
  { cluster: "sci_tech", code: "CAMT", keyword: "ศิลปะ สื่อ" },
  { cluster: "sci_tech", code: "ICDI", keyword: "นานาชาตินวัตกรรม" },
  { cluster: "sci_tech", code: "BMEI", keyword: "ชีวการแพทย์" },

  // Humanities, Social Sciences & Interdisciplinary
  { cluster: "hum_soc", code: "HU", keyword: "มนุษยศาสตร์" },
  { cluster: "hum_soc", code: "SOC", keyword: "สังคมศาสตร์" },
  { cluster: "hum_soc", code: "EDU", keyword: "ศึกษาศาสตร์" },
  { cluster: "hum_soc", code: "FA", keyword: "วิจิตรศิลป์" },
  { cluster: "hum_soc", code: "ECON", keyword: "เศรษฐศาสตร์" },
  { cluster: "hum_soc", code: "CMUBS", keyword: "บริหารธุรกิจ" },
  { cluster: "hum_soc", code: "MASSCOMM", keyword: "สื่อสารมวลชน" },
  { cluster: "hum_soc", code: "LW", keyword: "นิติศาสตร์" },
  { cluster: "hum_soc", code: "POL", keyword: "รัฐศาสตร์" },
  { cluster: "hum_soc", code: "GRAD", keyword: "บัณฑิตวิทยาลัย" },
  { cluster: "hum_soc", code: "CMU-SM", keyword: "ทางทะเล" },
  { cluster: "hum_soc", code: "SPP", keyword: "นโยบายสาธารณะ" }
];

const MISSING_UNITS: Array<{
  channelName: string;
  cluster: ClusterKey;
  code: string;
  roleColor: number;
  roleName: string;
}> = [
  {
    channelName: "💬-แชทรวม-mids",
    cluster: "hum_soc",
    code: "MIDS",
    roleColor: 0x8b5cf6,
    roleName: "MIdS CMU"
  },
  {
    channelName: "💬-แชทรวม-rihes",
    cluster: "health",
    code: "RIHES",
    roleColor: 0x10b981,
    roleName: "RIHES CMU"
  }
];

const VOICE_CREATOR_CATEGORY_NAME = "🔐 VOICE CREATOR | สร้างห้องเสียงอัตโนมัติ";
const VOICE_PANEL_CHANNEL_NAME = "🎛-ควบคุมห้องเสียง";
const VOICE_GENERAL_CREATOR_NAME = "➕ สร้างห้องคุยทั่วไป";
const VOICE_STUDY_CREATOR_NAME = "➕ สร้างห้องอ่านหนังสือ (Study)";
const SUPPORT_TICKET_CHANNEL_NAME = "🎫-เปิดตั๋วติดต่อแอดมิน";

const REDUNDANT_VOICE_PATTERNS: RegExp[] = [
  /^Room\s*(?:0[3-9]|10)$/iu,
  /^All\s*(?:0[3-9]|10)$/iu,
  /^🔐\s*Lock\s*(?:0[1-9]|1[0-5])$/iu,
  /^Listening\s*0[3-5]$/iu,
  /^Singing\s*0[2-3]$/iu,
  /^GR0[3-5]$/iu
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
      throw new Error(`Discord API ${init.method ?? "GET"} ${path} failed (${response.status}): ${errorText}`);
    }

    if (response.status === 204) {
      return undefined;
    }

    const text = await response.text();
    return (text.trim() ? JSON.parse(text) : undefined) as T;
  }

  throw new Error(`Exceeded retry attempts for Discord API ${path}`);
}

async function paceWrite(): Promise<void> {
  await sleep(400);
}

function isRedundantStaticVoiceName(name: string): boolean {
  const normalized = name.trim();
  return REDUNDANT_VOICE_PATTERNS.some((pattern) => pattern.test(normalized));
}

function findMatchingFacultyRule(
  categoryName: string
): { cluster: ClusterKey; code: string; keyword: string } | null {
  for (const rule of FACULTY_CATEGORY_RULES) {
    if (categoryName.includes(rule.keyword)) {
      return rule;
    }
  }
  return null;
}

async function supabasePatch(path: string, body: Record<string, unknown>): Promise<void> {
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return;
  }

  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    body: JSON.stringify(body),
    headers: {
      apikey: supabaseServiceRoleKey,
      Authorization: `Bearer ${supabaseServiceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    method: "PATCH"
  });

  if (!response.ok) {
    const text = await response.text();
    console.warn(`Supabase PATCH ${path} failed (${response.status}): ${text}`);
  }
}

async function main(): Promise<void> {
  console.log(
    `Mode: ${apply ? (pruneVoices ? "APPLY + PRUNE-VOICES" : "APPLY (no deletes)") : "DRY-RUN (no changes)"}`
  );
  console.log(`Guild ID: ${guildId}`);

  const roles = await discordRequest<DiscordRole[]>(`/guilds/${guildId}/roles`);
  const channels = await discordRequest<DiscordChannel[]>(`/guilds/${guildId}/channels`);

  const roleByName = new Map(roles.map((r) => [r.name, r]));
  const categories = channels.filter((c) => c.type === 4);
  const facultyChannelMap = new Map<string, string>();
  const newRoleIdMap = new Map<string, string>();

  const ensureRole = async (name: string, color: number): Promise<string> => {
    const existing = roleByName.get(name);
    if (existing) {
      console.log(`[KEEP ROLE] ${name} (${existing.id})`);
      return existing.id;
    }
    if (!apply) {
      console.log(`[CREATE ROLE] ${name}`);
      return `DRY_ROLE_${name}`;
    }
    const created = await discordRequest<DiscordRole>(`/guilds/${guildId}/roles`, {
      body: JSON.stringify({ color, hoist: false, mentionable: false, name }),
      method: "POST"
    });
    await paceWrite();
    roleByName.set(created.name, created);
    console.log(`[CREATED ROLE] ${created.name} (${created.id})`);
    return created.id;
  };

  const ensureCategory = async (name: string): Promise<string> => {
    const existing = channels.find((c) => c.type === 4 && c.name === name);
    if (existing) {
      console.log(`[KEEP CATEGORY] ${name} (${existing.id})`);
      return existing.id;
    }
    if (!apply) {
      console.log(`[CREATE CATEGORY] ${name}`);
      return `DRY_CAT_${name}`;
    }
    const created = await discordRequest<DiscordChannel>(`/guilds/${guildId}/channels`, {
      body: JSON.stringify({ name, type: 4 }),
      method: "POST"
    });
    await paceWrite();
    channels.push(created);
    console.log(`[CREATED CATEGORY] ${created.name} (${created.id})`);
    return created.id;
  };

  const ensureChannel = async ({
    name,
    overwrites,
    parentId,
    topic,
    type
  }: {
    name: string;
    overwrites?: DiscordPermissionOverwrite[];
    parentId: string;
    topic?: string;
    type: 0 | 2;
  }): Promise<string> => {
    const existing = channels.find((c) => c.type === type && c.name === name && c.parent_id === parentId)
      ?? channels.find((c) => c.type === type && c.name === name);
    if (existing) {
      console.log(`[KEEP CHANNEL] ${type === 2 ? "🔊" : "#"}${name} (${existing.id})`);
      return existing.id;
    }
    if (!apply) {
      console.log(`[CREATE CHANNEL] ${type === 2 ? "🔊" : "#"}${name} -> parent ${parentId}`);
      return `DRY_CH_${name}`;
    }
    const body: Record<string, unknown> = { name, parent_id: parentId, type };
    if (topic) {
      body.topic = topic;
    }
    if (overwrites) {
      body.permission_overwrites = overwrites;
    }
    const created = await discordRequest<DiscordChannel>(`/guilds/${guildId}/channels`, {
      body: JSON.stringify(body),
      method: "POST"
    });
    await paceWrite();
    channels.push(created);
    console.log(`[CREATED CHANNEL] ${type === 2 ? "🔊" : "#"}${created.name} (${created.id})`);
    return created.id;
  };

  // 1. Ensure 2 missing CMU official roles exist
  for (const unit of MISSING_UNITS) {
    const roleId = await ensureRole(unit.roleName, unit.roleColor);
    newRoleIdMap.set(unit.code, roleId);
  }

  // 2. Ensure 3 official CMU cluster categories exist
  const clusterCategoryIds: Record<ClusterKey, string> = {
    health: await ensureCategory(CLUSTER_CATEGORIES.health),
    hum_soc: await ensureCategory(CLUSTER_CATEGORIES.hum_soc),
    sci_tech: await ensureCategory(CLUSTER_CATEGORIES.sci_tech)
  };
  const protectedCategoryIds = new Set(Object.values(clusterCategoryIds));

  // 3. Map legacy faculty categories and move Text/Forum/Announcement channels
  const legacyFacultyCategories: Array<{ category: DiscordChannel; cluster: ClusterKey; code: string }> = [];

  for (const category of categories) {
    if (protectedCategoryIds.has(category.id)) {
      continue;
    }
    const rule = findMatchingFacultyRule(category.name);
    if (!rule) {
      continue;
    }
    legacyFacultyCategories.push({ category, cluster: rule.cluster, code: rule.code });
    const targetCategoryId = clusterCategoryIds[rule.cluster];
    const children = channels.filter((c) => c.parent_id === category.id);

    for (const child of children) {
      // NEVER delete text/announcement/forum channels — move them to cluster category
      if (child.type === 0 || child.type === 5 || child.type === 15) {
        if (child.type === 0 && !facultyChannelMap.has(rule.code)) {
          facultyChannelMap.set(rule.code, child.id);
        }
        if (child.parent_id === targetCategoryId) {
          continue;
        }
        if (!apply) {
          console.log(
            `[MOVE CHANNEL] #${child.name} (${child.id}) from "${category.name}" -> "${CLUSTER_CATEGORIES[rule.cluster]}"`
          );
          continue;
        }
        await discordRequest(`/channels/${child.id}`, {
          body: JSON.stringify({ parent_id: targetCategoryId }),
          method: "PATCH"
        });
        await paceWrite();
        child.parent_id = targetCategoryId;
        console.log(`[MOVED CHANNEL] #${child.name} -> "${CLUSTER_CATEGORIES[rule.cluster]}"`);
      }
    }
  }

  // Ensure #💬-แชทรวม-mids and #💬-แชทรวม-rihes exist with private role overwrites
  for (const unit of MISSING_UNITS) {
    const roleId = newRoleIdMap.get(unit.code) ?? roleByName.get(unit.roleName)?.id;
    const overwrites: DiscordPermissionOverwrite[] = [
      { allow: "0", deny: VIEW_CHANNEL_BIT, id: guildId, type: 0 }
    ];
    if (roleId && !roleId.startsWith("DRY_")) {
      overwrites.push({ allow: PRIVATE_READ_SEND_BITS, deny: "0", id: roleId, type: 0 });
    }
    const channelId = await ensureChannel({
      name: unit.channelName,
      overwrites,
      parentId: clusterCategoryIds[unit.cluster],
      topic: `ห้องพูดคุยสำหรับ ${unit.roleName}`,
      type: 0
    });
    facultyChannelMap.set(unit.code, channelId);
  }

  // 4. Ensure Voice Creator category + control panel + creator trigger channels
  const voiceCreatorCategoryId = await ensureCategory(VOICE_CREATOR_CATEGORY_NAME);
  await ensureChannel({
    name: VOICE_PANEL_CHANNEL_NAME,
    overwrites: [
      { allow: String(1024 | 65536), deny: SEND_MESSAGES_BIT, id: guildId, type: 0 }
    ],
    parentId: voiceCreatorCategoryId,
    topic: "แผงปุ่มควบคุมห้องเสียงชั่วคราว (ใช้คำสั่ง /voice-panel โดยแอดมิน)",
    type: 0
  });
  const voiceCreatorChannelId = await ensureChannel({
    name: VOICE_GENERAL_CREATOR_NAME,
    parentId: voiceCreatorCategoryId,
    type: 2
  });
  const voiceStudyChannelId = await ensureChannel({
    name: VOICE_STUDY_CREATOR_NAME,
    parentId: voiceCreatorCategoryId,
    type: 2
  });

  // 5. Ensure #🎫-เปิดตั๋วติดต่อแอดมิน under Support / PROBLEM category
  const supportCategory =
    categories.find((c) => c.name.includes("PROBLEM") || c.name.includes("รายงานปัญหา")) ?? null;
  if (supportCategory) {
    await ensureChannel({
      name: SUPPORT_TICKET_CHANNEL_NAME,
      overwrites: [
        { allow: String(1024 | 65536), deny: SEND_MESSAGES_BIT, id: guildId, type: 0 }
      ],
      parentId: supportCategory.id,
      topic: "กดปุ่มเพื่อเปิดตั๋วติดต่อทีมงานแบบส่วนตัว (ใช้คำสั่ง /ticket-panel โดยแอดมิน)",
      type: 0
    });
  } else {
    console.log(`[SKIP] Could not find PROBLEM/Support category for #${SUPPORT_TICKET_CHANNEL_NAME}`);
  }

  // 6. Optional voice pruning & empty legacy category cleanup
  const legacyCategoryIds = new Set(legacyFacultyCategories.map((entry) => entry.category.id));
  const redundantVoices = channels.filter(
    (c) =>
      c.type === 2 &&
      c.id !== voiceCreatorChannelId &&
      c.id !== voiceStudyChannelId &&
      (isRedundantStaticVoiceName(c.name) || (c.parent_id !== null && legacyCategoryIds.has(c.parent_id)))
  );

  for (const voice of redundantVoices) {
    if (!pruneVoices) {
      console.log(`[WOULD PRUNE VOICE] 🔊${voice.name} (${voice.id})`);
      continue;
    }
    await discordRequest(`/channels/${voice.id}`, { method: "DELETE" });
    await paceWrite();
    const index = channels.findIndex((c) => c.id === voice.id);
    if (index >= 0) {
      channels.splice(index, 1);
    }
    console.log(`[DELETED VOICE] 🔊${voice.name} (${voice.id})`);
  }

  for (const entry of legacyFacultyCategories) {
    const remaining = channels.filter((c) => c.parent_id === entry.category.id);
    if (remaining.length > 0) {
      console.log(
        `[KEEP LEGACY CATEGORY] "${entry.category.name}" still has ${remaining.length} child channel(s)`
      );
      continue;
    }
    if (!pruneVoices) {
      console.log(`[WOULD DELETE EMPTY CATEGORY] "${entry.category.name}" (${entry.category.id})`);
      continue;
    }
    await discordRequest(`/channels/${entry.category.id}`, { method: "DELETE" });
    await paceWrite();
    console.log(`[DELETED EMPTY CATEGORY] "${entry.category.name}" (${entry.category.id})`);
  }

  // 7. Print SQL snippet (and auto-apply to Supabase if creds are provided)
  console.log("\n=== Supabase SQL Update Snippet ===");
  const sqlLines: string[] = [
    `update public.guild_settings set`,
    `  temp_voice_category_id = '${voiceCreatorCategoryId}',`,
    `  temp_voice_creator_channel_id = '${voiceCreatorChannelId}',`,
    `  temp_voice_study_channel_id = '${voiceStudyChannelId}',`,
    `  updated_at = now()`,
    `where guild_id = '${guildId}';`
  ];

  for (const [code, channelId] of facultyChannelMap.entries()) {
    sqlLines.push(
      `update public.faculties set discord_channel_id = '${channelId}', updated_at = now() where code = '${code}';`
    );
  }
  for (const [code, roleId] of newRoleIdMap.entries()) {
    sqlLines.push(
      `update public.faculties set discord_role_id = '${roleId}', updated_at = now() where code = '${code}';`
    );
  }
  console.log(sqlLines.join("\n"));

  if (apply && supabaseUrl && supabaseServiceRoleKey) {
    console.log("\nApplying updates to Supabase...");
    await supabasePatch(`guild_settings?guild_id=eq.${encodeURIComponent(guildId)}`, {
      temp_voice_category_id: voiceCreatorCategoryId,
      temp_voice_creator_channel_id: voiceCreatorChannelId,
      temp_voice_study_channel_id: voiceStudyChannelId,
      updated_at: new Date().toISOString()
    });
    for (const entry of Array.from(facultyChannelMap.entries())) {
      const [code, channelId] = entry;
      await supabasePatch(`faculties?code=eq.${encodeURIComponent(code)}`, {
        discord_channel_id: channelId,
        updated_at: new Date().toISOString()
      });
    }
    for (const entry of Array.from(newRoleIdMap.entries())) {
      const [code, roleId] = entry;
      await supabasePatch(`faculties?code=eq.${encodeURIComponent(code)}`, {
        discord_role_id: roleId,
        updated_at: new Date().toISOString()
      });
    }
    console.log("Supabase settings and faculty mappings updated.");
  }

  console.log("\nDone.");
  if (!apply) {
    console.log("Note: Dry-run only. Re-run with --apply (and optionally --prune-voices) to execute.");
  }
}

main().catch((error) => {
  console.error("Restructure script failed:", error);
  process.exit(1);
});
