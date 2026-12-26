type DiscordCommandOption = {
  choices?: Array<{ name: string; value: string }>;
  description: string;
  name: string;
  required: boolean;
  type: number;
};

type DiscordCommand = {
  default_member_permissions?: string;
  description: string;
  name: string;
  options: DiscordCommandOption[];
  type: number;
};

function requireEnv(candidates: string[]): string {
  for (const candidate of candidates) {
    const value = process.env[candidate]?.trim();

    if (value) {
      return value;
    }
  }

  throw new Error(`${candidates.join(" or ")} is required`);
}

async function readDiscordResponse(response: Response): Promise<string> {
  const text = await response.text();
  return text.length > 0 ? text : response.statusText;
}

const botToken = requireEnv(["DISCORD_BOT_TOKEN", "DISCORD_TOKEN"]);
const applicationId = requireEnv(["DISCORD_APPLICATION_ID", "DISCORD_CLIENT_ID"]);
const guildId = requireEnv(["DISCORD_GUILD_ID"]);

const commands: DiscordCommand[] = [
  {
    description: "ถามคำถามจากฐานข้อมูลนักศึกษา",
    name: "ask",
    options: [
      {
        description: "คำถามที่ต้องการถาม",
        name: "question",
        required: true,
        type: 3
      }
    ],
    type: 1
  },
  {
    default_member_permissions: "8",
    description: "โพสต์แผงปุ่มยืนยันตัวตนอัตโนมัติ (เฉพาะแอดมิน)",
    name: "verify-panel",
    options: [],
    type: 1
  },
  {
    default_member_permissions: "8",
    description: "โพสต์แผงปุ่มเปิดตั๋วติดต่อแอดมิน (เฉพาะแอดมิน)",
    name: "ticket-panel",
    options: [],
    type: 1
  },
  {
    default_member_permissions: "8",
    description: "โพสต์แผงเลือกรับยศด้วยตัวเอง (เฉพาะแอดมิน)",
    name: "role-panel",
    options: [
      {
        description: "slug ของแผงยศจากหน้าเว็บ Admin /role-panels",
        name: "slug",
        required: true,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "เช็กค่าฝุ่น PM2.5 ล่าสุดที่มหาวิทยาลัยเชียงใหม่",
    name: "pm25",
    options: [],
    type: 1
  },
  {
    description: "เปลี่ยนคณะ / สังกัดของคุณ (สำหรับ Dek CMU ที่ยืนยันตัวตนแล้ว)",
    name: "faculty",
    options: [],
    type: 1
  },
  {
    description: "เปลี่ยนชั้นปีของคุณ (สำหรับ Dek CMU ที่ยืนยันตัวตนแล้ว)",
    name: "year",
    options: [],
    type: 1
  },
  {
    description: "ดูกำหนดการสำคัญและปฏิทินการศึกษา มช. ที่กำลังจะมาถึง",
    name: "calendar",
    options: [],
    type: 1
  },
  {
    description: "คู่มือชีวิตใน มช. (เบอร์ฉุกเฉิน, รถม่วง, แผนที่, ลิงก์สำคัญ)",
    name: "campus",
    options: [
      {
        choices: [
          { name: "ทั้งหมด (All)", value: "all" },
          { name: "เบอร์ฉุกเฉิน มช.", value: "emergency" },
          { name: "รถม่วง CMU Transit", value: "bus" },
          { name: "แผนที่จุดสำคัญ", value: "map" },
          { name: "ลิงก์บริการนักศึกษา", value: "life" }
        ],
        description: "หัวข้อที่ต้องการดู",
        name: "topic",
        required: false,
        type: 3
      }
    ],
    type: 1
  }
];

const response = await fetch(
  `https://discord.com/api/v10/applications/${applicationId}/guilds/${guildId}/commands`,
  {
    body: JSON.stringify(commands),
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json"
    },
    method: "PUT"
  }
);

if (!response.ok) {
  const message = await readDiscordResponse(response);
  throw new Error(`Discord command registration failed: ${response.status} ${message}`);
}

console.log(`Registered ${commands.length} worker slash command(s).`);
