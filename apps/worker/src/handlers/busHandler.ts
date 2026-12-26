import { jsonResponse } from "../discord/respond.js";
import type { DiscordEmbed, DiscordInteraction } from "../discord/types.js";

export type BusRouteId = "all" | "1" | "2" | "3" | "4" | "5";

type BusRouteInfo = {
  color: number;
  hours: string;
  id: Exclude<BusRouteId, "all">;
  name: string;
  stops: string[];
  tips: string;
};

const BUS_ROUTES: Record<Exclude<BusRouteId, "all">, BusRouteInfo> = {
  "1": {
    color: 0x7c3aed,
    hours: "07:00 – 22:00 น. (ออกทุก 5–10 นาทีช่วงเร่งด่วน)",
    id: "1",
    name: "🚌 สาย 1 — สายหลักรอบ มช. (สวนสัก)",
    stops: [
      "หน้า มช. (ประตูหลัก)",
      "หอพักนักศึกษาหญิง/ชาย",
      "อ่างแก้ว / ศาลาธรรม",
      "สำนักหอสมุด มช.",
      "คณะวิศวกรรมศาสตร์",
      "คณะวิทยาศาสตร์",
      "คณะมนุษยศาสตร์",
      "ประตูหลัง มช."
    ],
    tips: "สายยอดฮิตสุด ช่วง 07:45–08:15 น. และ 12:00 น. คนแน่น ควรเผื่อเวลา 10–15 นาที"
  },
  "2": {
    color: 0x10b981,
    hours: "07:00 – 20:00 น.",
    id: "2",
    name: "🚌 สาย 2 — เกษตร / อุตสาหกรรมเกษตร / แม่เหียะ",
    stops: [
      "หน้า มช.",
      "คณะเกษตรศาสตร์",
      "คณะสถาปัตยกรรมศาสตร์",
      "คณะวิจิตรศิลป์",
      "จุดเชื่อมต่อศูนย์แม่เหียะ (อก. / สัตวแพทย์)"
    ],
    tips: "สำหรับนักศึกษาศูนย์แม่เหียะ (อก. / สัตวแพทย์) เช็กรอบรถรับ-ส่งระหว่างสวนสัก–แม่เหียะในแอป CMU Transit"
  },
  "3": {
    color: 0x0ea5e9,
    hours: "07:00 – 21:00 น.",
    id: "3",
    name: "🚌 สาย 3 — สายสวนดอก (สายวิทยาศาสตร์สุขภาพ)",
    stops: [
      "สวนสัก (หอพัก / อมช.)",
      "ประตูสวนดอก / รพ.มหาราชนครเชียงใหม่",
      "คณะแพทยศาสตร์",
      "คณะพยาบาลศาสตร์",
      "คณะเภสัชศาสตร์",
      "คณะทันตแพทยศาสตร์",
      "คณะเทคนิคการแพทย์"
    ],
    tips: "เชื่อมต่อฝั่งสวนสักกับฝั่งสวนดอก สะดวกมากสำหรับเรียนวิชา GE ข้ามฝั่ง"
  },
  "4": {
    color: 0xf59e0b,
    hours: "07:00 – 21:00 น.",
    id: "4",
    name: "🚌 สาย 4 — หอใน / นิติ / รัฐศาสตร์ / บริหาร / เศรษฐศาสตร์",
    stops: [
      "โซนหอพักนักศึกษา (หอ 1–7 / หอ 40 ปี)",
      "ศาลาธรรม / สำนักทะเบียน (REG)",
      "คณะนิติศาสตร์",
      "คณะรัฐศาสตร์ฯ",
      "คณะบริหารธุรกิจ (CMUBS)",
      "คณะเศรษฐศาสตร์"
    ],
    tips: "ผ่านสำนักทะเบียน (REG) และโซนคณะสายสังคมศาสตร์โดยตรง"
  },
  "5": {
    color: 0xec4899,
    hours: "07:00 – 21:00 น.",
    id: "5",
    name: "🚌 สาย 5 — CAMT / ศึกษาศาสตร์ / สื่อสารมวลชน / ประตูวิศวะ",
    stops: [
      "หน้า มช.",
      "วิทยาลัยศิลปะ สื่อ และเทคโนโลยี (CAMT)",
      "คณะศึกษาศาสตร์",
      "คณะการสื่อสารมวลชน",
      "ประตูวิศวะ / หลัง มช."
    ],
    tips: "เหมาะกับเด็ก CAMT, ศึกษาฯ, แมสคอม และคนที่พักหอนอกฝั่งหลัง มช."
  }
};

