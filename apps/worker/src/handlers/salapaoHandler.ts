import { jsonResponse } from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordEmbed, DiscordInteraction } from "../discord/types.js";

export type SalapaoAppId = "all" | "paolearn" | "paotown" | "paovocab" | "paojod" | "paolekha";

type SalapaoAppInfo = {
  color: number;
  desc: string;
  emoji: string;
  highlights: string[];
  label: string;
  url: string;
};

export const SALAPAO_APPS: Record<Exclude<SalapaoAppId, "all">, SalapaoAppInfo> = {
  paolearn: {
    color: 0x7c3aed,
    desc: "คลังชีทสรุป PDF, ข้อสอบ และคอร์สเรียนดิจิทัล — เด็ก มช. ทั้งซื้อชีทติวสอบและเปิดร้านขายชีทของตัวเองได้!",
    emoji: "📚",
    highlights: [
      "รวมชีทสรุปวิชาเรียน & แนวข้อสอบพร้อมดาวน์โหลดทันทีหลังชำระเงิน",
      "เปิดรับ Creator นักศึกษา มช. มาลงขายชีทสรุปสร้างรายได้เสริม",
      "รองรับ PromptPay QR — เชื่อมบัญชีเดียวด้วย PaoID"
    ],
    label: "PaoLearn",
    url: "https://paolearn.salapaostudio.com?ref=hellocmu_discord"
  },
  paotown: {
    color: 0x0ea5e9,
    desc: "ระบบและพื้นที่สำหรับหอพัก/ชุมชน — เหมาะกับชาว มช. ที่กำลังหาหอพักหรือหารูมเมทอย่างปลอดภัย",
    emoji: "🏠",
    highlights: [
      "ใช้คู่กับฟอรั่ม #🏠-หาหอ-หารูมเมท-paotown ในเซิร์ฟเวอร์นี้",
      "สนับสนุนการจัดการข้อมูลหอพักและพื้นที่ออนไลน์แบบเป็นระบบ",
      "เชื่อมบัญชีเดียวด้วย PaoID"
    ],
    label: "PaoTown",
    url: "https://paotown.salapaostudio.com?ref=hellocmu_discord"
  },
  paovocab: {
    color: 0x8b5cf6,
    desc: "เว็บแอปฝึกท่องคำศัพท์ อังกฤษ / TOEIC / CMU-ePro / คำเมือง พร้อมระบบ Quiz และ Spaced Repetition",
    emoji: "🧠",
    highlights: [
      "ลองเล่นมินิเกมฟรีได้ทันทีในดิสก์ด้วยคำสั่ง `/vocab`!",
      "ระบบทบทวนคำศัพท์อัจฉริยะ (Spaced Repetition) จำแม่นขึ้นก่อนสอบ",
      "เชื่อมบัญชีเดียวด้วย PaoID"
    ],
    label: "PaoVocab",
    url: "https://paovocab.salapaostudio.com?ref=hellocmu_discord"
  },
  paojod: {
    color: 0xf59e0b,
    desc: "เว็บแอปช่วยจดบันทึก จัดการงาน และช่วยจำข้อมูลสำคัญสำหรับนักศึกษา",
    emoji: "📝",
    highlights: [
      "จดกำหนดการสอบ วันถอน W และโน้ตสำคัญจาก `/calendar` และ `/ask`",
      "เข้าถึงได้จากทุกอุปกรณ์ผ่านเบราว์เซอร์ (PWA)",
      "เชื่อมบัญชีเดียวด้วย PaoID"
    ],
    label: "PaoJod",
    url: "https://paojod.salapaostudio.com?ref=hellocmu_discord"
  },
  paolekha: {
    color: 0x10b981,
    desc: "เครื่องมือช่วยคำนวณ จัดการตัวเลข และบันทึกรายรับ-รายจ่ายสำหรับชีวิตเด็กหอ",
    emoji: "💰",
    highlights: [
      "ใช้คู่กับคำสั่ง `/split` หารค่าหมูกระทะ/ค่าหอ/ค่าทริปกับเพื่อนในดิสก์",
      "ช่วยวางแผนการเงินและติดตามค่าใช้จ่ายรายเดือน",
      "เชื่อมบัญชีเดียวด้วย PaoID"
    ],
    label: "PaoLekha",
    url: "https://paolekha.salapaostudio.com?ref=hellocmu_discord"
  }
};

