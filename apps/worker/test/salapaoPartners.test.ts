import { describe, expect, it } from "vitest";

import { buildSalapaoPayload, normalizeSalapaoApp, SALAPAO_APPS } from "../src/handlers/salapaoHandler.js";
import { calculateSplitBill } from "../src/handlers/splitHandler.js";
import {
  buildVocabQuestionPayload,
  normalizeVocabCategory,
  pickVocabWord,
  VOCAB_BANK
} from "../src/handlers/vocabHandler.js";

describe("SALAPAO STUDIO × Hello CMU Phase 1", () => {
  it("contains 36 Thai dialect vocab words (12 lanna, 12 isan, 12 south) and builds quiz payload", () => {
    expect(VOCAB_BANK).toHaveLength(36);
    expect(VOCAB_BANK.filter((w) => w.category === "lanna")).toHaveLength(12);
    expect(VOCAB_BANK.filter((w) => w.category === "isan")).toHaveLength(12);
    expect(VOCAB_BANK.filter((w) => w.category === "south")).toHaveLength(12);

    expect(normalizeVocabCategory("lanna")).toBe("lanna");
    expect(normalizeVocabCategory("isan")).toBe("isan");
    expect(normalizeVocabCategory("south")).toBe("south");
    expect(normalizeVocabCategory("unknown")).toBe("all");

    const word = pickVocabWord("isan", () => 0);
    const payload = buildVocabQuestionPayload(word, "isan");
    expect(payload.components[0]?.components).toHaveLength(4);
    expect(payload.components[1]?.components[0]).toMatchObject({
      style: 5,
      type: 2
    });
  });

  it("calculates split bill accurately with service charge and VAT 7%", () => {
    const result = calculateSplitBill({
      includeVat: true,
      people: 4,
      servicePct: 10,
      total: 1000
    });
    // 1000 + 100 (10%) = 1100; + 77 (7%) = 1177; / 4 = 294.25 -> ceil 295
    expect(result.serviceCharge).toBeCloseTo(100, 2);
    expect(result.vatAmount).toBeCloseTo(77, 2);
    expect(result.grandTotal).toBeCloseTo(1177, 2);
    expect(result.perPerson).toBeCloseTo(294.25, 2);
    expect(result.perPersonRoundedUp).toBe(295);
  });

  it("renders Salapao overview and single-app payloads with UTM ref links", () => {
    expect(normalizeSalapaoApp("paolearn")).toBe("paolearn");
    expect(normalizeSalapaoApp("nope")).toBe("all");

    const overview = buildSalapaoPayload("all");
    expect(overview.components[0]?.components[0]?.type).toBe(3);
    expect(overview.embeds[0]?.fields).toHaveLength(Object.keys(SALAPAO_APPS).length);

    const learn = buildSalapaoPayload("paolearn");
    expect(learn.embeds[0]?.title).toContain("PaoLearn");
    const linkBtn = learn.components[1]?.components[0];
    expect(linkBtn && linkBtn.type === 2 ? linkBtn.url : "").toContain("ref=hellocmu_discord");
  });
});
