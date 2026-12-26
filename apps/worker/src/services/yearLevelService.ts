import type { WorkerEnv } from "../env.js";
import { addGuildMemberRole, removeGuildMemberRole, sendChannelMessage } from "./discordRest.js";
import { createSupabaseClient } from "./supabaseClient.js";
import {
  type GuildVerificationSettings,
  updateVerificationYearLevel,
  type VerificationRecord
} from "./verificationService.js";

export type YearLevelCode = "y1" | "y2" | "y3" | "y4" | "y5" | "y6" | "grad" | "alumni";

export type YearLevelOption = {
  code: YearLevelCode;
  color: number;
  description: string;
  label: string;
  roleName: string;
};

export const YEAR_LEVEL_OPTIONS: readonly YearLevelOption[] = [
  {
    code: "y1",
    color: 0x34d399,
    description: "นักศึกษาชั้นปีที่ 1 (Freshy)",
    label: "🌱 ปี 1",
    roleName: "🌱 ปี 1"
  },
  {
    code: "y2",
    color: 0x10b981,
    description: "นักศึกษาชั้นปีที่ 2",
    label: "🌿 ปี 2",
    roleName: "🌿 ปี 2"
  },
  {
    code: "y3",
    color: 0x059669,
    description: "นักศึกษาชั้นปีที่ 3",
    label: "🌳 ปี 3",
    roleName: "🌳 ปี 3"
  },
  {
    code: "y4",
    color: 0x6366f1,
    description: "นักศึกษาชั้นปีที่ 4",
    label: "🎓 ปี 4",
    roleName: "🎓 ปี 4"
  },
  {
    code: "y5",
    color: 0x8b5cf6,
    description: "นักศึกษาชั้นปีที่ 5 (หลักสูตร 5–6 ปี / เรียนต่อ)",
    label: "🩺 ปี 5",
    roleName: "🩺 ปี 5"
  },
  {
    code: "y6",
    color: 0xa855f7,
    description: "นักศึกษาชั้นปีที่ 6 (หลักสูตร 6 ปี)",
    label: "🏅 ปี 6",
    roleName: "🏅 ปี 6"
  },
  {
    code: "grad",
    color: 0x3b82f6,
    description: "ปริญญาโท / ปริญญาเอก",
    label: "📘 บัณฑิตศึกษา",
    roleName: "📘 บัณฑิตศึกษา"
  },
  {
    code: "alumni",
    color: 0x94a3b8,
    description: "จบการศึกษาแล้ว",
    label: "🏛️ ศิษย์เก่า มช.",
    roleName: "🏛️ ศิษย์เก่า มช."
  }
];

const SIX_YEAR_FACULTIES = new Set(["MED", "DENT", "RX", "VET"]);
const FIVE_YEAR_FACULTIES = new Set(["ARCH"]);

export function isValidYearLevel(value: string): value is YearLevelCode {
  return YEAR_LEVEL_OPTIONS.some((option) => option.code === value);
}

export function getYearLevelLabel(code: string | null | undefined): string {
  if (!code) {
    return "-";
  }
  const found = YEAR_LEVEL_OPTIONS.find((option) => option.code === code);
  return found ? found.label : code;
}

export function getMaxBachelorYear(facultyCode: string | null | undefined): number {
  const normalized = facultyCode?.trim().toUpperCase() ?? "";
  if (SIX_YEAR_FACULTIES.has(normalized)) {
    return 6;
  }
  if (FIVE_YEAR_FACULTIES.has(normalized)) {
    return 5;
  }
  return 4;
}

export function getNextYearLevel(
  current: string | null | undefined,
  facultyCode?: string | null
): YearLevelCode | null {
  if (!current || !/^y[1-6]$/u.test(current)) {
    return null;
  }
  const currentNum = Number.parseInt(current.slice(1), 10);
  const maxYear = getMaxBachelorYear(facultyCode);
  if (currentNum < maxYear) {
    return `y${currentNum + 1}` as YearLevelCode;
  }
  return "alumni";
}

export function getBangkokYearMonth(now: Date = new Date()): { beYear: number; month: number } {
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return {
    beYear: bkk.getUTCFullYear() + 543,
    month: bkk.getUTCMonth() + 1
  };
}

export function getCurrentAcademicYearBE(now: Date = new Date(), promoteMonth = 6): number {
  const { beYear, month } = getBangkokYearMonth(now);
  return month >= promoteMonth ? beYear : beYear - 1;
}

