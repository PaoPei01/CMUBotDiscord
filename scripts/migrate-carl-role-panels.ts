import { buildRolePanelPayload, type RolePanelRecord } from "../apps/worker/src/services/rolePanelService.js";

type PanelSeed = {
  channelId: string;
  channelName: string;
  color: number;
  description: string;
  mode: "multi" | "single";
  roleNames: string[];
  slug: string;
  title: string;
};

const PANEL_SEEDS: PanelSeed[] = [
  {
    channelId: "1375656194022051901",
    channelName: "#🎯-ความสนใจ",
    color: 0x7c3aed,
    description:
      "เลือกยศความสนใจด้านสื่อบันเทิง ความรู้ และงานอดิเรก (เลือกได้หลายรายการ — กดเลือกซ้ำหรือเอาออกเพื่อถอดยศได้ตลอดเวลา)",
    mode: "multi",
    roleNames: [
      "💗 สาววาย | หนุ่มวาย (BL / GL / Y)",
      "🎧 สาย K-POP",
      "🍿 คอหนัง / ซีรีส์",
      "🌱 รักธรรมชาติ / ปลูกต้นไม้",
      "🧠 สายติว / วิชาการ",
      "💻 สายเทค / เขียนโค้ด",
      "📺 สายอนิเมะ",
      "📚 สายนิยาย",
      "🎵 สายเพลง",
      "🎮 สายเกม",
      "✍️ นักเขียน / ชอบเขียน",
      "📷 สายถ่ายภาพ",
      "🎨 สายวาด / อาร์ตติส",
      "🐣 ชอบ VTuber"
    ],
    slug: "interests-media",
    title: "🎯 ความสนใจ: สื่อบันเทิง & งานอดิเรก"
  },
  {
    channelId: "1375656194022051901",
    channelName: "#🎯-ความสนใจ",
    color: 0xec4899,
    description:
      "เลือกยศไลฟ์สไตล์และการเข้าสังคมที่ตรงกับตัวคุณ (เลือกได้หลายรายการ)",
    mode: "multi",
    roleNames: [
      "🧘‍♀️ ชอบความสงบ / mindfulness",
      "🗣 ชอบแชท / พูดคุยทั่วไป",
      "👥 สายเมาท์ / ดราม่า (เบา ๆ)",
      "🧑‍🤝‍🧑 อินกับเรื่องความสัมพันธ์",
      "🤡 มีม / โจ๊ก / ขำ ๆ",
      "🎉 สายตี้ / ปาร์ตี้",
      "📸 สายรีวิว / แชร์ชีวิต",
      "🧋 ติดชานมไข่มุก",
      "✈️ สายเที่ยว",
      "🍜 สายกิน / สายของอร่อย",
      "🏃‍♂️ สายออกกำลังกาย / ฟิตเนส",
      "🧴 สนใจ skincare / beauty",
      "🍰 ตะลุยคาเฟ่"
    ],
    slug: "interests-lifestyle",
    title: "✨ ความสนใจ: ไลฟ์สไตล์ & การเข้าสังคม"
  },
  {
    channelId: "1375718936817172530",
    channelName: "#👤-อัตลักษณ์ส่วนบุคคล",
    color: 0x3b82f6,
    description: "เลือกเพศสภาพ / อัตลักษณ์ของคุณ (เลือกได้ 1 รายการ)",
    mode: "single",
    roleNames: ["🙋🏻Male", "🙋🏻‍♀️Female", "🏳️‍🌈LGBTQ+", "🤝 ไม่ระบุ"],
    slug: "identity-gender",
    title: "👤 อัตลักษณ์ / เพศสภาพ"
  },
  {
    channelId: "1375718936817172530",
    channelName: "#👤-อัตลักษณ์ส่วนบุคคล",
    color: 0xf43f5e,
    description: "เลือกสถานะความสัมพันธ์ปัจจุบันของคุณ (เลือกได้ 1 รายการ)",
    mode: "single",
    roleNames: [
      "🤍 โสดแบบไม่มองหา",
      "🖤 รักพัง / พักรัก / อยู่ในช่วงพักใจ",
      "💍 หมั้น / แต่งงานแล้ว",
      "💔 โสด (ยังไม่มีใคร)",
      "💫 ไม่ระบุ / แล้วแต่ฟ้า",
      "💖 มีคนคุย / กำลังศึกษาอยู่",
      "❤️ มีแฟนแล้ว"
    ],
    slug: "identity-relationship",
    title: "💞 สถานะความสัมพันธ์"
  },
  {
    channelId: "1375718936817172530",
    channelName: "#👤-อัตลักษณ์ส่วนบุคคล",
    color: 0xa855f7,
    description: "เลือกสเปคและสไตล์ที่โดนใจ (เลือกได้หลายรายการ)",
    mode: "multi",
    roleNames: [
      "🍀 Green flag",
      "😳 แพ้เด็กเนิร์ด",
      "🫦 ตัวแม่แพ้ทรงติ๋ม",
      "🇨🇳 รักหนุ่มตี๋",
      "🇺🇸 สายฝอ",
      "🏳️‍🌈 รักเกย์ อยากเติมเกย์",
      "🤓 แพ้เด็กแว่น",
      "🧔‍♂️ คมเข้มโดนใจ",
      "🚜 ไทยบ้านที่จริงใจ",
      "🧸 คนอบอุ่น",
      "🚩 Red flag",
      "🖤 สายดาร์ก",
      "💖 สเปคที่ว่าแน่ ก็แพ้คนใส่ใจ"
    ],
    slug: "identity-vibe",
    title: "✨ สเปค & สไตล์ที่ชอบ"
  },
  {
    channelId: "1375656355989426238",
    channelName: "#👾-ยศเกม",
    color: 0x6366f1,
    description: "เลือกเกมออนไลน์ยอดนิยมที่คุณเล่น (เลือกได้หลายรายการ)",
    mode: "multi",
    roleNames: [
      "🛡 Arena of Valor (RoV)",
      "👑 Mobile Legends (MLBB)",
      "🛡 Dota 2",
      "🎯 Overwatch 2",
      "💥 Wild Rift",
      "⚔️ League of Legends (LoL)",
      "🗡️ CS:GO / CS2",
      "🔫 Valorant",
      "🧱 Minecraft",
      "🎭 Apex Legends",
      "🧝‍♂️ Honkai: Star Rail",
      "🗺 Genshin Impact",
      "🧑🏻✈️ PUBG: Battlegrounds",
      "🔥 Free Fire",
      "💂🏻‍♂️ Call of Duty: Warzone / Mobile",
      "🏰 Honor of Kings (HOK)"
    ],
    slug: "games-online",
    title: "🎮 เกมออนไลน์ยอดนิยม (ส่วนที่ 1)"
  },
  {
    channelId: "1375656355989426238",
    channelName: "#👾-ยศเกม",
    color: 0x10b981,
    description: "เลือกเกมปาร์ตี้ เอาชีวิตรอด และเกมอินดี้ที่คุณเล่น (เลือกได้หลายรายการ)",
    mode: "multi",
    roleNames: [
      "🔳 Roblox",
      "🪓 Rust",
      "🛶 Raft",
      "💌 Stardew Valley",
      "🐟 Animal Crossing",
      "🌲 Spiritfarer",
      "🐐 Goat Simulator",
      "🐸 Undertale / Deltarune",
      "🌾 Hay Day",
      "🦍 ARK: Survival Evolved",
      "🧟‍♂️ Dead by Daylight",
      "🍞 Bread Barbershop / เกมตลก ๆ บนมือถือ",
      "🏕️ The Forest / Sons of the Fores",
      "🎲 UNO / Tabletop Simulator",
      "🧠 Gartic Phone / Skribbl.io",
      "👨‍🚀 Among Us"
    ],
    slug: "games-party",
    title: "👥 เกมเล่นกับเพื่อน / เอาชีวิตรอด / อินดี้ (ส่วนที่ 2)"
  },
  {
    channelId: "1375656355989426238",
    channelName: "#👾-ยศเกม",
    color: 0x0ea5e9,
    description: "เลือกเกมจำลองชีวิต ดนตรี แข่งรถ และแฟนตาซีที่คุณเล่น (เลือกได้หลายรายการ)",
    mode: "multi",
    roleNames: [
      "🪄 FINAL FANTASY XIV",
      "🛩 Microsoft Flight Simulator",
      "🚗 Mario Kart",
      "🎤 Muse Dash",
      "🎸 Guitar Hero / Clone Hero",
      "🎶 Osu!",
      "🏝️ Coral Island",
      "💃 Inzoi",
      "🏠 The Sims 4",
      "🧑‍🍳 Cooking Simulator / Overcooked!",
      "🚜 Farming Simulator"
    ],
    slug: "games-sim",
    title: "🕹️ เกมจำลองชีวิต / ดนตรี / แข่งรถ (ส่วนที่ 3)"
  },
  {
    channelId: "1375717069424951296",
    channelName: "#🧩-ยศตกแต่งอื่นๆ",
    color: 0x14b8a6,
    description: "เลือกภูมิลำเนา / ภาคของคุณ (เลือกได้ 1 รายการ)",
    mode: "single",
    roleNames: [
      "🌾 เด็กอีสาน",
      "🏙️ เด็กกลาง",
      "🏖️ เด็กใต้",
      "🌊 เด็กตะวันออก",
      "🌇 เด็กตะวันตก",
      "🏔️ เด็กเหนือ"
    ],
    slug: "region-home",
    title: "🗺️ ภูมิลำเนา / ภาคที่อยู่"
  }
];

