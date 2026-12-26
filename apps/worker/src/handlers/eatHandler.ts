import { jsonResponse } from "../discord/respond.js";
import type { DiscordEmbed, DiscordInteraction } from "../discord/types.js";

export type EatZone = "all" | "langmor" | "namor" | "faihin" | "inmor" | "nimman";
export type EatBudget = "all" | "low" | "mid" | "high";

export type CmuFoodSpot = {
  budget: Exclude<EatBudget, "all">;
  highlights: string;
  mapQuery: string;
  name: string;
  priceText: string;
  vibe: string;
  zone: Exclude<EatZone, "all">;
};

export const ZONE_LABELS: Record<EatZone, string> = {
  all: "ทุกโซนรอบ มช.",
  faihin: "กาดฝายหิน",
  inmor: "ในมอ / อ่างแก้ว / โรงอาหาร",
  langmor: "หลังมอ (ซอยวัดอุโมงค์ – สุเทพ)",
  namor: "หน้ามอ / กาดมาลิน",
  nimman: "นิมมาน / ศิริมังคลาจารย์"
};

export const BUDGET_LABELS: Record<EatBudget, string> = {
  all: "ทุกงบประมาณ",
  high: "จัดเต็ม (>150฿)",
  low: "ประหยัด (<60฿)",
  mid: "กลาง ๆ (60–150฿)"
};

