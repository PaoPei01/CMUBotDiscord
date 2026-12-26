import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkerEnv } from "../src/env.js";
import {
  extractCmuPrefixFromEmail,
  getCurrentAcademicYearBE,
  getMaxBachelorYear,
  getNextYearLevel,
  parseCmuStudentPrefix,
  runAnnualYearPromotionCron
} from "../src/services/yearLevelService.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("yearLevelService helpers", () => {
  it("computes Thai academic year BE around June (UTC+7 boundary)", () => {
    // 2026-05-31 16:59:59 UTC = 2026-05-31 23:59:59 BKK -> academic year 2568
    expect(getCurrentAcademicYearBE(new Date("2026-05-31T16:59:59Z"), 6)).toBe(2568);
    // 2026-05-31 17:00:00 UTC = 2026-06-01 00:00:00 BKK -> academic year 2569
    expect(getCurrentAcademicYearBE(new Date("2026-05-31T17:00:00Z"), 6)).toBe(2569);
  });

  it("returns correct max bachelor years and next year transitions by faculty", () => {
    expect(getMaxBachelorYear("ENG")).toBe(4);
    expect(getMaxBachelorYear("SCI")).toBe(4);
    expect(getMaxBachelorYear(null)).toBe(4);
    expect(getMaxBachelorYear("ARCH")).toBe(5);
    expect(getMaxBachelorYear("MED")).toBe(6);
    expect(getMaxBachelorYear("DENT")).toBe(6);
    expect(getMaxBachelorYear("RX")).toBe(6);
    expect(getMaxBachelorYear("VET")).toBe(6);

    expect(getNextYearLevel("y1", "ENG")).toBe("y2");
    expect(getNextYearLevel("y4", "ENG")).toBe("alumni");
    expect(getNextYearLevel("y4", "ARCH")).toBe("y5");
    expect(getNextYearLevel("y5", "ARCH")).toBe("alumni");
    expect(getNextYearLevel("y4", "MED")).toBe("y5");
    expect(getNextYearLevel("y5", "MED")).toBe("y6");
    expect(getNextYearLevel("y6", "MED")).toBe("alumni");
    expect(getNextYearLevel("grad", "ENG")).toBeNull();
    expect(getNextYearLevel("alumni", "MED")).toBeNull();
    expect(getNextYearLevel(null, "ENG")).toBeNull();
  });

  it("parses both 5-digit prefixes and 9-digit student IDs (discarding last 4 digits) while rejecting malformed input", () => {
    // Dec 2026 -> Academic Year BE 2569
    const dec2026 = new Date("2026-12-25T12:00:00Z");

    expect(parseCmuStudentPrefix("   ", dec2026)).toEqual({ empty: true, ok: true });
    expect(parseCmuStudentPrefix("67061", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2567,
      facultyCode: "ENG",
      ok: true,
      yearLevel: "y3"
    });
    expect(parseCmuStudentPrefix("65071", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2565,
      facultyCode: "MED",
      ok: true,
      yearLevel: "y5"
    });
    expect(parseCmuStudentPrefix("67063", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2567,
      facultyCode: "ENG",
      ok: true,
      yearLevel: "grad"
    });
    expect(parseCmuStudentPrefix("60011", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2560,
      facultyCode: "HU",
      ok: true,
      yearLevel: "alumni"
    });

    expect(parseCmuStudentPrefix("671010123", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2567,
      facultyCode: "RX",
      ok: true,
      yearLevel: "y3"
    });

    const sixDigits = parseCmuStudentPrefix("671010", dec2026);
    expect(sixDigits.ok).toBe(false);

    const malformed = parseCmuStudentPrefix("67abc", dec2026);
    expect(malformed.ok).toBe(false);
  });

  it("extracts PDPA-safe 5-digit prefix from 9-digit numeric @cmu.ac.th emails across cohorts", () => {
    // Dec 2026 -> Academic Year BE 2569
    const dec2026 = new Date("2026-12-25T12:00:00Z");

    // Cohort 69+
    expect(extractCmuPrefixFromEmail("690610661@cmu.ac.th", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2569,
      facultyCode: "ENG",
      ok: true,
      yearLevel: "y1"
    });

    // Earlier cohorts (< 69) with numeric student ID emails
    expect(extractCmuPrefixFromEmail("670610123@cmu.ac.th", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2567,
      facultyCode: "ENG",
      ok: true,
      yearLevel: "y3"
    });
    expect(extractCmuPrefixFromEmail("650710456@cmu.ac.th", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2565,
      facultyCode: "MED",
      ok: true,
      yearLevel: "y5"
    });

    // CMU subdomain
    expect(extractCmuPrefixFromEmail("680510001@eng.cmu.ac.th", dec2026)).toEqual({
      empty: false,
      entryYearBE: 2568,
      facultyCode: "SCI",
      ok: true,
      yearLevel: "y2"
    });

    // Name-based CMU email, non-CMU email, or out-of-range numeric ID gracefully return empty
    expect(extractCmuPrefixFromEmail("somchai_k@cmu.ac.th", dec2026)).toEqual({
      empty: true,
      ok: true
    });
    expect(extractCmuPrefixFromEmail("690610661@other.ac.th", dec2026)).toEqual({
      empty: true,
      ok: true
    });
    expect(extractCmuPrefixFromEmail("990610001@cmu.ac.th", dec2026)).toEqual({
      empty: true,
      ok: true
    });
  });
});