function normalizeName(input: string): string {
  return input
    .replace(/\uFE0F/gu, "")
    .replace(/\u200D/gu, "")
    .replace(/\s+/gu, " ")
    .trim()
    .toLowerCase();
}

function requireEnv(candidates: string[]): string {
  for (const key of candidates) {
    const val = process.env[key]?.trim();
    if (val) return val;
  }
  throw new Error(`${candidates.join(" or ")} is required`);
}

async function discordApi<T>(botToken: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`https://discord.com/api/v10${path}`, {
    ...init,
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Discord API ${path} failed (${res.status}): ${text}`);
  }
  return (await res.json()) as T;
}

async function supabaseApi<T>(
  supabaseUrl: string,
  serviceRoleKey: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  const base = supabaseUrl.replace(/\/$/u, "");
  const res = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation,resolution=merge-duplicates",
      ...(init?.headers ?? {})
    }
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase API ${path} failed (${res.status}): ${text}`);
  }
  return (await res.json()) as T;
}

const isApply = process.argv.includes("--apply");
const botToken = requireEnv(["DISCORD_BOT_TOKEN", "DISCORD_TOKEN"]);
const guildId = requireEnv(["DISCORD_GUILD_ID"]);
const supabaseUrl = requireEnv(["SUPABASE_URL"]);
const serviceRoleKey = requireEnv(["SUPABASE_SERVICE_ROLE_KEY"]);

