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
    desc: "คลังชีทสรุป PDF พร้อมอ่านตัวอย่างฟรี 10–20% และลายน้ำดิจิทัล 2 ชั้น — เปิดรับ Creator นักศึกษา มช. มาลงขายชีทสร้างรายได้เสริม!",
    emoji: "📚",
    highlights: [
      "อ่านตัวอย่างชีทฟรีก่อนซื้อ ดาวน์โหลดได้ทันทีหลังโอนผ่าน PromptPay QR",
      "เปิดรับ Creator นักศึกษา มช. รุ่นแรก ลงขายชีทสรุปพร้อมระบบตรวจสลิปอัตโนมัติ",
      "ใช้บัญชีเดียวด้วย PaoID"
    ],
    label: "PaoLearn",
    url: "https://paolearn.salapaostudio.com?ref=hellocmu_discord"
  },
  paovocab: {
    color: 0x8b5cf6,
    desc: "เกมทายคำศัพท์และควิซภาษาถิ่นไทย 3 ภาค 900 คำ (คำเมือง / อีสาน / ใต้) พร้อมโหมดปัดตั้งวง เสียงอ่าน และระบบทบทวน SRS",
    emoji: "🧠",
    highlights: [
      "ลองเล่นมินิเกมภาษาถิ่น 3 ภาคในดิสก์ได้ทันทีด้วยคำสั่ง `/vocab`",
      "บนเว็บมี 900 คำ, 8 โหมดเกม (ปัดตั้งวง, แข่งทีม, วัดระดับ A1–C1) และเล่นออฟไลน์ได้",
      "ใช้ฟรีและซิงก์สถิติข้ามเครื่องด้วย PaoID"
    ],
    label: "PaoVocab",
    url: "https://paovocab.salapaostudio.com?ref=hellocmu_discord"
  },
  paojod: {
    color: 0xf59e0b,
    desc: "แอปบันทึกรายรับ-รายจ่าย คำนวณงบ Safe-to-Spend รายวัน จดไวใน 3 วิผ่าน LINE Bot และหารบิลกับเพื่อน",
    emoji: "💰",
    highlights: [
      "ใช้คู่กับคำสั่ง `/split` หารค่าหมูกระทะ/ค่าหอ/ค่าทริปกับเพื่อนในดิสก์",
      "พิมพ์จดผ่าน LINE Bot เช่น \"กาแฟ 65\" ระบบตัดงบรายวันให้ทันที",
      "ใช้งานฟรีไม่จำกัดรายการ เชื่อมด้วย PaoID"
    ],
    label: "PaoJod",
    url: "https://paojod.salapaostudio.com?ref=hellocmu_discord"
  },
  paolekha: {
    color: 0x10b981,
    desc: "เลขาส่วนตัว AI แปลงภาษาไทยธรรมชาติเป็นนัดหมายลงปฏิทิน + To-Do + Daily Brief เชื่อม LINE และ Google Calendar",
    emoji: "📅",
    highlights: [
      "ใช้คู่กับคำสั่ง `/calendar` จดวันสอบ วันถอน W และเดดไลน์ส่งงาน",
      "พิมพ์สั้น ๆ เช่น \"ส่งงานวันศุกร์ 17:00\" ระบบลงปฏิทินและเตือนให้อัตโนมัติ",
      "ใช้งานฟรีในแพ็กเกจพื้นฐาน เชื่อมด้วย PaoID"
    ],
    label: "PaoLekha",
    url: "https://paolekha.salapaostudio.com?ref=hellocmu_discord"
  },
  paotown: {
    color: 0x0ea5e9,
    desc: "ระบบบริหารจัดการหอพักและอพาร์ตเมนต์สำหรับเจ้าของกิจการ — ผังห้อง, AI สแกนมิเตอร์น้ำ-ไฟ, ออกบิล, ตรวจสลิป PromptPay และแจ้งซ่อมผ่าน LINE OA",
    emoji: "🏢",
    highlights: [
      "เหมาะสำหรับครอบครัวหรือเพื่อนที่ทำธุรกิจหอพัก/อพาร์ตเมนต์",
      "ใช้งานฟรีสูงสุด 10 ห้อง จดมิเตอร์-วางบิลครบในที่เดียว",
      "เชื่อมบัญชีเดียวด้วย PaoID"
    ],
    label: "PaoTown",
    url: "https://paotown.salapaostudio.com?ref=hellocmu_discord"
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
            { label: "🧠 PaoVocab", style: 5, type: 2, url: SALAPAO_APPS.paovocab.url },
            { label: "💰 PaoJod", style: 5, type: 2, url: SALAPAO_APPS.paojod.url },
            { label: "📅 PaoLekha", style: 5, type: 2, url: SALAPAO_APPS.paolekha.url },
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
