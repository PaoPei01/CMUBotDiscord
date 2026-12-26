import { jsonResponse } from "../discord/respond.js";
import type { DiscordEmbed, DiscordInteraction } from "../discord/types.js";

export type CampusTopic = "all" | "emergency" | "bus" | "map" | "life";

const CAMPUS_EMBEDS: Record<Exclude<CampusTopic, "all">, DiscordEmbed> = {
  bus: {
    color: 0x7c3aed,
    description:
      "ข้อมูลการเดินทางด้วย **รถม่วง (CMU Transit)** ภายในมหาวิทยาลัยเชียงใหม่ (ฟรีสำหรับนักศึกษาและบุคลากร):",
    fields: [
      {
        name: "🚌 เส้นทางหลัก",
        value:
          "วิ่งวนรอบ มช. ผ่านจุดสำคัญ เช่น หอหญิง/หอชาย, อ่างแก้ว, สำนักหอสมุด, คณะวิศวะ, วิทยา, มนุษย์, ศิลปกรรม, ศาลาธรรม และประตูหลัง มช."
      },
      {
        name: "📍 แอปติดตามรถแบบเรียลไทม์",
        value: "ใช้แอป **CMU Mobile** หรือ **CMU Transit** เพื่อเช็กตำแหน่งรถม่วงสายที่กำลังวิ่งมาถึงป้าย"
      },
      {
        name: "💡 เคล็ดลับช่วงสอบ",
        value: "เผื่อเวลาเดินทาง 10–15 นาทีช่วงคาบเปลี่ยนชั่วโมง และหลีกเลี่ยงทางโค้งหน้าอ่างแก้วช่วงฝนตกครับ"
      }
    ],
    title: "🚌 การเดินทางและรถม่วง มช."
  },
  emergency: {
    color: 0xef4444,
    description: "เบอร์ติดต่อฉุกเฉินและบริการดูแลช่วยเหลือนักศึกษามหาวิทยาลัยเชียงใหม่:",
    fields: [
      { inline: true, name: "🚨 เหตุฉุกเฉินทั่วไป", value: "**191** (ตำรวจ)" },
      { inline: true, name: "🚑 เจ็บป่วยฉุกเฉิน", value: "**1669** (สพฉ.)" },
      { inline: true, name: "🚒 ดับเพลิง", value: "**199**" },
      {
        name: "🏥 รพ.มหาราชนครเชียงใหม่ (สวนดอก)",
        value: "โทร **053-936-150** • ห้องฉุกเฉินตลอด 24 ชม."
      },
      {
        name: "🛡️ งานรักษาความปลอดภัย มช.",
        value: "โทร **053-941-191** / **053-943-191** (ตลอด 24 ชม.)"
      },
      {
        name: "💜 ศูนย์ให้คำปรึกษาสุขภาพจิต มช. (CMU Mind)",
        value: "โทร **053-943-061** หรือสายด่วนสุขภาพจิต **1323** (24 ชม.)"
      }
    ],
    title: "🆘 เบอร์ฉุกเฉินและสายด่วน มช."
  },
  life: {
    color: 0x10b981,
    description: "แหล่งข้อมูลและบริการนักศึกษา มช. ที่ใช้บ่อย:",
    fields: [
      {
        name: "📚 ระบบลงทะเบียน / ทะเบียนนักศึกษา",
        value: "https://www.reg.cmu.ac.th"
      },
      {
        name: "🌐 CMU IT Account / Wi-Fi (JumboNet)",
        value: "https://account.cmu.ac.th (สำหรับรีเซ็ตรหัสผ่านและตั้งค่าอีเมล)"
      },
      {
        name: "🏠 หอพักนักศึกษา มช.",
        value: "https://udo.oop.cmu.ac.th"
      },
      {
        name: "📖 สำนักหอสมุด มช. (CMU Library)",
        value: "https://library.cmu.ac.th"
      }
    ],
    title: "🎒 คู่มือชีวิตและลิงก์สำคัญ มช."
  },
  map: {
    color: 0x2563eb,
    description: "จุดสำคัญในมหาวิทยาลัยเชียงใหม่ พร้อมลิงก์เปิดแผนที่ Google Maps:",
    fields: [
      {
        inline: true,
        name: "🌊 อ่างแก้ว (Ang Kaew)",
        value: "[เปิดแผนที่](https://maps.google.com/?q=Ang+Kaew+Reservoir+CMU)"
      },
      {
        inline: true,
        name: "📖 สำนักหอสมุด มช.",
        value: "[เปิดแผนที่](https://maps.google.com/?q=Chiang+Mai+University+Library)"
      },
      {
        inline: true,
        name: "🏛️ หอประชุม มช.",
        value: "[เปิดแผนที่](https://maps.google.com/?q=Chiang+Mai+University+Auditorium)"
      },
      {
        inline: true,
        name: "🏢 สำนักทะเบียน (REG)",
        value: "[เปิดแผนที่](https://maps.google.com/?q=Registration+Office+CMU)"
      },
      {
        inline: true,
        name: "🏥 คณะแพทย์ / สวนดอก",
        value: "[เปิดแผนที่](https://maps.google.com/?q=Maharaj+Nakorn+Chiang+Mai+Hospital)"
      },
      {
        inline: true,
        name: "🍱 กาดหน้ามอ / หลังมอ",
        value: "[เปิดแผนที่](https://maps.google.com/?q=Kad+Na+Mor+Chiang+Mai)"
      }
    ],
    title: "🗺️ แผนที่และจุดสำคัญ มช."
  }
};

