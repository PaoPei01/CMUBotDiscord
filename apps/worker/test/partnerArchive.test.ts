import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerEnv } from "../src/env.js";
import { runPartnerListingArchiveCron } from "../src/services/partnerArchiveService.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-1",
  DISCORD_BOT_TOKEN: "bot-tok",
  DISCORD_PUBLIC_KEY: "pub-1",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_URL: "https://example.supabase.co"
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("partnerArchiveService", () => {
  it("archives threads older than 60 days and marks partner_listings closed", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/partner_listings?status=eq.active")) {
        return new Response(
          JSON.stringify([
            {
              created_at: "2026-10-01T00:00:00Z",
              forum_thread_id: "thread-1",
              id: "list-1",
              listing_type: "sheet",
              title: "สรุปแคล 1"
            },
            {
              created_at: "2026-10-05T00:00:00Z",
              forum_thread_id: null,
              id: "list-2",
              listing_type: "dorm",
              title: "หอหลังมอ"
            }
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/channels/thread-1/messages") && init?.method === "POST") {
        return new Response(JSON.stringify({ id: "msg-1" }), { status: 200 });
      }
      if (url.includes("/channels/thread-1") && init?.method === "PATCH") {
        return new Response(JSON.stringify({ archived: true, id: "thread-1" }), { status: 200 });
      }
      if (url.includes("/rest/v1/partner_listings?id=eq.") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return new Response("unexpected", { status: 500 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const res = await runPartnerListingArchiveCron(baseEnv, Date.parse("2026-12-26T01:00:00Z"));
    expect(res).toEqual({
      archivedCount: 2,
      checkedCount: 2,
      errors: []
    });
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).includes("/channels/thread-1") &&
          init?.method === "PATCH" &&
          String(init.body).includes('"archived":true')
      )
    ).toBe(true);
  });

  it("handles missing/404 threads gracefully and still closes DB listing", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/partner_listings?status=eq.active")) {
        return new Response(
          JSON.stringify([
            {
              created_at: "2026-09-01T00:00:00Z",
              forum_thread_id: "gone-thread",
              id: "list-404",
              listing_type: "dorm",
              title: "ห้องเก่า"
            }
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/channels/gone-thread")) {
        return new Response("not found", { status: 404 });
      }
      if (url.includes("/rest/v1/partner_listings?id=eq.list-404") && init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return new Response("unexpected", { status: 500 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const res = await runPartnerListingArchiveCron(baseEnv, Date.parse("2026-12-26T01:00:00Z"));
    expect(res).toEqual({
      archivedCount: 1,
      checkedCount: 1,
      errors: []
    });
  });
});
