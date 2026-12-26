import { describe, expect, it } from "vitest";

import { buildCourseReviewSummaryPayload } from "../src/handlers/courseReviewHandler.js";
import { buildDormSearchPayload, normalizeDormSubType, normalizeDormZone } from "../src/handlers/dormHandler.js";
import { handleSalapaoWebhook } from "../src/handlers/salapaoWebhookHandler.js";
import {
  buildSheetSearchPayload,
  extractCourseCode,
  normalizeSheetSubType
} from "../src/handlers/sheetHandler.js";
import type { WorkerEnv } from "../src/env.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-id",
  DISCORD_PUBLIC_KEY: "pub-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
  SUPABASE_URL: "https://example.supabase.co"
};

describe("Phase 2 Deep Ecosystem Integration", () => {
  it("normalizes sheet sub-types, extracts 6-digit CMU course codes, and builds search cards", () => {
    expect(normalizeSheetSubType("แจกฟรี").subType).toBe("free");
    expect(normalizeSheetSubType("ตามหาชีท").subType).toBe("request");
    expect(normalizeSheetSubType("ขายชีท").subType).toBe("sell");
    expect(extractCourseCode("สรุป 001101 Eng I")).toBe("001101");

    const payload = buildSheetSearchPayload([], "001101", "languages");
    expect(payload.embeds[0]?.title).toContain("PaoLearn");
    const webBtn = payload.components[0]?.components[1];
    expect(webBtn && webBtn.type === 2 ? webBtn.url : "").toContain("/subjects/languages");
  });

  it("normalizes dorm zones and sub-types and builds search cards", () => {
    expect(normalizeDormZone("หลังมอ ซอยวัดอุโมงค์")).toBe("langmor");
    expect(normalizeDormZone("สวนดอก")).toBe("suandok");
    expect(normalizeDormSubType("หารูมเมทหญิง").subType).toBe("find_mate");
    expect(normalizeDormSubType("ปล่อยสัญญา").subType).toBe("transfer");

    const payload = buildDormSearchPayload([], "langmor", 4500);
    expect(payload.embeds[0]?.title).toContain("Hello CMU");
  });

  it("computes average rating in anonymous course review summaries", () => {
    const payload = buildCourseReviewSummaryPayload(
      [
        {
          course_code: "001101",
          course_name: "Eng I",
          created_at: "2026-12-26T00:00:00Z",
          grade_ease: "เก็บ A ง่าย",
          id: "r1",
          rating: 5,
          review_text: "สนุกมาก"
        },
        {
          course_code: "001101",
          course_name: "Eng I",
          created_at: "2026-12-26T00:00:00Z",
          grade_ease: "ปานกลาง",
          id: "r2",
          rating: 3,
          review_text: "งานเยอะนิดหน่อย"
        }
      ],
      "001101"
    );
    expect(payload.embeds[0]?.description).toContain("4.0 / 5.0");
  });

  it("guards /webhooks/salapao with secret verification and validates payload", async () => {
    const reqUnconfigured = new Request("https://example.com/webhooks/salapao", {
      body: "{}",
      method: "POST"
    });
    expect((await handleSalapaoWebhook(reqUnconfigured, baseEnv)).status).toBe(503);

    const envWithSecret: WorkerEnv = { ...baseEnv, SALAPAO_WEBHOOK_SECRET: "top-secret-123" };
    const reqBadSecret = new Request("https://example.com/webhooks/salapao", {
      body: "{}",
      headers: { "X-Salapao-Secret": "wrong" },
      method: "POST"
    });
    expect((await handleSalapaoWebhook(reqBadSecret, envWithSecret)).status).toBe(401);

    const reqBadBody = new Request("https://example.com/webhooks/salapao", {
      body: JSON.stringify({ event: "invalid", title: "" }),
      headers: { "Content-Type": "application/json", "X-Salapao-Secret": "top-secret-123" },
      method: "POST"
    });
    expect((await handleSalapaoWebhook(reqBadBody, envWithSecret)).status).toBe(400);
  });
});
