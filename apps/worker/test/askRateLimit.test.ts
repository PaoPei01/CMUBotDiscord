import { describe, expect, it, vi } from "vitest";
import {
  ASK_COOLDOWN_SECONDS,
  ASK_MAX_REQUESTS_PER_WINDOW,
  checkUserAskRateLimit,
  evaluateAskRateLimit
} from "../src/services/askRateLimit.js";
import type { SupabaseFetchClient } from "../src/services/supabaseClient.js";

describe("askRateLimit", () => {
  const baseMs = Date.parse("2026-12-26T09:00:00Z");

  it("allows requests when there is no recent history or cooldown has elapsed", () => {
    expect(evaluateAskRateLimit([], baseMs)).toEqual({ allowed: true });
    const older = new Date(baseMs - (ASK_COOLDOWN_SECONDS + 1) * 1000).toISOString();
    expect(evaluateAskRateLimit([older], baseMs)).toEqual({ allowed: true });
  });

  it("blocks requests inside the 10-second cooldown with exact retryAfterSeconds", () => {
    const recent = new Date(baseMs - 3_200).toISOString();
    const res = evaluateAskRateLimit([recent], baseMs);
    expect(res).toEqual({
      allowed: false,
      reason: "cooldown",
      retryAfterSeconds: 7
    });
  });

  it("blocks when 5 requests were made within the 5-minute window", () => {
    const timestamps = Array.from({ length: ASK_MAX_REQUESTS_PER_WINDOW }, (_, i) =>
      new Date(baseMs - (20 + i * 30) * 1000).toISOString()
    );
    // Oldest in window is 20 + 4*30 = 140s ago -> 300 - 140 = 160s remaining
    const res = evaluateAskRateLimit(timestamps, baseMs);
    expect(res).toEqual({
      allowed: false,
      reason: "window",
      retryAfterSeconds: 160
    });
  });

  it("ignores timestamps older than 5 minutes", () => {
    const timestamps = Array.from({ length: 5 }, (_, i) =>
      new Date(baseMs - (310 + i * 20) * 1000).toISOString()
    );
    expect(evaluateAskRateLimit(timestamps, baseMs)).toEqual({ allowed: true });
  });

  it("fails open if Supabase query throws", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockClient: SupabaseFetchClient = {
      request: vi.fn().mockRejectedValue(new Error("db down"))
    };
    const res = await checkUserAskRateLimit(mockClient, "123456789012345678", baseMs);
    expect(res).toEqual({ allowed: true });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});