export const CMU_FACULTY_ID_MAP: Readonly<Record<string, string>> = {
  "01": "HU",
  "02": "EDU",
  "03": "FA",
  "04": "SOC",
  "05": "SCI",
  "06": "ENG",
  "07": "MED",
  "08": "AGRO",
  "09": "DENT",
  "10": "RX",
  "11": "AMS",
  "12": "NU",
  "13": "AGRO-IND",
  "14": "VET",
  "15": "CMUBS",
  "16": "ECON",
  "17": "ARCH",
  "18": "MASSCOMM",
  "19": "POL",
  "20": "LW",
  "21": "CAMT",
  "22": "PH",
  "23": "CMU-SM",
  "24": "ICDI",
  "25": "SPP",
  "26": "BMEI",
  "27": "RIHES",
  "28": "MIDS"
};

export type ParsedCmuPrefixResult =
  | { empty: true; ok: true }
  | {
      empty: false;
      entryYearBE: number;
      facultyCode: string | null;
      ok: true;
      yearLevel: YearLevelCode;
    }
  | { ok: false; reason: string };

export function parseCmuStudentPrefix(
  rawInput: string,
  now: Date = new Date(),
  promoteMonth = 6
): ParsedCmuPrefixResult {
  const cleaned = rawInput.replace(/[\s-]+/gu, "");
  if (!cleaned) {
    return { empty: true, ok: true };
  }

  if (!/^\d{5}$/u.test(cleaned) && !/^\d{9}$/u.test(cleaned)) {
    return {
      ok: false,
      reason:
        "รูปแบบรหัสไม่ถูกต้อง กรุณากรอกรหัส 5 หลักแรก หรือ 9 หลัก (เช่น 67061 หรือเว้นว่างไว้เพื่อเลือกคณะและชั้นปีเองครับ)"
    };
  }

  // Only read the first 5 digits in memory (PDPA Data Minimization: discard the last 4 digits immediately).
  const prefix5 = cleaned.slice(0, 5);
  const entryYearBE = 2500 + Number.parseInt(prefix5.slice(0, 2), 10);
  const currentAcademicYear = getCurrentAcademicYearBE(now, promoteMonth);
  if (entryYearBE < 2507 || entryYearBE > currentAcademicYear + 1) {
    return {
      ok: false,
      reason: `ปีที่เข้าศึกษา (${entryYearBE}) ไม่อยู่ในช่วงที่ถูกต้องของ มช. กรุณาตรวจสอบ 2 หลักแรกหรือเว้นว่างไว้เพื่อเลือกเองครับ`
    };
  }

  const facultyCode = CMU_FACULTY_ID_MAP[prefix5.slice(2, 4)] ?? null;
  const levelDigit = prefix5.slice(4, 5);
  let yearLevel: YearLevelCode;

  if (levelDigit === "2" || levelDigit === "3" || levelDigit === "4" || levelDigit === "5") {
    yearLevel = "grad";
  } else {
    const diff = currentAcademicYear - entryYearBE + 1;
    const maxYear = getMaxBachelorYear(facultyCode);
    if (diff <= 1) {
      yearLevel = "y1";
    } else if (diff <= maxYear) {
      yearLevel = `y${diff}` as YearLevelCode;
    } else {
      yearLevel = "alumni";
    }
  }

  return {
    empty: false,
    entryYearBE,
    facultyCode,
    ok: true,
    yearLevel
  };
}

export function extractCmuPrefixFromEmail(
  email: string,
  now: Date = new Date(),
  promoteMonth = 6
): Extract<ParsedCmuPrefixResult, { ok: true }> {
  const parts = email.trim().toLowerCase().split("@");
  if (parts.length !== 2) {
    return { empty: true, ok: true };
  }
  const [localPart = "", domain = ""] = parts;
  if (domain !== "cmu.ac.th" && !domain.endsWith(".cmu.ac.th")) {
    return { empty: true, ok: true };
  }
  if (!/^\d{9}$/u.test(localPart)) {
    return { empty: true, ok: true };
  }

  const parsed = parseCmuStudentPrefix(localPart.slice(0, 5), now, promoteMonth);
  if (parsed.ok && !parsed.empty) {
    return parsed;
  }
  return { empty: true, ok: true };
}

