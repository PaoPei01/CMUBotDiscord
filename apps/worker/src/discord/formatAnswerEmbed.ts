import type { KnowledgeSearchResult } from "../services/knowledgeSearch.js";
import type { DiscordEmbed, DiscordEmbedField } from "./types.js";

const EXPIRED_WARNING =
  "ข้อมูลนี้อาจพ้นช่วงเวลาที่กำหนดแล้ว กรุณาตรวจสอบประกาศล่าสุดจากแหล่งข้อมูลโดยตรง";
const FEEDBACK_FOOTER_TEXT =
  "หากข้อมูลนี้ไม่ตรงกับประกาศล่าสุด กดปุ่ม 👍/👎 ด้านล่างเพื่อให้ทีมตรวจสอบต่อได้ครับ";
const COLOR_HIGH_CONFIDENCE = 0x1f8b4c;
const COLOR_CAUTION = 0xf59e0b;

function truncate(value: string, maxLength = 1024): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}…`;
}

function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function isExpired(validUntil: string | null): boolean {
  return validUntil ? new Date(validUntil).getTime() < Date.now() : false;
}

function isMediumConfidence(confidence: number): boolean {
  return confidence >= 60 && confidence < 75;
}

function formatAnswerText(answer: string, result: KnowledgeSearchResult): string {
  const trimmedAnswer = answer.trim();

  if (!trimmedAnswer) {
    return "";
  }

  const politeAnswer = /(?:ครับ|ค่ะ|คะ|นะครับ|นะคะ)$/u.test(trimmedAnswer)
    ? trimmedAnswer
    : `${trimmedAnswer} ครับ`;

  const confidenceNote = isMediumConfidence(result.confidence)
    ? "⚠️ พบข้อมูลที่ใกล้เคียงที่สุด อาจต้องตรวจสอบเพิ่มเติม\n\n"
    : "";

  return `${confidenceNote}${politeAnswer}`;
}

export function formatAnswerEmbed({
  answer,
  result,
  sourceNames
}: {
  answer: string;
  result: KnowledgeSearchResult;
  sourceNames?: string[];
}): DiscordEmbed {
  const sourceName = sourceNames?.[0] ?? result.sourceName ?? "ไม่ระบุแหล่งข้อมูล";
  const sourceValue = result.sourceUrl
    ? `[${sourceName}](${result.sourceUrl})`
    : sourceName;
  const fields: DiscordEmbedField[] = [];

  if (result.category || result.audience || result.facultyGroup) {
    const scope = [
      result.category ? `หมวดหมู่: ${result.category}` : null,
      result.audience ? `สำหรับ: ${result.audience}` : null,
      result.facultyGroup ? `คณะ/กลุ่ม: ${result.facultyGroup}` : null
    ].filter(Boolean);

    fields.push({
      name: "ข้อมูลที่เกี่ยวข้อง",
      value: truncate(scope.join(" • "))
    });
  }

  fields.push({
    inline: true,
    name: "แหล่งข้อมูล",
    value: truncate(sourceValue)
  });

  if (result.sourcePage) {
    fields.push({
      inline: true,
      name: "หน้า/หัวข้ออ้างอิง",
      value: truncate(result.sourcePage)
    });
  }

  fields.push({
    inline: true,
    name: "ตรวจสอบล่าสุด",
    value: formatDate(result.lastVerifiedAt)
  });

  const expired = isExpired(result.validUntil);
  if (expired) {
    fields.push({
      name: "⚠️ คำเตือน",
      value: EXPIRED_WARNING
    });
  }

  const color =
    expired || isMediumConfidence(result.confidence)
      ? COLOR_CAUTION
      : COLOR_HIGH_CONFIDENCE;

  return {
    color,
    description: truncate(formatAnswerText(answer, result), 4096),
    fields,
    footer: {
      text: FEEDBACK_FOOTER_TEXT
    },
    title: "คำตอบ"
  };
}