export function normalizeBusRoute(raw: string | null | undefined): BusRouteId {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "1" || value === "2" || value === "3" || value === "4" || value === "5") {
    return value;
  }
  return "all";
}

export function buildBusEmbed(routeId: BusRouteId): DiscordEmbed {
  if (routeId === "all") {
    return {
      color: 0x7c3aed,
      description:
        "บริการ **รถไฟฟ้าขนส่งมวลชน มช. (รถม่วง / CMU Transit)** ฟรีสำหรับนักศึกษาและบุคลากร เลือกสายจากเมนูด้านล่างเพื่อดูจุดจอดแบบละเอียดครับ:",
      fields: Object.values(BUS_ROUTES).map((route) => ({
        name: route.name,
        value: `🕒 ${route.hours}\n📍 ${route.stops.slice(0, 4).join(" → ")} ...`
      })),
      footer: {
        text: "เช็กพิกัดรถสดแบบเรียลไทม์ผ่านแอป CMU Mobile / CMU Transit"
      },
      title: "🚌 คู่มือรถม่วง มช. (CMU Transit)"
    };
  }

  const route = BUS_ROUTES[routeId];
  return {
    color: route.color,
    description: `🕒 **เวลาเดินรถ:** ${route.hours}`,
    fields: [
      {
        name: "📍 จุดจอดสำคัญ",
        value: route.stops.map((stop, index) => `${index + 1}. ${stop}`).join("\n")
      },
      {
        name: "💡 เคล็ดลับการเดินทาง",
        value: route.tips
      },
      {
        name: "📱 ติดตามรถแบบเรียลไทม์",
        value: "เปิดแอป **CMU Mobile** หรือ **CMU Transit** เพื่อดูตำแหน่งรถม่วงที่กำลังเข้าป้าย"
      }
    ],
    title: route.name
  };
}

export function buildBusComponents(selected: BusRouteId) {
  return [
    {
      components: [
        {
          custom_id: "bus:route",
          options: [
            {
              default: selected === "all",
              description: "ดูภาพรวมรถม่วง มช. ทุกสาย",
              emoji: { name: "🗺️" },
              label: "ภาพรวมทุกสาย",
              value: "all"
            },
            ...Object.values(BUS_ROUTES).map((route) => ({
              default: selected === route.id,
              description: route.stops.slice(0, 3).join(" • ").slice(0, 95),
              emoji: { name: "🚌" },
              label: `สาย ${route.id}`,
              value: route.id
            }))
          ],
          placeholder: "เลือกสายรถม่วงที่ต้องการดู...",
          type: 3
        }
      ],
      type: 1
    }
  ];
}

export function handleBusCommand(
  interaction: DiscordInteraction,
  options?: { ephemeral?: boolean; hint?: string }
): Response {
  const option = interaction.data?.options?.find((opt) => opt.name === "route");
  const routeId = normalizeBusRoute(typeof option?.value === "string" ? option.value : "all");

  return jsonResponse({
    data: {
      ...(options?.hint ? { content: options.hint } : {}),
      ...(options?.ephemeral ? { flags: 64 } : {}),
      components: buildBusComponents(routeId),
      embeds: [buildBusEmbed(routeId)]
    },
    type: 4
  });
}

export function handleBusComponent(interaction: DiscordInteraction): Response {
  const selected = normalizeBusRoute(interaction.data?.values?.[0]);
  return jsonResponse({
    data: {
      components: buildBusComponents(selected),
      embeds: [buildBusEmbed(selected)]
    },
    type: 7
  });
}