export async function runAnnualYearPromotionCron(
  env: WorkerEnv,
  now: Date = new Date()
): Promise<{ promotedCount: number; skippedGuilds: number }> {
  const botToken = env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return { promotedCount: 0, skippedGuilds: 0 };
  }

  const supabase = createSupabaseClient(env);
  let guilds: GuildVerificationSettings[] = [];
  try {
    guilds = await supabase.request<GuildVerificationSettings[]>("guild_settings?select=*");
  } catch (error) {
    console.error("Annual year promotion: failed to load guild_settings", {
      error: error instanceof Error ? error.message : String(error)
    });
    return { promotedCount: 0, skippedGuilds: 0 };
  }

  const bkk = getBangkokYearMonth(now);
  let totalPromoted = 0;
  let skippedGuilds = 0;

  for (const guild of guilds) {
    if (guild.year_auto_promote_enabled !== true) {
      skippedGuilds += 1;
      continue;
    }

    const promoteMonth = guild.year_auto_promote_month ?? 6;
    const currentAcademicYear = getCurrentAcademicYearBE(now, promoteMonth);
    const lastPromoted = guild.last_year_promoted_academic_year ?? 0;

    if (bkk.month < promoteMonth || lastPromoted >= currentAcademicYear) {
      skippedGuilds += 1;
      continue;
    }

    let members: VerificationRecord[] = [];
    try {
      members = await supabase.request<VerificationRecord[]>(
        `verifications?guild_id=eq.${encodeURIComponent(guild.guild_id)}&status=eq.approved&user_type=eq.dek_cmu&year_level=not.is.null&or=(last_promoted_academic_year.is.null,last_promoted_academic_year.lt.${currentAcademicYear})&limit=12`
      );
    } catch (error) {
      console.error("Annual year promotion: failed to load verifications", {
        error: error instanceof Error ? error.message : String(error),
        guildId: guild.guild_id
      });
      skippedGuilds += 1;
      continue;
    }

    const yearRoleIds = guild.year_role_ids ?? {};
    let guildPromoted = 0;
    let roleErrors = 0;

    for (const member of members) {
      const nextYear = getNextYearLevel(member.year_level, member.faculty_code);
      if (!nextYear) {
        await supabase.request(
          `verifications?guild_id=eq.${encodeURIComponent(guild.guild_id)}&discord_user_id=eq.${encodeURIComponent(member.discord_user_id)}`,
          {
            body: JSON.stringify({
              last_promoted_academic_year: currentAcademicYear,
              updated_at: new Date().toISOString()
            }),
            headers: { Prefer: "return=minimal" },
            method: "PATCH"
          }
        );
        continue;
      }

      const oldRoleId = member.year_level ? yearRoleIds[member.year_level] : undefined;
      const newRoleId = yearRoleIds[nextYear];

      try {
        if (oldRoleId && oldRoleId !== newRoleId) {
          await removeGuildMemberRole({
            botToken,
            guildId: guild.guild_id,
            roleId: oldRoleId,
            userId: member.discord_user_id
          });
        }
        if (newRoleId) {
          await addGuildMemberRole({
            botToken,
            guildId: guild.guild_id,
            roleId: newRoleId,
            userId: member.discord_user_id
          });
        }
      } catch (error) {
        roleErrors += 1;
        console.error("Annual year promotion: Discord role swap failed", {
          error: error instanceof Error ? error.message : String(error),
          guildId: guild.guild_id,
          userId: member.discord_user_id
        });
      }

      await supabase.request(
        `verifications?guild_id=eq.${encodeURIComponent(guild.guild_id)}&discord_user_id=eq.${encodeURIComponent(member.discord_user_id)}`,
        {
          body: JSON.stringify({
            last_promoted_academic_year: currentAcademicYear,
            updated_at: new Date().toISOString(),
            year_level: nextYear
          }),
          headers: { Prefer: "return=minimal" },
          method: "PATCH"
        }
      );
      guildPromoted += 1;
    }

    // Only mark the whole guild done when no remaining batch is queued
    if (members.length < 12) {
      try {
        await supabase.request(`guild_settings?guild_id=eq.${encodeURIComponent(guild.guild_id)}`, {
          body: JSON.stringify({
            last_year_promoted_academic_year: currentAcademicYear,
            updated_at: new Date().toISOString()
          }),
          headers: { Prefer: "return=minimal" },
          method: "PATCH"
        });
      } catch (error) {
        console.error("Annual year promotion: failed to update last_year_promoted_academic_year", {
          error: error instanceof Error ? error.message : String(error),
          guildId: guild.guild_id
        });
      }
    }

    totalPromoted += guildPromoted;

    if (guild.verify_review_channel_id && guildPromoted > 0) {
      try {
        await sendChannelMessage({
          botToken,
          channelId: guild.verify_review_channel_id,
          payload: {
            embeds: [
              {
                color: 0x7c3aed,
                description: `ระบบเลื่อนชั้นปีอัตโนมัติสำหรับปีการศึกษา **${currentAcademicYear}** เรียบร้อยแล้ว\nนักศึกษาสามารถปรับชั้นปีเองได้ตลอดเวลาด้วยคำสั่ง \`/year\``,
                fields: [
                  { inline: true, name: "เลื่อนชั้นปีสำเร็จ", value: `${guildPromoted} คน` },
                  { inline: true, name: "สลับยศไม่สำเร็จ", value: `${roleErrors} คน` }
                ],
                title: "🎓 สรุปการเลื่อนชั้นปีอัตโนมัติประจำปี"
              }
            ]
          }
        });
      } catch (error) {
        console.error("Annual year promotion: failed to post summary message", {
          error: error instanceof Error ? error.message : String(error),
          guildId: guild.guild_id
        });
      }
    }
  }

  return { promotedCount: totalPromoted, skippedGuilds };
}
