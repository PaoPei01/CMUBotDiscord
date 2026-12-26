import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerEnv } from "../src/env.js";
import {
  buildLfgMessagePayload,
  handleLfgCommandAsync,
  handleLfgComponentAsync,
  LFG_MAX_ACTIVE_POSTS_PER_USER,
  runLfgExpiryCron,
  type LfgPostRow
} from "../src/handlers/lfgHandler.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-1",
  DISCORD_BOT_TOKEN: "bot-tok",
  DISCORD_PUBLIC_KEY: "pub-1",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_URL: "https://example.supabase.co"
};

const samplePost: LfgPostRow = {
  category: "study",
  channel_id: "chan-1",
  expires_at: "2026-12-26T15:00:00Z",
  guild_id: "guild-1",
  host_user_id: "host-1",
  id: "lfg-1",
  max_slots: 2,
  member_ids: ["host-1"],
  message_id: "msg-1",
  note: "ห้องสมุดชั้น 3",
  status: "open",
  title: "ติวแคล 1"
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("lfgHandler", () => {
  it("builds embed and disables buttons when closed or expired", () => {
    const open = buildLfgMessagePayload(samplePost);
    expect(open.embeds?.[0]?.title).toContain("ติวแคล 1");
    expect(open.embeds?.[0]?.fields.some((f) => f.name === "สมาชิก (1/2 คน)")).toBe(true);
    const openBtn = open.components?.[0]?.components[0];
    expect(openBtn && openBtn.type === 2 ? openBtn.disabled : undefined).toBe(false);

    const expired = buildLfgMessagePayload({ ...samplePost, status: "expired" });
    const expBtn = expired.components?.[0]?.components[0];
    const expCloseBtn = expired.components?.[0]?.components[1];
    expect(expBtn && expBtn.type === 2 ? expBtn.disabled : undefined).toBe(true);
    expect(expCloseBtn && expCloseBtn.type === 2 ? expCloseBtn.disabled : undefined).toBe(true);
  });

  it("marks post full when second user joins a 2-slot LFG", async () => {
    const patchedBodies: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/lfg_posts?id=eq.lfg-1&limit=1")) {
        return new Response(JSON.stringify([samplePost]), { status: 200 });
      }
      if (url.includes("/rest/v1/lfg_posts?id=eq.lfg-1") && init?.method === "PATCH") {
        patchedBodies.push(String(init.body));
        return new Response(null, { status: 204 });
      }
      if (url.includes("/channels/chan-1/messages/msg-1") && init?.method === "PATCH") {
        return new Response(JSON.stringify({ id: "msg-1" }), { status: 200 });
      }
      if (url.includes("/webhooks/app-1/tok-1/messages/@original")) {
        return new Response(JSON.stringify({ id: "eph-1" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleLfgComponentAsync(
      {
        application_id: "app-1",
        data: { custom_id: "lfg:toggle:lfg-1" },
        id: "int-1",
        member: { user: { id: "user-2" } },
        token: "tok-1",
        type: 3
      },
      baseEnv,
      Date.parse("2026-12-26T12:00:00Z")
    );

    expect(patchedBodies[0]).toContain('"status":"full"');
    expect(patchedBodies[0]).toContain("user-2");
  });

  it("expires overdue posts via runLfgExpiryCron", async () => {
    const patchedDb: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("status=in.(open,full)")) {
        return new Response(JSON.stringify([samplePost]), { status: 200 });
      }
      if (url.includes("/rest/v1/lfg_posts?id=eq.lfg-1") && init?.method === "PATCH") {
        patchedDb.push(String(init.body));
        return new Response(null, { status: 204 });
      }
      if (url.includes("/channels/chan-1/messages/msg-1") && init?.method === "PATCH") {
        return new Response(JSON.stringify({ id: "msg-1" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await runLfgExpiryCron(baseEnv, Date.parse("2026-12-26T16:00:00Z"));
    expect(res).toEqual({ checkedCount: 1, expiredCount: 1 });
    expect(patchedDb[0]).toContain('"status":"expired"');
  });

  it("caps non-admin users at 2 simultaneous active LFG posts", async () => {
    let replyBody = "";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/lfg_posts?guild_id=eq.guild-1")) {
        return new Response(
          JSON.stringify(
            Array.from({ length: LFG_MAX_ACTIVE_POSTS_PER_USER }, (_, idx) => ({ id: `lfg-${idx}` }))
          ),
          { status: 200 }
        );
      }
      if (url.includes("/webhooks/app-1/tok-cap/messages/@original")) {
        replyBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ id: "eph-cap" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleLfgCommandAsync(
      {
        application_id: "app-1",
        channel_id: "chan-1",
        data: {
          name: "lfg",
          options: [
            { name: "type", type: 3, value: "study" },
            { name: "title", type: 3, value: "ติวฟิสิกส์" }
          ]
        },
        guild_id: "guild-1",
        id: "int-cap",
        member: { permissions: "0", user: { id: "host-1" } },
        token: "tok-cap",
        type: 2
      },
      baseEnv
    );

    expect(replyBody).toContain("ครบ **2 โพสต์**");
  });
});