describe("runAnnualYearPromotionCron", () => {
  const env: WorkerEnv = {
    DISCORD_APPLICATION_ID: "app-1",
    DISCORD_BOT_TOKEN: "bot-tok",
    DISCORD_PUBLIC_KEY: "pub-1",
    SUPABASE_SERVICE_ROLE_KEY: "srk",
    SUPABASE_URL: "https://example.supabase.co"
  };

  it("skips guilds when disabled, before promote month, or already promoted", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            guild_id: "g-disabled",
            last_year_promoted_academic_year: 2568,
            year_auto_promote_enabled: false,
            year_auto_promote_month: 6
          },
          {
            guild_id: "g-done",
            last_year_promoted_academic_year: 2569,
            year_auto_promote_enabled: true,
            year_auto_promote_month: 6
          },
          {
            guild_id: "g-later",
            last_year_promoted_academic_year: 2568,
            year_auto_promote_enabled: true,
            year_auto_promote_month: 8
          }
        ]),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAnnualYearPromotionCron(env, new Date("2026-06-05T01:00:00Z"));
    expect(result).toEqual({ promotedCount: 0, skippedGuilds: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("promotes eligible Dek CMU members, swaps roles, and records academic year", async () => {
    const fetchMock = vi
      .fn()
      // 1. load guild_settings
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              guild_id: "g1",
              last_year_promoted_academic_year: 2568,
              verify_review_channel_id: null,
              year_auto_promote_enabled: true,
              year_auto_promote_month: 6,
              year_role_ids: {
                alumni: "r-alumni",
                y1: "r-y1",
                y2: "r-y2",
                y4: "r-y4",
                y5: "r-y5"
              }
            }
          ]),
          { status: 200 }
        )
      )
      // 2. load verifications
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              discord_user_id: "u-eng",
              faculty_code: "ENG",
              guild_id: "g1",
              id: "v1",
              status: "approved",
              user_type: "dek_cmu",
              year_level: "y1"
            },
            {
              discord_user_id: "u-med",
              faculty_code: "MED",
              guild_id: "g1",
              id: "v2",
              status: "approved",
              user_type: "dek_cmu",
              year_level: "y4"
            },
            {
              discord_user_id: "u-grad",
              faculty_code: "GRAD",
              guild_id: "g1",
              id: "v3",
              status: "approved",
              user_type: "dek_cmu",
              year_level: "grad"
            }
          ]),
          { status: 200 }
        )
      )
      // 3-8. role swaps + DB patches for u-eng and u-med + guild_settings patch
      .mockResolvedValue(new Response(null, { status: 204 }));

    vi.stubGlobal("fetch", fetchMock);

    const result = await runAnnualYearPromotionCron(env, new Date("2026-06-02T01:00:00Z"));
    expect(result).toEqual({ promotedCount: 2, skippedGuilds: 0 });

    const calls = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit | undefined;
      return {
        body: typeof init?.body === "string" ? init.body : "",
        method: init?.method ?? "GET",
        url: String(call[0])
      };
    });

    expect(calls.some((c) => c.method === "DELETE" && c.url.includes("/u-eng/roles/r-y1"))).toBe(true);
    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u-eng/roles/r-y2"))).toBe(true);
    expect(calls.some((c) => c.method === "PATCH" && c.url.includes("u-eng") && c.body.includes('"y2"'))).toBe(true);
    expect(calls.some((c) => c.method === "DELETE" && c.url.includes("/u-med/roles/r-y4"))).toBe(true);
    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u-med/roles/r-y5"))).toBe(true);
    expect(calls.some((c) => c.method === "PATCH" && c.url.includes("guild_settings") && c.body.includes("2569"))).toBe(true);
  });
});