export function buildCampusComponents(selected: Exclude<CampusTopic, "all">) {
  return [
    {
      components: [
        {
          custom_id: "campus:topic",
          options: [
            {
              default: selected === "emergency",
              description: "191, 1669, รพ.สวนดอก, รปภ. มช., CMU Mind",
              emoji: { name: "🆘" },
              label: "เบอร์ฉุกเฉินและสายด่วน มช.",
              value: "emergency"
            },
            {
              default: selected === "bus",
              description: "เส้นทางรถม่วง มช. และแอปติดตามรถสด",
              emoji: { name: "🚌" },
              label: "รถม่วง มช. (CMU Transit)",
              value: "bus"
            },
            {
              default: selected === "map",
              description: "อ่างแก้ว, หอสมุด, หอประชุม, REG, สวนดอก, กาดหน้า/หลังมอ",
              emoji: { name: "🗺️" },
              label: "แผนที่และจุดสำคัญ มช.",
              value: "map"
            },
            {
              default: selected === "life",
              description: "REG, CMU IT, หอพักนักศึกษา, สำนักหอสมุด",
              emoji: { name: "🎒" },
              label: "คู่มือชีวิตและลิงก์สำคัญ มช.",
              value: "life"
            }
          ],
          placeholder: "เลือกหัวข้อข้อมูลภายใน มช. ที่ต้องการดู...",
          type: 3
        }
      ],
      type: 1
    }
  ];
}

function normalizeCampusTopic(raw: string | null | undefined): Exclude<CampusTopic, "all"> {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "emergency" || key === "bus" || key === "map" || key === "life") {
    return key;
  }
  return "emergency";
}

export function getCampusEmbeds(topic: string | null | undefined): DiscordEmbed[] {
  const key = (topic ?? "all").trim().toLowerCase() as CampusTopic;
  if (key === "emergency" || key === "bus" || key === "map" || key === "life") {
    return [CAMPUS_EMBEDS[key]];
  }
  return [
    CAMPUS_EMBEDS.emergency,
    CAMPUS_EMBEDS.bus,
    CAMPUS_EMBEDS.map,
    CAMPUS_EMBEDS.life
  ];
}

export function handleCampusCommand(
  interaction: DiscordInteraction,
  options?: { ephemeral?: boolean; hint?: string }
): Response {
  const rawTopic = interaction.data?.options?.find((opt) => opt.name === "topic")?.value;
  const rawStr = typeof rawTopic === "string" ? rawTopic.trim().toLowerCase() : "emergency";
  if (rawStr === "all") {
    return jsonResponse({
      data: {
        ...(options?.hint ? { content: options.hint } : {}),
        ...(options?.ephemeral ? { flags: 64 } : {}),
        components: buildCampusComponents("emergency"),
        embeds: getCampusEmbeds("all")
      },
      type: 4
    });
  }
  const topic = normalizeCampusTopic(rawStr);
  return jsonResponse({
    data: {
      ...(options?.hint ? { content: options.hint } : {}),
      ...(options?.ephemeral ? { flags: 64 } : {}),
      components: buildCampusComponents(topic),
      embeds: [CAMPUS_EMBEDS[topic]]
    },
    type: 4
  });
}

export function handleCampusComponent(interaction: DiscordInteraction): Response {
  const topic = normalizeCampusTopic(interaction.data?.values?.[0]);
  return jsonResponse({
    data: {
      components: buildCampusComponents(topic),
      embeds: [CAMPUS_EMBEDS[topic]]
    },
    type: 7
  });
}