export const CMU_FOOD_SPOTS: CmuFoodSpot[] = [
  {
    budget: "low",
    highlights: "ข้าวมันไก่ต้ม/ทอด น้ำซุปร้อน ๆ อิ่มคุ้มสไตล์เด็กหอ",
    mapQuery: "ข้าวมันไก่ หลังมอ เชียงใหม่",
    name: "ข้าวมันไก่หลังมอ",
    priceText: "45 – 60฿",
    vibe: "มื้อด่วนก่อนเข้าเรียน / เย็นหลังเลิกคลาส",
    zone: "langmor"
  },
  {
    budget: "mid",
    highlights: "หม่าล่าเสียบไม้ ปิ้งย่างเผ็ดชา เลือกความเผ็ดได้",
    mapQuery: "หม่าล่า หลังมอ เชียงใหม่",
    name: "โซนหม่าล่าหลังมอ (ถนนสุเทพ)",
    priceText: "60 – 130฿",
    vibe: "มื้อค่ำกับแก๊งเพื่อน / ดึก ๆ หิว",
    zone: "langmor"
  },
  {
    budget: "mid",
    highlights: "สุกี้แห้งผัดกระทะหอมกลิ่นไหม้นิด ๆ น้ำจิ้มเด็ด",
    mapQuery: "สุกี้ช้างเผือก หลังมอ เชียงใหม่",
    name: "สุกี้ช้างเผือก สาขาหลังมอ",
    priceText: "65 – 95฿",
    vibe: "คิวหน่อยแต่อร่อยคุ้ม มื้อเย็นยอดฮิต",
    zone: "langmor"
  },
  {
    budget: "low",
    highlights: "ก๋วยเตี๋ยวเรือน้ำตกเข้มข้น ชามเล็กสั่งเบิ้ลได้",
    mapQuery: "ก๋วยเตี๋ยวเรือ หลังมอ เชียงใหม่",
    name: "ก๋วยเตี๋ยวเรือหลังมอ",
    priceText: "40 – 60฿",
    vibe: "มื้อเที่ยงเร็ว ๆ สบายกระเป๋า",
    zone: "langmor"
  },
  {
    budget: "high",
    highlights: "หมูกระทะ / ปิ้งย่างบุฟเฟต์ ของกินเล่นแน่น ๆ",
    mapQuery: "หมูกระทะ หลังมอ เชียงใหม่",
    name: "หมูกระทะบุฟเฟต์หลังมอ",
    priceText: "199 – 299฿",
    vibe: "ฉลองสอบเสร็จ / นัดรวมรุ่นคณะ",
    zone: "langmor"
  },
  {
    budget: "low",
    highlights: "ข้าวซอยไก่/เนื้อ น้ำแกงเข้มข้น ราคานักศึกษา",
    mapQuery: "ข้าวซอย ซอยวัดอุโมงค์ เชียงใหม่",
    name: "ข้าวซอยซอยวัดอุโมงค์",
    priceText: "45 – 60฿",
    vibe: "มื้อสาย-เที่ยง สบาย ๆ ใกล้หอนอก",
    zone: "langmor"
  },
  {
    budget: "low",
    highlights: "ข้าวราดแกง ตามสั่ง ก๋วยเตี๋ยว และขนมหวานครบในที่เดียว",
    mapQuery: "กาดฝายหิน มหาวิทยาลัยเชียงใหม่",
    name: "ศูนย์อาหารกาดฝายหิน",
    priceText: "35 – 55฿",
    vibe: "ประหยัดสุด อิ่มไว ใกล้คณะวิทย์/วิศวะ",
    zone: "faihin"
  },
  {
    budget: "low",
    highlights: "ส้มตำ ไก่ย่าง ข้าวเหนียว น้ำตก แซ่บ ๆ ราคานักศึกษา",
    mapQuery: "ร้านส้มตำ กาดฝายหิน มช",
    name: "โซนส้มตำ-ไก่ย่าง กาดฝายหิน",
    priceText: "45 – 60฿",
    vibe: "มื้อเที่ยงแซ่บ ๆ กับเพื่อนร่วมเซค",
    zone: "faihin"
  },
  {
    budget: "low",
    highlights: "น้ำปั่น ชาเย็น โกโก้เข้มข้น ราคามิตรภาพ",
    mapQuery: "กาดฝายหิน มช",
    name: "ร้านน้ำปั่น-ของหวาน กาดฝายหิน",
    priceText: "25 – 45฿",
    vibe: "เติมน้ำตาลก่อนเข้าห้องแล็บช่วงบ่าย",
    zone: "faihin"
  },
  {
    budget: "low",
    highlights: "โรงอาหารกลาง อมช. อาหารหลากหลาย รวดเร็ว ราคาถูกมาก",
    mapQuery: "องค์การนักศึกษามหาวิทยาลัยเชียงใหม่ อมช",
    name: "โรงอาหาร อมช. (ศาลาอ่างแก้ว)",
    priceText: "35 – 55฿",
    vibe: "สะดวกสุดระหว่างพักเปลี่ยนคาบ",
    zone: "inmor"
  },
  {
    budget: "mid",
    highlights: "กาแฟสด ชาเขียว เบเกอรี่ วิวริมอ่างแก้วสุดชิล",
    mapQuery: "Living a Dream อ่างแก้ว มช",
    name: "คาเฟ่ริมอ่างแก้ว (Living a Dream)",
    priceText: "70 – 140฿",
    vibe: "นั่งอ่านหนังสือ / พักสายตาดูวิวอ่างแก้ว",
    zone: "inmor"
  },
  {
    budget: "low",
    highlights: "อาหารตามสั่ง ก๋วยเตี๋ยว และร้านข้าวใต้ตึกคณะ",
    mapQuery: "โรงอาหาร คณะวิศวกรรมศาสตร์ มช",
    name: "โรงอาหารคณะวิศวะ / คณะวิทย์",
    priceText: "35 – 55฿",
    vibe: "อิ่มเร็ว เดินเข้าตึกเรียนต่อได้เลย",
    zone: "inmor"
  },
  {
    budget: "mid",
    highlights: "โซนสตรีทฟู้ด ของกินเล่น ยำ ข้าวหน้าต่าง ๆ เดินเพลิน",
    mapQuery: "กาดหน้ามอ มาลินพลาซ่า เชียงใหม่",
    name: "กาดหน้ามอ (มาลินพลาซ่า)",
    priceText: "60 – 140฿",
    vibe: "เดินเล่นเย็น ๆ ช้อปปิ้งพร้อมหาของกิน",
    zone: "namor"
  },
  {
    budget: "high",
    highlights: "ชาบูบุฟเฟต์ น้ำซุปเลือกได้ ใกล้ประตูหน้า มช.",
    mapQuery: "ชาบู หน้ามอ เชียงใหม่",
    name: "ชาบูบุฟเฟต์โซนหน้ามอ",
    priceText: "219 – 349฿",
    vibe: "เลี้ยงสายรหัส / ฉลองปิดเทอม",
    zone: "namor"
  },
  {
    budget: "low",
    highlights: "ข้าวหมูแดง หมูกรอบ บะหมี่เกี๊ยว อิ่มจุก ๆ",
    mapQuery: "หน้ามหาวิทยาลัยเชียงใหม่ ถนนห้วยแก้ว",
    name: "โซนข้าวหน้า-บะหมี่ หน้า มช.",
    priceText: "45 – 60฿",
    vibe: "มื้อเย็นง่าย ๆ ก่อนกลับหอ",
    zone: "namor"
  },
  {
    budget: "mid",
    highlights: "ก๋วยเตี๋ยวเส้นอัญชันสีม่วงเอกลักษณ์ หมูนุ่มรสกลมกล่อม",
    mapQuery: "ก๋วยเตี๋ยวอัญชัน ศิริมังคลาจารย์ เชียงใหม่",
    name: "ก๋วยเตี๋ยวอัญชัน (ศิริมังคลาจารย์)",
    priceText: "65 – 120฿",
    vibe: "ร้านดังถ่ายรูปสวย พาเพื่อนต่างมอกินได้",
    zone: "nimman"
  },
  {
    budget: "mid",
    highlights: "ข้าวซอยสูตรเข้มข้น เครื่องแน่น สไตล์นิมมาน",
    mapQuery: "ข้าวซอยนิมมาน เชียงใหม่",
    name: "ข้าวซอยนิมมาน",
    priceText: "90 – 150฿",
    vibe: "มื้อพิเศษวันหยุด / รับแขก",
    zone: "nimman"
  },
  {
    budget: "high",
    highlights: "สลัดผักออร์แกนิกจานยักษ์ สเต๊ก และอาหารฟิวชัน",
    mapQuery: "โอ้กะจู๋ นิมมาน เชียงใหม่",
    name: "โอ้กะจู๋ สาขานิมมาน",
    priceText: "200 – 400฿",
    vibe: "กินแชร์กับเพื่อนหลาย ๆ คน คุ้มและอิ่มมาก",
    zone: "nimman"
  },
  {
    budget: "mid",
    highlights: "คาเฟ่ขนมหวาน บิงซู โทสต์ และกาแฟเปิดดึก",
    mapQuery: "คาเฟ่ ศิริมังคลาจารย์ เชียงใหม่",
    name: "โซนคาเฟ่-ของหวาน ศิริมังคลาจารย์",
    priceText: "80 – 150฿",
    vibe: "นั่งปั่นโปรเจกต์ / ติวหนังสือกับเพื่อน",
    zone: "nimman"
  }
];

