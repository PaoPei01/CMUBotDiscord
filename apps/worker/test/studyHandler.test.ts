import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkerEnv } from "../src/env.js";
import {
  buildStudyMessagePayload,
  buildStudyRankEmbed,
  formatStudyDuration,
  handleStudyCommandAsync,
  handleStudyComponentAsync,
  parseStudyPreset,
  type StudySessionRow
} from "../src/handlers/studyHandler.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-1",
  DISCORD_BOT_TOKEN: "bot-tok",
  DISCORD_PUBLIC_KEY: "pub-1",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  SUPABASE_URL: "https://example.supabase.co"
};

const sampleSession: StudySessionRow = {
  break_minutes: 5,
  channel_id: "vc-study-1",
  ends_at: "2026-12-26T12:25:00Z",
  focus_minutes: 25,
  guild_id: "guild-1",
  host_user_id: "host-1",
  id: "study-1",
  message_id: "msg-1",
  participant_ids: ["host-1"],
  phase: "focus",
  round_number: 1,
  status: "running",
  topic: "Final Calculus"
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("studyHandler", () => {
  it("parses presets and falls back to 25/5", () => {
    expect(parseStudyPreset("50_10")).toEqual({ breakMinutes: 10, focusMinutes: 50 });
    expect(parseStudyPreset("45_15")).toEqual({ breakMinutes: 15, focusMinutes: 45 });
    expect(parseStudyPreset("unknown")).toEqual({ breakMinutes: 5, focusMinutes: 25 });
  });

  it("builds running and completed study embeds cleanly", () => {
    const running = buildStudyMessagePayload(sampleSession);
    expect(running.embeds?.[0]?.title).toContain("รอบที่ 1/4");
    const joinBtn = running.components?.[0]?.components[0];
    expect(joinBtn && joinBtn.type === 2 ? joinBtn.disabled : undefined).toBe(false);

    const finished = buildStudyMessagePayload({ ...sampleSession, status: "completed" });
    expect(finished.embeds?.[0]?.title).toContain("จบเซสชัน");
    const stopBtn = finished.components?.[0]?.components[2];
    expect(stopBtn && stopBtn.type === 2 ? stopBtn.disabled : undefined).toBe(true);
  });

  it("prevents creating duplicate active study session in the same channel", async () => {
    let replyBody = "";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/study_sessions?guild_id=eq.guild-1")) {
        return new Response(JSON.stringify([sampleSession]), { status: 200 });
      }
      if (url.includes("/webhooks/app-1/tok-1/messages/@original")) {
        replyBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ id: "msg-warn" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleStudyCommandAsync(
      {
        application_id: "app-1",
        channel_id: "vc-study-1",
        guild_id: "guild-1",
        id: "int-1",
        member: { user: { id: "user-2" } },
        token: "tok-1",
        type: 2
      },
      baseEnv,
      Date.parse("2026-12-26T12:10:00Z")
    );

    expect(replyBody).toContain("ร่วมอ่านด้วย");
  });

  it("lets host switch phase from focus to break via study:next", async () => {
    const patchedBodies: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/study_sessions?id=eq.study-1&limit=1")) {
        return new Response(JSON.stringify([sampleSession]), { status: 200 });
      }
      if (url.includes("/rest/v1/study_sessions?id=eq.study-1") && init?.method === "PATCH") {
        patchedBodies.push(String(init.body));
        return new Response(null, { status: 204 });
      }
      if (url.includes("/channels/vc-study-1/messages/msg-1") && init?.method === "PATCH") {
        return new Response(JSON.stringify({ id: "msg-1" }), { status: 200 });
      }
      if (url.includes("/webhooks/app-1/tok-2/messages/@original")) {
        return new Response(JSON.stringify({ id: "eph-1" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleStudyComponentAsync(
      {
        application_id: "app-1",
        data: { custom_id: "study:next:study-1" },
        id: "int-2",
        member: { user: { id: "host-1" } },
        token: "tok-2",
        type: 3
      },
      baseEnv,
      Date.parse("2026-12-26T12:15:00Z")
    );

    expect(patchedBodies[0]).toContain('"phase":"break"');
    expect(patchedBodies[0]).toContain('"round_number":1');
  });

  it("formats study durations and builds leaderboard embed", () => {
    expect(formatStudyDuration(25)).toBe("25 นาที");
    expect(formatStudyDuration(60)).toBe("1 ชม.");
    expect(formatStudyDuration(135)).toBe("2 ชม. 15 นาที");

    const emptyEmbed = buildStudyRankEmbed([]);
    expect(emptyEmbed.description).toContain("ยังไม่มีสถิติ");

    const rankedEmbed = buildStudyRankEmbed([
      { completed_rounds: 5, discord_user_id: "u-1", guild_id: "guild-1", total_minutes: 125 }
    ]);
    expect(rankedEmbed.description).toContain("🥇 <@u-1>");
    expect(rankedEmbed.description).toContain("2 ชม. 5 นาที");
  });

  it("returns Top 10 leaderboard for /study mode:rank and study:rank button", async () => {
    const replies: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/study_stats?guild_id=eq.guild-1")) {
        return new Response(
          JSON.stringify([
            { completed_rounds: 3, discord_user_id: "u-top", guild_id: "guild-1", total_minutes: 90 }
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/webhooks/app-1/")) {
        replies.push(String(init?.body ?? ""));
        return new Response(JSON.stringify({ id: "msg-rank" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await handleStudyCommandAsync(
      {
        application_id: "app-1",
        channel_id: "vc-study-1",
        data: { name: "study", options: [{ name: "mode", type: 3, value: "rank" }] },
        guild_id: "guild-1",
        id: "int-3",
        member: { user: { id: "user-1" } },
        token: "tok-3",
        type: 2
      },
      baseEnv
    );

    await handleStudyComponentAsync(
      {
        application_id: "app-1",
        data: { custom_id: "study:rank" },
        guild_id: "guild-1",
        id: "int-4",
        member: { user: { id: "user-1" } },
        token: "tok-4",
        type: 3
      },
      baseEnv
    );

    expect(replies).toHaveLength(2);
    expect(replies[0]).toContain("u-top");
    expect(replies[0]).toContain("1 ชม. 30 นาที");
    expect(replies[1]).toContain("u-top");
  });
});
