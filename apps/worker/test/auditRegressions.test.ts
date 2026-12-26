import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerEnv } from "../src/env.js";
import { isCalendarQuestion } from "../src/handlers/askHandler.js";
import {
  buildReviewModalResponse,
  handleReviewModalSubmitAsync
} from "../src/handlers/courseReviewHandler.js";
import { handleSalapaoWebhook } from "../src/handlers/salapaoWebhookHandler.js";
import { handleVoiceActionAsync } from "../src/handlers/voicePanelHandler.js";
import { evaluateChannelGuard } from "../src/services/channelGuard.js";
import { runAnnualYearPromotionCron } from "../src/services/yearLevelService.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-1",
  DISCORD_BOT_TOKEN: "bot-tok",
  DISCORD_PUBLIC_KEY: "pub-1",
  SALAPAO_WEBHOOK_SECRET: "wh-secret",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_URL: "https://example.supabase.co"
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("audit regression checks", () => {
  it("does not misroute how-to registration questions to calendar fallback", () => {
    expect(isCalendarQuestion("ลงทะเบียนเรียน มช ยังไง")).toBe(false);
    expect(isCalendarQuestion("วิธีลงทะเบียนเรียน มช")).toBe(false);
    expect(isCalendarQuestion("ขั้นตอนถอน W ทำไง")).toBe(false);
    expect(isCalendarQuestion("เปิดเทอมวันไหน")).toBe(true);
    expect(isCalendarQuestion("กำหนดการลงทะเบียน")).toBe(true);
    expect(isCalendarQuestion("ปฏิทินการศึกษา มช")).toBe(true);
  });

  it("allows admins to bypass channel guard for testing inside #เทสระบบ", () => {
    const decision = evaluateChannelGuard(
      "vocab",
      {
        application_id: "app-1",
        channel_id: "1357768185193173224",
        id: "int-1",
        member: { permissions: "8", user: { id: "admin-1" } },
        token: "tok-1",
        type: 2
      },
      {
        BOT_GENERAL_CHANNEL_ID: "1586246027395072031",
        VOCAB_CHANNEL_ID: "1586231138387496970"
      }
    );
    expect(decision).toEqual({ allowed: true, ephemeral: false });
  });

  it("allows /study publicly inside any GuildVoice text chat", () => {
    const decision = evaluateChannelGuard(
      "study",
      {
        application_id: "app-1",
        channel: { type: 2 },
        channel_id: "vc-999",
        id: "int-2",
        member: { permissions: "0", user: { id: "member-1" } },
        token: "tok-2",
        type: 2
      },
      {
        BOT_GENERAL_CHANNEL_ID: "1586246027395072031"
      }
    );
    expect(decision).toEqual({ allowed: true, ephemeral: false });
  });

  it("voice:lock and voice:unlock preserve @everyone VIEW_CHANNEL deny and toggle verified role CONNECT", async () => {
    const lockPuts: Array<{ body: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/temp_voice_channels")) {
        if (init?.method === "PATCH") {
          return new Response(null, { status: 204 });
        }
        return new Response(
          JSON.stringify([
            {
              channel_id: "vc-1",
              guild_id: "g-1",
              is_locked: false,
              mode: "general",
              owner_id: "owner-1",
              user_limit: 0
            }
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/rest/v1/guild_settings")) {
        return new Response(
          JSON.stringify([
            {
              dek_cmu_role_id: "r-dek",
              guild_id: "g-1",
              outsider_role_id: "r-out"
            }
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/channels/vc-1/permissions/") && init?.method === "PUT") {
        lockPuts.push({ body: String(init.body ?? ""), url });
        return new Response(null, { status: 204 });
      }
      if (url.includes("/webhooks/app-1/")) {
        return new Response(JSON.stringify({ id: "msg-1" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleVoiceActionAsync(
      {
        application_id: "app-1",
        data: { custom_id: "voice:lock" },
        guild_id: "g-1",
        id: "int-lock",
        member: { user: { id: "owner-1" } },
        token: "tok-lock",
        type: 3
      },
      baseEnv
    );

    const everyoneLock = lockPuts.find((p) => p.url.endsWith("/permissions/g-1"));
    const dekLock = lockPuts.find((p) => p.url.endsWith("/permissions/r-dek"));
    const outLock = lockPuts.find((p) => p.url.endsWith("/permissions/r-out"));
    expect(JSON.parse(everyoneLock!.body)).toMatchObject({ allow: "0", deny: "1049600", type: 0 });
    expect(JSON.parse(dekLock!.body)).toMatchObject({ allow: "1024", deny: "1048576", type: 0 });
    expect(JSON.parse(outLock!.body)).toMatchObject({ allow: "1024", deny: "1048576", type: 0 });

    lockPuts.length = 0;
    await handleVoiceActionAsync(
      {
        application_id: "app-1",
        data: { custom_id: "voice:unlock" },
        guild_id: "g-1",
        id: "int-unlock",
        member: { user: { id: "owner-1" } },
        token: "tok-unlock",
        type: 3
      },
      baseEnv
    );

    const everyoneUnlock = lockPuts.find((p) => p.url.endsWith("/permissions/g-1"));
    const dekUnlock = lockPuts.find((p) => p.url.endsWith("/permissions/r-dek"));
    const outUnlock = lockPuts.find((p) => p.url.endsWith("/permissions/r-out"));
    expect(JSON.parse(everyoneUnlock!.body)).toMatchObject({ allow: "0", deny: "1024", type: 0 });
    expect(JSON.parse(dekUnlock!.body)).toMatchObject({ allow: "1049600", deny: "0", type: 0 });
    expect(JSON.parse(outUnlock!.body)).toMatchObject({ allow: "1049600", deny: "0", type: 0 });
  });

  it("keeps all course review modal labels <= 45 UTF-16 chars and fails closed on DB error", async () => {
    const modalJson = (await buildReviewModalResponse().json()) as {
      data: { components: Array<{ components: Array<{ label: string }> }> };
    };
    for (const row of modalJson.data.components) {
      for (const comp of row.components) {
        expect(comp.label.length).toBeLessThanOrEqual(45);
      }
    }

    let replyText = "";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/guild_settings") || url.includes("/rest/v1/verifications")) {
        return new Response("db down", { status: 500 });
      }
      if (url.includes("/rest/v1/course_reviews")) {
        throw new Error("must not insert review when Dek CMU verification fails");
      }
      if (url.includes("/webhooks/app-1/")) {
        replyText = String(init?.body ?? "");
        return new Response(JSON.stringify({ id: "msg-err" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleReviewModalSubmitAsync(
      {
        application_id: "app-1",
        data: {
          components: [
            { components: [{ custom_id: "course_code", type: 4, value: "001101" }], type: 1 },
            { components: [{ custom_id: "course_name", type: 4, value: "English 1" }], type: 1 },
            { components: [{ custom_id: "rating", type: 4, value: "5" }], type: 1 },
            { components: [{ custom_id: "grade_ease", type: 4, value: "เก็บ A ง่าย" }], type: 1 },
            { components: [{ custom_id: "review_text", type: 4, value: "ดีมากครับ" }], type: 1 }
          ],
          custom_id: "review:submit_modal"
        },
        guild_id: "g-1",
        id: "int-rev",
        member: { user: { id: "u-outsider" } },
        token: "tok-rev",
        type: 5
      },
      baseEnv
    );

    expect(replyText).toContain("ไม่สามารถเชื่อมต่อได้ชั่วคราว");
  });

  it("salapao dorm.vacant webhook uses source=paotown and deduplicates by external_id", async () => {
    const insertedBodies: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("external_id=eq.dorm-dup")) {
        return new Response(JSON.stringify([{ forum_thread_id: "th-existing" }]), { status: 200 });
      }
      if (url.includes("external_id=eq.dorm-new") && init?.method === "GET") {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("/rest/v1/partner_listings") && init?.method === "POST") {
        insertedBodies.push(String(init.body ?? ""));
        return new Response(null, { status: 204 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const noBotEnv: WorkerEnv = { ...baseEnv, DISCORD_BOT_TOKEN: undefined };
    const dupRes = await handleSalapaoWebhook(
      new Request("https://example.workers.dev/webhooks/salapao", {
        body: JSON.stringify({
          event: "dorm.vacant",
          external_id: "dorm-dup",
          guild_id: "g-1",
          price_thb: 4500,
          title: "หอซ้ำ"
        }),
        headers: { "Content-Type": "application/json", "X-Salapao-Secret": "wh-secret" },
        method: "POST"
      }),
      noBotEnv
    );
    expect(await dupRes.json()).toEqual({
      deduplicated: true,
      ok: true,
      threadId: "th-existing"
    });

    const newRes = await handleSalapaoWebhook(
      new Request("https://example.workers.dev/webhooks/salapao", {
        body: JSON.stringify({
          event: "dorm.vacant",
          external_id: "dorm-new",
          guild_id: "g-1",
          price_thb: 5000,
          title: "หอใหม่หลังมอ"
        }),
        headers: { "Content-Type": "application/json", "X-Salapao-Secret": "wh-secret" },
        method: "POST"
      }),
      noBotEnv
    );
    expect(newRes.status).toBe(200);
    expect(JSON.parse(insertedBodies[0]!)).toMatchObject({
      external_id: "dorm-new",
      listing_type: "dorm",
      source: "paotown"
    });
  });

  it("annual year promotion batches 12 members and does not mark guild done until queue < 12", async () => {
    let guildSettingsPatched = false;
    const twelveMembers = Array.from({ length: 12 }, (_, idx) => ({
      discord_user_id: `u-${idx}`,
      faculty_code: "ENG",
      guild_id: "g-1",
      id: `v-${idx}`,
      status: "approved",
      user_type: "dek_cmu",
      year_level: "y1"
    }));
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/guild_settings") && init?.method === "PATCH") {
        guildSettingsPatched = true;
        return new Response(null, { status: 204 });
      }
      if (url.includes("/rest/v1/guild_settings")) {
        return new Response(
          JSON.stringify([
            {
              guild_id: "g-1",
              last_year_promoted_academic_year: 0,
              year_auto_promote_enabled: true,
              year_auto_promote_month: 6,
              year_role_ids: { y1: "r-y1", y2: "r-y2" }
            }
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/rest/v1/verifications") && (!init?.method || init.method === "GET")) {
        expect(url).toContain("limit=12");
        return new Response(JSON.stringify(twelveMembers), { status: 200 });
      }
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAnnualYearPromotionCron(baseEnv, new Date("2026-07-01T00:00:00Z"));
    expect(result.promotedCount).toBe(12);
    expect(guildSettingsPatched).toBe(false);
  });
});
