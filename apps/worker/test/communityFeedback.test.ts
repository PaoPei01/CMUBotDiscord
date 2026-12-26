import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerEnv } from "../src/env.js";
import {
  buildFeedbackModalResponse,
  evaluateFeedbackRateLimit,
  handleCommunityFeedbackModalAsync,
  normalizeFeedbackCategory,
  parseAnonymousFlag,
  parseOptionalRating,
  resetFeedbackRateLimitForTests
} from "../src/handlers/communityFeedbackHandler.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-1",
  DISCORD_BOT_TOKEN: "bot-tok",
  DISCORD_PUBLIC_KEY: "pub-1",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_URL: "https://example.supabase.co"
};

afterEach(() => {
  resetFeedbackRateLimitForTests();
  vi.restoreAllMocks();
});

describe("communityFeedbackHandler", () => {
  it("normalizes Thai/English categories, ratings, and anonymous flags", () => {
    expect(normalizeFeedbackCategory("เสนอฟีเจอร์")).toBe("feature");
    expect(normalizeFeedbackCategory("bug report")).toBe("bug");
    expect(normalizeFeedbackCategory("แจ้งข้อมูลผิด")).toBe("data");
    expect(normalizeFeedbackCategory("ติชม")).toBe("praise");
    expect(normalizeFeedbackCategory("ทั่วไป")).toBe("other");

    expect(parseOptionalRating("")).toBeNull();
    expect(parseOptionalRating("5")).toBe(5);
    expect(parseOptionalRating("6")).toBeNull();
    expect(parseOptionalRating("abc")).toBeNull();

    expect(parseAnonymousFlag("ใช่")).toBe(true);
    expect(parseAnonymousFlag("anonymous")).toBe(true);
    expect(parseAnonymousFlag("")).toBe(false);
    expect(parseAnonymousFlag("ไม่")).toBe(false);
  });

  it("builds modal with optional category prefill and Discord-valid label lengths (<=45)", async () => {
    const res = buildFeedbackModalResponse("bug");
    const json = (await res.json()) as {
      data: {
        components: Array<{
          components: Array<{ custom_id: string; label: string; placeholder?: string; value?: string }>;
        }>;
        custom_id: string;
        title: string;
      };
      type: number;
    };
    expect(json.type).toBe(9);
    expect(json.data.custom_id).toBe("community_feedback:submit");
    expect(json.data.title.length).toBeLessThanOrEqual(45);
    expect(json.data.components).toHaveLength(4);
    expect(json.data.components[0]?.components[0]?.value).toBe("แจ้งบัค");
    for (const row of json.data.components) {
      for (const input of row.components) {
        expect(input.label.length).toBeLessThanOrEqual(45);
        expect((input.placeholder ?? "").length).toBeLessThanOrEqual(100);
      }
    }
  });

  it("saves anonymous feedback with null discord_user_id and sends log embed", async () => {
    let savedBody = "";
    let sentLogBody = "";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/community_feedback") && init?.method === "POST") {
        savedBody = String(init.body);
        return new Response(null, { status: 201 });
      }
      if (url.includes("/rest/v1/guild_settings")) {
        return new Response(JSON.stringify([{ guild_id: "g-1", ticket_log_channel_id: "log-1" }]), {
          status: 200
        });
      }
      if (url.includes("/channels/log-1/messages") && init?.method === "POST") {
        sentLogBody = String(init.body);
        return new Response(JSON.stringify({ id: "msg-log" }), { status: 200 });
      }
      if (url.includes("/webhooks/app-1/tok-1/messages/@original")) {
        return new Response(JSON.stringify({ id: "eph-1" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleCommunityFeedbackModalAsync(
      {
        application_id: "app-1",
        data: {
          components: [
            { components: [{ custom_id: "category", type: 4, value: "เสนอฟีเจอร์" }], type: 1 },
            { components: [{ custom_id: "rating", type: 4, value: "5" }], type: 1 },
            {
              components: [{ custom_id: "message", type: 4, value: "อยากให้เพิ่มปุ่มแจ้งเตือนสอบ" }],
              type: 1
            },
            { components: [{ custom_id: "anonymous", type: 4, value: "ใช่" }], type: 1 }
          ],
          custom_id: "community_feedback:submit"
        },
        guild_id: "g-1",
        id: "int-1",
        member: { user: { id: "user-secret-1" } },
        token: "tok-1",
        type: 5
      },
      baseEnv
    );

    expect(savedBody).toContain('"discord_user_id":null');
    expect(savedBody).toContain('"is_anonymous":true');
    expect(savedBody).toContain('"category":"feature"');
    expect(savedBody).toContain('"rating":5');
    expect(sentLogBody).toContain("ไม่ระบุตัวตน");
    expect(sentLogBody).not.toContain("user-secret-1");
  });

  it("enforces 60s cooldown and 3-per-10m feedback rate limit while bypassing admins", async () => {
    const baseMs = Date.parse("2026-12-26T10:00:00Z");
    expect(evaluateFeedbackRateLimit([], baseMs)).toEqual({ allowed: true });
    expect(evaluateFeedbackRateLimit([baseMs - 15_000], baseMs)).toEqual({
      allowed: false,
      retryAfterSeconds: 45
    });
    expect(
      evaluateFeedbackRateLimit([baseMs - 90_000, baseMs - 200_000, baseMs - 300_000], baseMs)
    ).toEqual({
      allowed: false,
      retryAfterSeconds: 300
    });

    const responses: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/community_feedback") && init?.method === "POST") {
        return new Response(null, { status: 201 });
      }
      if (url.includes("/rest/v1/guild_settings")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("/webhooks/app-1/tok-")) {
        responses.push(String(init?.body ?? ""));
        return new Response(JSON.stringify({ id: "eph" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const makeInteraction = (userId: string, token: string, permissions = "0") => ({
      application_id: "app-1",
      data: {
        components: [
          { components: [{ custom_id: "category", type: 4, value: "bug" }], type: 1 },
          { components: [{ custom_id: "rating", type: 4, value: "" }], type: 1 },
          { components: [{ custom_id: "message", type: 4, value: "ข้อความทดสอบส่งฟีดแบค" }], type: 1 },
          { components: [{ custom_id: "anonymous", type: 4, value: "ใช่" }], type: 1 }
        ],
        custom_id: "community_feedback:submit"
      },
      guild_id: "g-1",
      id: `int-${token}`,
      member: { permissions, user: { id: userId } },
      token,
      type: 5
    });

    await handleCommunityFeedbackModalAsync(makeInteraction("u-1", "tok-1"), baseEnv, baseMs);
    await handleCommunityFeedbackModalAsync(makeInteraction("u-1", "tok-2"), baseEnv, baseMs + 10_000);
    expect(responses[1]).toContain("ส่งฟีดแบคถี่เกินไป");

    // Admin bypasses rate limit
    await handleCommunityFeedbackModalAsync(makeInteraction("admin-1", "tok-3", "8"), baseEnv, baseMs);
    await handleCommunityFeedbackModalAsync(
      makeInteraction("admin-1", "tok-4", "8"),
      baseEnv,
      baseMs + 5_000
    );
    expect(responses[3]).toContain("ขอบคุณสำหรับฟีดแบค");
  });
});