export function normalizeSalapaoApp(raw: string | null | undefined): SalapaoAppId {
  const val = (raw ?? "").trim().toLowerCase();
  if (
    val === "paolearn" ||
    val === "paotown" ||
    val === "paovocab" ||
    val === "paojod" ||
    val === "paolekha"
  ) {
    return val;
  }
  return "all";
}

export function buildSalapaoPayload(appId: SalapaoAppId): {
  components: DiscordActionRowComponent[];
  embeds: DiscordEmbed[];
} {
  const selectRow: DiscordActionRowComponent = {
    components: [
      {
        custom_id: "salapao:app",
        options: [
          {
            default: appId === "all",
            description: "ภาพรวมทั้งหมด + PaoID",
            emoji: { name: "🥟" },
            label: "ภาพรวม SALAPAO STUDIO",
            value: "all"
          },
          ...Object.entries(SALAPAO_APPS).map(([id, info]) => ({
            default: appId === id,
            description: info.desc.slice(0, 95),
            emoji: { name: info.emoji },
            label: info.label,
            value: id
          }))
        ],
        placeholder: "เลือกแอปในเครือ SALAPAO STUDIO...",
        type: 3
      }
    ],
    type: 1
  };

  if (appId === "all") {
    return {
      components: [
        selectRow,
        {
          components: [
            { label: "📚 PaoLearn", style: 5, type: 2, url: SALAPAO_APPS.paolearn.url },
            { label: "🏠 PaoTown", style: 5, type: 2, url: SALAPAO_APPS.paotown.url },
            { label: "🧠 PaoVocab", style: 5, type: 2, url: SALAPAO_APPS.paovocab.url },
            { label: "🔐 PaoID", style: 5, type: 2, url: "https://id.salapaostudio.com?ref=hellocmu_discord" }
          ],
          type: 1
        }
      ],
      embeds: [
        {
          color: 0x7c3aed,
          description:
            "พาร์ทเนอร์เครื่องมือการเรียนและชีวิตนักศึกษา มช. ในเครือ **SALAPAO STUDIO** — ใช้บัญชีกลาง **PaoID** เดียวเชื่อมครบทุกบริการ!",
          fields: Object.values(SALAPAO_APPS).map((app) => ({
            inline: true,
            name: `${app.emoji} ${app.label}`,
            value: `[เปิดเว็บ](${app.url})`
          })),
          footer: { text: "Hello CMU × SALAPAO STUDIO • เลือกแอปจาก Dropdown ด้านล่างเพื่อดูรายละเอียด" },
          title: "🥟 SALAPAO STUDIO × Hello CMU (สิทธิพิเศษเด็ก มช.)"
        }
      ]
    };
  }

  const app = SALAPAO_APPS[appId];
  return {
    components: [
      selectRow,
      {
        components: [
          { label: `${app.emoji} เปิดใช้งาน ${app.label}`, style: 5, type: 2, url: app.url },
          { label: "🥟 เว็บหลัก SALAPAO", style: 5, type: 2, url: "https://www.salapaostudio.com?ref=hellocmu_discord" }
        ],
        type: 1
      }
    ],
    embeds: [
      {
        color: app.color,
        description: app.desc,
        fields: [
          {
            name: "✨ จุดเด่นสำหรับนักศึกษา มช.",
            value: app.highlights.map((h) => `• ${h}`).join("\n")
          }
        ],
        footer: { text: "Hello CMU × SALAPAO STUDIO" },
        title: `${app.emoji} ${app.label}`
      }
    ]
  };
}

export function handleSalapaoCommand(interaction: DiscordInteraction): Response {
  const raw = interaction.data?.options?.find((opt) => opt.name === "app")?.value;
  const appId = normalizeSalapaoApp(typeof raw === "string" ? raw : "all");
  return jsonResponse({ data: buildSalapaoPayload(appId), type: 4 });
}

export function handleSalapaoComponent(interaction: DiscordInteraction): Response {
  const appId = normalizeSalapaoApp(interaction.data?.values?.[0]);
  return jsonResponse({ data: buildSalapaoPayload(appId), type: 7 });
}
