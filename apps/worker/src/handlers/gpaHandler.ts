import { jsonResponse } from "../discord/respond.js";
import type { DiscordEmbed, DiscordInteraction } from "../discord/types.js";

export const CMU_GRADE_POINTS: Record<string, number> = {
  A: 4.0,
  B: 3.0,
  "B+": 3.5,
  C: 2.0,
  "C+": 2.5,
  D: 1.0,
  "D+": 1.5,
  F: 0.0
};

export type ParsedCourse = {
  credits: number;
  grade: string;
  points: number;
};

export type GpaCalculationResult = {
  courses: ParsedCourse[];
  cumulativeCredits: number;
  cumulativeGpax: number;
  invalidTokens: string[];
  requiredNextGpa: number | null;
  termCredits: number;
  termGpa: number;
};

export function parseCoursesInput(raw: string): {
  courses: ParsedCourse[];
  invalidTokens: string[];
} {
  const tokens = raw
    .split(/[,;\n]+/u)
    .map((item) => item.trim())
    .filter(Boolean);

  const courses: ParsedCourse[] = [];
  const invalidTokens: string[] = [];

  for (const token of tokens) {
    const match = token.match(/^(\d+(?:\.\d+)?)\s*[:=\-x×/\s]?\s*([A-DFa-df]\+?)$/u);
    if (!match) {
      invalidTokens.push(token);
      continue;
    }
    const credits = Number(match[1]);
    const grade = match[2]!.toUpperCase();
    const points = CMU_GRADE_POINTS[grade];
    if (!Number.isFinite(credits) || credits <= 0 || credits > 24 || points === undefined) {
      invalidTokens.push(token);
      continue;
    }
    courses.push({ credits, grade, points });
  }

  return { courses, invalidTokens };
}

export function calculateCmuGpa(input: {
  coursesRaw: string;
  nextCredits?: number | null;
  prevCredits?: number | null;
  prevGpax?: number | null;
  targetGpax?: number | null;
}): GpaCalculationResult {
  const { courses, invalidTokens } = parseCoursesInput(input.coursesRaw);
  const termCredits = courses.reduce((sum, item) => sum + item.credits, 0);
  const termQualityPoints = courses.reduce((sum, item) => sum + item.credits * item.points, 0);
  const termGpa = termCredits > 0 ? termQualityPoints / termCredits : 0;

  const prevCredits =
    typeof input.prevCredits === "number" && input.prevCredits > 0 ? input.prevCredits : 0;
  const prevGpax =
    typeof input.prevGpax === "number" && input.prevGpax >= 0 && input.prevGpax <= 4
      ? input.prevGpax
      : 0;

  const cumulativeCredits = prevCredits + termCredits;
  const cumulativePoints = prevCredits * prevGpax + termQualityPoints;
  const cumulativeGpax = cumulativeCredits > 0 ? cumulativePoints / cumulativeCredits : termGpa;

  let requiredNextGpa: number | null = null;
  if (
    typeof input.targetGpax === "number" &&
    input.targetGpax > 0 &&
    input.targetGpax <= 4 &&
    cumulativeCredits > 0
  ) {
    const planningCredits =
      typeof input.nextCredits === "number" && input.nextCredits > 0 ? input.nextCredits : 18;
    const totalPointsNeeded = input.targetGpax * (cumulativeCredits + planningCredits);
    requiredNextGpa = (totalPointsNeeded - cumulativePoints) / planningCredits;
  }

  return {
    courses,
    cumulativeCredits,
    cumulativeGpax,
    invalidTokens,
    requiredNextGpa,
    termCredits,
    termGpa
  };
}

function getHonorsBadge(gpax: number): string {
  if (gpax >= 3.5) {
    return "🏆 เกณฑ์เกียรตินิยมอันดับ 1 (≥ 3.50)";
  }
  if (gpax >= 3.25) {
    return "🥈 เกณฑ์เกียรตินิยมอันดับ 2 (≥ 3.25)";
  }
  if (gpax >= 2.0) {
    return "✅ สถานะปกติ (≥ 2.00)";
  }
  return "⚠️ ต่ำกว่าเกณฑ์ปกติ (< 2.00 — ระวังโปรฯ)";
}

