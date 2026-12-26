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
    description: "โพสต์แผงควบคุมห้องเสียงอัตโนมัติ (เฉพาะแอดมิน)",
    name: "voice-panel",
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
    description: "เช็กค่าฝุ่น PM2.5 และพยากรณ์อากาศล่าสุดที่มหาวิทยาลัยเชียงใหม่",
    name: "pm25",
    options: [],
    type: 1
  },
  {
    description: "เช็กเส้นทางและจุดจอดรถม่วง มช. (CMU Transit)",
    name: "bus",
    options: [
      {
        choices: [
          { name: "🗺️ ภาพรวมทุกสาย", value: "all" },
          { name: "🚌 สาย 1 — รอบ มช. (สวนสัก)", value: "1" },
          { name: "🚌 สาย 2 — เกษตร / แม่เหียะ", value: "2" },
          { name: "🚌 สาย 3 — สวนดอก (สายสุขภาพ)", value: "3" },
          { name: "🚌 สาย 4 — หอใน / นิติ / รัฐศาสตร์ / บริหาร", value: "4" },
          { name: "🚌 สาย 5 — CAMT / ศึกษาฯ / แมสคอม", value: "5" }
        ],
        description: "เลือกสายรถม่วงที่ต้องการดู",
        name: "route",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "สุ่มร้านอาหารรอบ มช. (หลังมอ / หน้ามอ / กาดฝายหิน / ในมอ / นิมมาน)",
    name: "eat",
    options: [
      {
        choices: [
          { name: "🎲 สุ่มทุกโซน", value: "all" },
          { name: "🍜 หลังมอ (ซอยวัดอุโมงค์ – สุเทพ)", value: "langmor" },
          { name: "🛍️ หน้ามอ / กาดมาลิน", value: "namor" },
          { name: "🍚 กาดฝายหิน", value: "faihin" },
          { name: "🌊 ในมอ / อ่างแก้ว / โรงอาหาร", value: "inmor" },
          { name: "✨ นิมมาน / ศิริมังคลาจารย์", value: "nimman" }
        ],
        description: "เลือกโซนร้านอาหาร",
        name: "zone",
        required: false,
        type: 3
      },
      {
        choices: [
          { name: "ทุกงบประมาณ", value: "all" },
          { name: "ประหยัด (<60฿)", value: "low" },
          { name: "กลาง ๆ (60–150฿)", value: "mid" },
          { name: "จัดเต็ม (>150฿)", value: "high" }
        ],
        description: "เลือกช่วงราคา",
        name: "budget",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "คำนวณเกรดเฉลี่ย GPA / GPAX ระบบเกรด มช. (เห็นคนเดียวเป็นส่วนตัว)",
    name: "gpa",
    options: [
      {
        description: "รายวิชาในรูปแบบ หน่วยกิต:เกรด คั่นด้วยคอมมา เช่น 3:A, 3:B+, 2:A, 3:B",
        name: "courses",
        required: true,
        type: 3
      },
      {
        description: "GPAX สะสมเดิมก่อนเทอมนี้ (เช่น 3.42)",
        name: "prev_gpax",
        required: false,
        type: 10
      },
      {
        description: "หน่วยกิตสะสมเดิมก่อนเทอมนี้ (เช่น 60)",
        name: "prev_credits",
        required: false,
        type: 10
      },
      {
        description: "GPAX เป้าหมายที่อยากได้ (เช่น 3.50 หรือ 3.25)",
        name: "target_gpax",
        required: false,
        type: 10
      }
    ],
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
  },
  {
    description: "มินิเกมทายคำศัพท์ภาษาถิ่น 3 ภาค PaoVocab × Hello CMU (คำเมือง / อีสาน / ใต้)",
    name: "vocab",
    options: [
      {
        choices: [
          { name: "🎲 สุ่มทุกภาค (3 ภาษาถิ่น)", value: "all" },
          { name: "🐘 คำเมือง (ภาคเหนือ)", value: "lanna" },
          { name: "🌾 ภาษาอีสาน", value: "isan" },
          { name: "🌴 ภาษาใต้", value: "south" }
        ],
        description: "เลือกภาษาถิ่นที่อยากเล่น",
        name: "category",
        required: false,
        type: 3
      },
      {
        choices: [
          { name: "🎮 เล่นเกมทายคำศัพท์", value: "play" },
          { name: "🏆 ดูอันดับ Top 10", value: "rank" }
        ],
        description: "โหมดการเล่นหรือดูอันดับ",
        name: "mode",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "คำนวณหารบิลค่ากิน/ค่าหอ/ค่าทริปกับเพื่อน (PaoJod Split)",
    name: "split",
    options: [
      {
        description: "ยอดรวมก่อนบวก Service/VAT (บาท)",
        name: "total",
        required: true,
        type: 10
      },
      {
        description: "จำนวนคนที่หารด้วยกัน",
        name: "people",
        required: true,
        type: 4
      },
      {
        description: "ชื่อมื้อหรือรายการ (เช่น หมูกระทะหลังมอ)",
        name: "title",
        required: false,
        type: 3
      },
      {
        description: "Service Charge (%) เช่น 10",
        name: "service_pct",
        required: false,
        type: 10
      },
      {
        description: "บวก VAT 7% เพิ่มไหม",
        name: "vat",
        required: false,
        type: 5
      },
      {
        description: "เบอร์พร้อมเพย์สำหรับใส่ข้อความให้เพื่อนโอน",
        name: "promptpay",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "ศูนย์รวมสิทธิพิเศษและแอปพาร์ทเนอร์ SALAPAO STUDIO × Hello CMU",
    name: "salapao",
    options: [
      {
        choices: [
          { name: "🥟 ภาพรวมทั้งหมด + PaoID", value: "all" },
          { name: "📚 PaoLearn (ชีทสรุป/ขายชีท)", value: "paolearn" },
          { name: "🧠 PaoVocab (ภาษาถิ่น 3 ภาค)", value: "paovocab" },
          { name: "💰 PaoJod (รายรับรายจ่าย/หารบิล)", value: "paojod" },
          { name: "📅 PaoLekha (เลขา AI/ปฏิทิน)", value: "paolekha" },
          { name: "🏢 PaoTown (ระบบจัดการหอพัก)", value: "paotown" }
        ],
        description: "เลือกดูแอปในเครือ SALAPAO STUDIO",
        name: "app",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "ค้นหาหรือลงประกาศขาย/ตามหา/แจกฟรีชีทสรุป มช. (PaoLearn × Hello CMU)",
    name: "sheet",
    options: [
      {
        description: "รหัสวิชา หรือคำค้นชื่อชีท (เช่น 001101 หรือ แคลคูลัส)",
        name: "query",
        required: false,
        type: 3
      },
      {
        choices: [
          { name: "ภาษาต่างประเทศ (Languages)", value: "languages" },
          { name: "คณิตศาสตร์ (Math)", value: "mathematics" },
          { name: "วิทยาศาสตร์ (Science)", value: "science" },
          { name: "วิทยาศาสตร์สุขภาพ (Health)", value: "health-science" },
          { name: "วิศวกรรมศาสตร์ (Engineering)", value: "engineering" },
          { name: "คอมพิวเตอร์ / ไอที (Computer)", value: "computer" },
          { name: "บริหาร / การเงิน (Business)", value: "business-finance" },
          { name: "นิติศาสตร์ / สังคมฯ", value: "law-social" },
          { name: "มนุษยศาสตร์ / ศิลปะ", value: "humanities-arts" },
          { name: "เตรียมสอบทั่วไป / GE", value: "general-exam-prep" }
        ],
        description: "หมวดวิชาตรงกับ PaoLearn",
        name: "subject",
        required: false,
        type: 3
      },
      {
        choices: [
          { name: "🔎 ค้นหาชีท", value: "search" },
          { name: "📝 ลงประกาศขาย / ตามหาชีท", value: "post" }
        ],
        description: "ค้นหาหรือโพสต์ลงฟอรั่ม",
        name: "mode",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "ค้นหาหรือโพสต์หาหอพัก/หารูมเมท/ปล่อยสัญญาหอรอบ มช. (Hello CMU)",
    name: "dorm",
    options: [
      {
        choices: [
          { name: "ทุกโซนรอบ มช.", value: "all" },
          { name: "หลังมอ (สุเทพ / วัดอุโมงค์)", value: "langmor" },
          { name: "หน้ามอ / เจ็ดยอด", value: "namor" },
          { name: "สวนดอก / หายยา", value: "suandok" },
          { name: "แม่เหียะ", value: "maehia" },
          { name: "นิมมาน / ศิริมังฯ", value: "nimman" }
        ],
        description: "โซนที่ต้องการ",
        name: "zone",
        required: false,
        type: 3
      },
      {
        description: "งบสูงสุดต่อเดือน (บาท)",
        name: "max_budget",
        required: false,
        type: 4
      },
      {
        choices: [
          { name: "🔎 ค้นหาโพสต์หอ/เมท", value: "search" },
          { name: "📝 โพสต์หาหอ / หารูมเมท", value: "post" }
        ],
        description: "ค้นหาหรือโพสต์ลงฟอรั่ม",
        name: "mode",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "ค้นหาและเขียนรีวิววิชา GE / วิชาเลือกเสรี มช. (ไม่ระบุตัวตน เฉพาะ Dek CMU)",
    name: "review",
    options: [
      {
        description: "รหัสวิชา 6 หลัก หรือคำค้นชื่อวิชา (เช่น 001101)",
        name: "course",
        required: false,
        type: 3
      },
      {
        choices: [
          { name: "🔎 ค้นหารีวิววิชา", value: "search" },
          { name: "✍️ เขียนรีวิว (เฉพาะ Dek CMU)", value: "write" }
        ],
        description: "ดูรีวิวหรือเขียนรีวิวใหม่",
        name: "mode",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "จับเวลาอ่านหนังสือ Pomodoro (25/5, 50/10) หรือดูอันดับนักอ่าน Top 10",
    name: "study",
    options: [
      {
        choices: [
          { name: "🍅 เริ่มจับเวลาอ่านหนังสือ", value: "start" },
          { name: "🏆 ดูอันดับชั่วโมงอ่านหนังสือ Top 10", value: "rank" }
        ],
        description: "เริ่มจับเวลาหรือดูอันดับ Top 10",
        name: "mode",
        required: false,
        type: 3
      },
      {
        choices: [
          { name: "🍅 25 / 5 นาที (มาตรฐาน)", value: "25_5" },
          { name: "🔥 50 / 10 นาที (โฟกัสยาว)", value: "50_10" },
          { name: "📘 45 / 15 นาที (สมดุล)", value: "45_15" },
          { name: "⚡ 15 / 5 นาที (สปรินต์สั้น)", value: "15_5" }
        ],
        description: "เลือกช่วงเวลาโฟกัส / พักผ่อน",
        name: "preset",
        required: false,
        type: 3
      },
      {
        description: "หัวข้อหรือวิชาที่กำลังอ่าน (ไม่บังคับ)",
        name: "topic",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "โพสต์หาเพื่อนติว / หาตี้เล่นเกม / แชร์รถแดง แบบตั้งเวลาหมดอายุอัตโนมัติ",
    name: "lfg",
    options: [
      {
        choices: [
          { name: "📚 หาเพื่อนติว / อ่านหนังสือ", value: "study" },
          { name: "🎮 หาตี้เล่นเกม", value: "game" },
          { name: "🚐 แชร์รถแดง / เดินทาง", value: "ride" },
          { name: "✨ ทำกิจกรรม / กินข้าว", value: "activity" }
        ],
        description: "หมวดหมู่ที่ต้องการหาเพื่อน",
        name: "type",
        required: true,
        type: 3
      },
      {
        description: "หัวข้อ เช่น ติวแคล1 ห้องสมุด / ลง Valorant แรงค์",
        name: "title",
        required: true,
        type: 3
      },
      {
        description: "จำนวนคนรวมผู้สร้างโพสต์ (2–20 คน, ค่าเริ่มต้น 4)",
        name: "slots",
        required: false,
        type: 4
      },
      {
        choices: [
          { name: "1 ชั่วโมง", value: "1" },
          { name: "2 ชั่วโมง", value: "2" },
          { name: "4 ชั่วโมง (ค่าเริ่มต้น)", value: "4" },
          { name: "12 ชั่วโมง", value: "12" },
          { name: "24 ชั่วโมง", value: "24" }
        ],
        description: "ระยะเวลาเปิดรับสมัครก่อนปิดอัตโนมัติ",
        name: "duration",
        required: false,
        type: 3
      },
      {
        description: "รายละเอียดเพิ่มเติม เช่น สถานที่/เวลา/แรงค์",
        name: "note",
        required: false,
        type: 3
      }
    ],
    type: 1
  },
  {
    description: "ส่งฟีดแบค เสนอฟีเจอร์ แจ้งบัค หรือติชมเซิร์ฟเวอร์และบอท (เลือกไม่ระบุตัวตนได้)",
    name: "feedback",
    options: [
      {
        choices: [
          { name: "💡 เสนอฟีเจอร์ใหม่", value: "feature" },
          { name: "🐛 แจ้งบัค / ปัญหาระบบ", value: "bug" },
          { name: "📝 แจ้งข้อมูลผิด / ล้าสมัย", value: "data" },
          { name: "💜 ติชม / ให้กำลังใจ", value: "praise" },
          { name: "💬 อื่น ๆ", value: "other" }
        ],
        description: "หมวดหมู่ฟีดแบค (ไม่บังคับ)",
        name: "category",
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