export function normalizeEatZone(raw: string | null | undefined): EatZone {
  const value = (raw ?? "").trim().toLowerCase();
  if (
    value === "langmor" ||
    value === "namor" ||
    value === "faihin" ||
    value === "inmor" ||
    value === "nimman"
  ) {
    return value;
  }
  return "all";
}

export function normalizeEatBudget(raw: string | null | undefined): EatBudget {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "low" || value === "mid" || value === "high") {
    return value;
  }
  return "all";
}

export function pickFoodSpot(
  zone: EatZone,
  budget: EatBudget,
  excludeName?: string,
  rng: () => number = Math.random
): CmuFoodSpot | null {
  const filtered = CMU_FOOD_SPOTS.filter((spot) => {
    const zoneMatch = zone === "all" || spot.zone === zone;
    const budgetMatch = budget === "all" || spot.budget === budget;
    return zoneMatch && budgetMatch;
  });

  if (filtered.length === 0) {
    return null;
  }

  const pool =
    excludeName && filtered.length > 1
      ? filtered.filter((spot) => spot.name !== excludeName)
      : filtered;

  const index = Math.floor(rng() * pool.length);
  return pool[index] ?? pool[0] ?? null;
}

export function buildEatResponsePayload(
  zone: EatZone,
  budget: EatBudget,
  spot: CmuFoodSpot | null
) {
  if (!spot) {
    const embed: DiscordEmbed = {
      color: 0xf59e0b,
      description: `ยังไม่พบร้านที่ตรงกับ **${ZONE_LABELS[zone]}** + งบ **${BUDGET_LABELS[budget]}** ลองเลือกเป็น **ทุกโซน** หรือ **ทุกงบประมาณ** ดูนะครับ!`,
      fields: [],
      title: "🍜 ไม่พบร้านตามตัวกรองนี้"
    };
    return {
      components: [
        {
          components: [
            {
              custom_id: "eat:reroll:all:all",
              emoji: { name: "🎲" },
              label: "สุ่มใหม่ (ทุกโซน/ทุกงบ)",
              style: 1,
              type: 2
            }
          ],
          type: 1
        }
      ],
      embeds: [embed]
    };
  }

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.mapQuery)}`;
  const embed: DiscordEmbed = {
    color: 0xf97316,
    description: `วันนี้จัดร้านนี้เลยครับ 👉 **${spot.name}**`,
    fields: [
      { inline: true, name: "📍 โซน", value: ZONE_LABELS[spot.zone] },
      { inline: true, name: "💸 ช่วงราคา", value: spot.priceText },
      { name: "✨ จุดเด่น / เมนูแนะนำ", value: spot.highlights },
      { name: "🎯 เหมาะกับ", value: spot.vibe }
    ],
    footer: {
      text: `ตัวกรอง: ${ZONE_LABELS[zone]} • ${BUDGET_LABELS[budget]}`
    },
    title: "🍜 วันนี้กินอะไรดี? (CMU Food Picker)"
  };

  return {
    components: [
      {
        components: [
          {
            custom_id: `eat:reroll:${zone}:${budget}`,
            emoji: { name: "🎲" },
            label: "สุ่มใหม่อีกที",
            style: 1,
            type: 2
          },
          {
            emoji: { name: "📍" },
            label: "เปิด Google Maps",
            style: 5,
            type: 2,
            url: mapsUrl
          }
        ],
        type: 1
      }
    ],
    embeds: [embed]
  };
}

export function handleEatCommand(
  interaction: DiscordInteraction,
  options?: { ephemeral?: boolean; hint?: string }
): Response {
  const zoneOpt = interaction.data?.options?.find((opt) => opt.name === "zone");
  const budgetOpt = interaction.data?.options?.find((opt) => opt.name === "budget");
  const zone = normalizeEatZone(typeof zoneOpt?.value === "string" ? zoneOpt.value : "all");
  const budget = normalizeEatBudget(typeof budgetOpt?.value === "string" ? budgetOpt.value : "all");
  const spot = pickFoodSpot(zone, budget);

  return jsonResponse({
    data: {
      ...(options?.hint ? { content: options.hint } : {}),
      ...(options?.ephemeral ? { flags: 64 } : {}),
      ...buildEatResponsePayload(zone, budget, spot)
    },
    type: 4
  });
}

export function handleEatComponent(interaction: DiscordInteraction): Response {
  const customId = interaction.data?.custom_id ?? "";
  const parts = customId.split(":");
  const zone = normalizeEatZone(parts[2]);
  const budget = normalizeEatBudget(parts[3]);
  const currentTitle = interaction.message?.embeds?.[0]?.title ?? "";
  const excludeName = currentTitle.replace(/^[^\s]+\s+/u, "").trim() || undefined;
  const spot = pickFoodSpot(zone, budget, excludeName);

  return jsonResponse({
    data: buildEatResponsePayload(zone, budget, spot),
    type: 7
  });
}
