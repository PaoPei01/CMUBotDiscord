import { describe, expect, it } from "vitest";

import { formatAnswerEmbed, formatNotFoundEmbed } from "../src/discord/formatAnswerEmbed.js";
import type { KnowledgeSearchResult } from "../src/services/knowledgeSearch.js";

function searchResult(overrides: Partial<KnowledgeSearchResult> = {}): KnowledgeSearchResult {
  return {
    answerFull: "Detailed verified answer",
    answerShort: "Short verified answer",
    audience: null,
    category: "รูปถ่าย",
    confidence: 80,
    facultyGroup: null,
    faqId: "faq-1",
    lastVerifiedAt: "2026-06-02T00:00:00Z",
    matchedReason: "test match",
    method: "keyword",
    priority: "medium",
    question: "รูปทำบัตรนักศึกษาต้องเป็นแบบไหน",
    sourceName: "ประกาศมหาวิทยาลัย.pdf",
    sourcePage: null,
    sourceQuote: null,
    sourceUrl: null,
    validFrom: null,
    validUntil: null,
    ...overrides
  };
}

describe("formatAnswerEmbed", () => {
  it("formats a concise user-facing answer without internal confidence metadata", () => {
    const embed = formatAnswerEmbed({
      answer: "ต้องเป็นรูปถ่ายสีหน้าตรงเต็มหน้า",
      result: searchResult(),
      sourceNames: ["ประกาศมหาวิทยาลัย.pdf"]
    });

    expect(embed.title).toBe("คำตอบ");
    expect(embed.color).toBe(0x1f8b4c);
    expect(embed.description).toContain("ต้องเป็นรูปถ่ายสีหน้าตรงเต็มหน้า ครับ");
    expect(embed.footer?.text).toContain("กดปุ่ม 👍/👎 ด้านล่าง");
    expect(embed.fields.find((f) => f.name === "แหล่งข้อมูล")?.inline).toBe(true);
    expect(JSON.stringify(embed)).toContain("ประกาศมหาวิทยาลัย.pdf");
    expect(JSON.stringify(embed)).not.toContain("ความมั่นใจ");
    expect(JSON.stringify(embed)).not.toContain("สถานะข้อมูล");
    expect(JSON.stringify(embed)).not.toContain("medium");
  });

  it("shows a low-confidence note and amber color for closest matches", () => {
    const embed = formatAnswerEmbed({
      answer: "น่าจะใช้รูปถ่ายหน้าตรง",
      result: searchResult({ confidence: 65, method: "fuzzy" }),
      sourceNames: ["ประกาศมหาวิทยาลัย.pdf"]
    });

    expect(embed.color).toBe(0xf59e0b);
    expect(embed.description).toContain(
      "พบข้อมูลที่ใกล้เคียงที่สุด อาจต้องตรวจสอบเพิ่มเติม"
    );
  });

  it("does not append Thai polite particle to pure English answers", () => {
    const embed = formatAnswerEmbed({
      answer: "Manage course registration at https://www.reg.cmu.ac.th.",
      result: searchResult({ confidence: 90, method: "alias" }),
      sourceNames: ["Chiang Mai University"]
    });

    expect(embed.description).toBe("Manage course registration at https://www.reg.cmu.ac.th.");
    expect(embed.description).not.toContain("ครับ");
  });

  it("does not duplicate Thai polite particle after trailing citation and omits empty verified date", () => {
    const embed = formatAnswerEmbed({
      answer: "ชำระค่าเทอมได้ผ่านระบบ REG ในแต่ละภาคเรียนครับ (อ้างอิงข้อมูลจาก: สำนักทะเบียน มช.)",
      result: searchResult({ confidence: 90, lastVerifiedAt: null, method: "alias" }),
      sourceNames: ["REG CMU"]
    });

    expect(embed.description).toBe(
      "ชำระค่าเทอมได้ผ่านระบบ REG ในแต่ละภาคเรียนครับ (อ้างอิงข้อมูลจาก: สำนักทะเบียน มช.)"
    );
    expect(embed.fields.some((f) => f.name === "ตรวจสอบล่าสุด")).toBe(false);
  });

  it("builds a helpful not-found embed with official CMU links", () => {
    const embed = formatNotFoundEmbed("คำถามที่ยังไม่มีในระบบ");
    expect(embed.color).toBe(0x64748b);
    expect(embed.fields.length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(embed)).toContain("reg.cmu.ac.th");
    expect(JSON.stringify(embed)).toContain("account.cmu.ac.th");
  });
});