function numberOption(interaction: DiscordInteraction, name: string): number | null {
  const opt = interaction.data?.options?.find((candidate) => candidate.name === name);
  if (typeof opt?.value === "number" && Number.isFinite(opt.value)) {
    return opt.value;
  }
  if (typeof opt?.value === "string") {
    const parsed = Number(opt.value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function handleGpaCommand(interaction: DiscordInteraction): Response {
  const coursesOpt = interaction.data?.options?.find((opt) => opt.name === "courses");
  const coursesRaw = typeof coursesOpt?.value === "string" ? coursesOpt.value.trim() : "";
  const prevGpax = numberOption(interaction, "prev_gpax");
  const prevCredits = numberOption(interaction, "prev_credits");
  const targetGpax = numberOption(interaction, "target_gpax");

  const result = calculateCmuGpa({
    coursesRaw,
    prevCredits,
    prevGpax,
    targetGpax
  });

  if (result.courses.length === 0) {
    return jsonResponse({
      data: {
        content:
          "❌ รูปแบบรายวิชาไม่ถูกต้องครับ ตัวอย่างการพิมพ์:\n`/gpa courses: 3:A, 3:B+, 2:A, 3:B`\n(รองรับเกรดระบบ มช.: `A, B+, B, C+, C, D+, D, F`)",
        flags: 64
      },
      type: 4
    });
  }

  const hasPrev = prevCredits !== null && prevCredits > 0 && prevGpax !== null;
  const fields: NonNullable<DiscordEmbed["fields"]> = [
    {
      inline: true,
      name: "📘 GPA เทอมนี้",
      value: `**${result.termGpa.toFixed(2)}** (${result.termCredits} หน่วยกิต)`
    }
  ];

  if (hasPrev) {
    fields.push({
      inline: true,
      name: "🎓 GPAX สะสมใหม่",
      value: `**${result.cumulativeGpax.toFixed(2)}** (${result.cumulativeCredits} หน่วยกิต)`
    });
  }

  fields.push({
    name: "🏅 สถานะเกรดเฉลี่ย",
    value: getHonorsBadge(hasPrev ? result.cumulativeGpax : result.termGpa)
  });

  if (targetGpax !== null && result.requiredNextGpa !== null) {
    const req = result.requiredNextGpa;
    const targetText =
      req <= 0
        ? `🎉 ยินดีด้วย! เกรดปัจจุบันถึงเป้า **${targetGpax.toFixed(2)}** แล้วครับ`
        : req > 4.0
          ? `⚠️ หากลงเทอมหน้า 18 หน่วยกิต จะต้องทำเฉลี่ย **${req.toFixed(2)}** (เกิน 4.00 — ต้องเก็บสะสมมากกว่า 1 เทอมครับ)`
          : `🎯 หากเทอมหน้าลง **18 หน่วยกิต** ต้องทำเกรดเฉลี่ยอย่างน้อย **${req.toFixed(2)}** เพื่อดัน GPAX ถึง **${targetGpax.toFixed(2)}**`;
    fields.push({
      name: `🎯 เป้าหมาย GPAX ${targetGpax.toFixed(2)}`,
      value: targetText
    });
  }

  const breakdown = result.courses
    .map((item, idx) => `วิชา ${idx + 1}: **${item.grade}** (${item.credits} นก. × ${item.points.toFixed(1)})`)
    .join(" • ");
  fields.push({
    name: `📋 รายละเอียด (${result.courses.length} วิชา)`,
    value: breakdown.slice(0, 1024)
  });

  if (result.invalidTokens.length > 0) {
    fields.push({
      name: "⚠️ รายการที่ข้ามไป (รูปแบบไม่ถูกต้อง)",
      value: result.invalidTokens.join(", ").slice(0, 512)
    });
  }

  const embed: DiscordEmbed = {
    color: 0x7c3aed,
    description: "คำนวณด้วยระบบเกรดมาตรฐานมหาวิทยาลัยเชียงใหม่ (แสดงผลแบบส่วนตัวเห็นเฉพาะคุณเท่านั้น 🔒)",
    fields,
    title: "🧮 คำนวณเกรดเฉลี่ย มช. (CMU GPA / GPAX)"
  };

  return jsonResponse({
    data: {
      embeds: [embed],
      flags: 64
    },
    type: 4
  });
}