console.log(`Mode: ${isApply ? "APPLY (Upsert Supabase + Post Discord Panels)" : "DRY-RUN"}`);

const guildRoles = await discordApi<Array<{ id: string; name: string }>>(
  botToken,
  `/guilds/${guildId}/roles`
);

const exactMap = new Map<string, { id: string; name: string }>();
const normMap = new Map<string, { id: string; name: string }>();
for (const role of guildRoles) {
  exactMap.set(role.name, role);
  normMap.set(normalizeName(role.name), role);
}

let totalMatched = 0;
let totalMissing = 0;

for (const seed of PANEL_SEEDS) {
  const options: Array<{ label: string; role_id: string }> = [];
  const missing: string[] = [];

  for (const roleName of seed.roleNames) {
    const matched = exactMap.get(roleName) ?? normMap.get(normalizeName(roleName));
    if (matched) {
      options.push({ label: matched.name, role_id: matched.id });
      totalMatched += 1;
    } else {
      missing.push(roleName);
      totalMissing += 1;
    }
  }

  console.log(
    `[${seed.slug}] ${seed.channelName} -> matched ${options.length}/${seed.roleNames.length} roles` +
      (missing.length > 0 ? ` | MISSING: ${missing.join(", ")}` : "")
  );

  if (!isApply || options.length === 0) {
    continue;
  }

  const maxValues = seed.mode === "single" ? 1 : options.length;
  const upserted = await supabaseApi<RolePanelRecord[]>(
    supabaseUrl,
    serviceRoleKey,
    "role_panels?on_conflict=guild_id,slug",
    {
      body: JSON.stringify([
        {
          channel_id: seed.channelId,
          color: seed.color,
          description: seed.description,
          guild_id: guildId,
          max_values: maxValues,
          options,
          slug: seed.slug,
          title: seed.title,
          updated_at: new Date().toISOString()
        }
      ]),
      method: "POST"
    }
  );

  const panel = upserted[0];
  if (!panel) {
    throw new Error(`Failed to upsert panel ${seed.slug}`);
  }

  const payload = buildRolePanelPayload(panel);
  const posted = await discordApi<{ id: string }>(
    botToken,
    `/channels/${seed.channelId}/messages`,
    {
      body: JSON.stringify(payload),
      method: "POST"
    }
  );

  await supabaseApi<RolePanelRecord[]>(
    supabaseUrl,
    serviceRoleKey,
    `role_panels?id=eq.${encodeURIComponent(panel.id)}`,
    {
      body: JSON.stringify({
        channel_id: seed.channelId,
        message_id: posted.id,
        updated_at: new Date().toISOString()
      }),
      method: "PATCH"
    }
  );

  console.log(`  ✅ Posted panel "${seed.title}" to ${seed.channelName} (message_id=${posted.id})`);
}

console.log(`\nSummary: matched=${totalMatched}, missing=${totalMissing}`);
