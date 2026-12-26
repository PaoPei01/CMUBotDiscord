import type { Client } from "discord.js";
import { describe, expect, it, vi } from "vitest";
import {
  computeNextStudyTransition,
  createSupabaseStudyTimerStore,
  pollDueStudySessions,
  type StudySessionRow,
  type StudyTimerStore
} from "../src/services/studyTimerPoller.js";

const baseSession: StudySessionRow = {
  break_minutes: 5,
  channel_id: "vc-study-1",
  ends_at: "2026-12-26T12:25:00.000Z",
  focus_minutes: 25,
  guild_id: "guild-1",
  host_user_id: "host-1",
  id: "study-1",
  message_id: "msg-1",
  participant_ids: ["host-1", "user-2"],
  phase: "focus",
  round_number: 1,
  status: "running",
  topic: "Final"
};

describe("studyTimerPoller", () => {
  const nowMs = Date.parse("2026-12-26T12:25:10.000Z");

  it("transitions focus -> break -> next focus -> completed after round 4", () => {
    const toBreak = computeNextStudyTransition(baseSession, nowMs);
    expect(toBreak.nextPhase).toBe("break");
    expect(toBreak.nextRound).toBe(1);
    expect(toBreak.nextStatus).toBe("running");
    expect(toBreak.alertMessage).toContain("<@host-1>");
    expect(toBreak.alertMessage).toContain("<@user-2>");

    const toNextFocus = computeNextStudyTransition(
      { ...baseSession, phase: "break", round_number: 1 },
      nowMs
    );
    expect(toNextFocus.nextPhase).toBe("focus");
    expect(toNextFocus.nextRound).toBe(2);
    expect(toNextFocus.nextStatus).toBe("running");

    const toDone = computeNextStudyTransition(
      { ...baseSession, phase: "break", round_number: 4 },
      nowMs
    );
    expect(toDone.nextStatus).toBe("completed");
    expect(toDone.alertMessage).toContain("4 รอบ");
  });

  it("skips notification when optimistic lock fails (already claimed)", async () => {
    const send = vi.fn();
    const mockClient = {
      channels: { fetch: vi.fn().mockResolvedValue({ isTextBased: () => true, send }) }
    } as unknown as Client;
    const store: StudyTimerStore = {
      claimAndTransition: vi.fn().mockResolvedValue(false),
      listDueSessions: vi.fn().mockResolvedValue([baseSession])
    };
    const logger = { error: vi.fn(), info: vi.fn(), warn: vi.fn() };

    const res = await pollDueStudySessions({ client: mockClient, logger, nowMs, store });
    expect(res).toEqual({ notifiedCount: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("edits original card and sends notification when claimed", async () => {
    const send = vi.fn().mockResolvedValue({ id: "alert-1" });
    const edit = vi.fn().mockResolvedValue({ id: "msg-1" });
    const mockClient = {
      channels: {
        fetch: vi.fn().mockResolvedValue({
          isTextBased: () => true,
          messages: { fetch: vi.fn().mockResolvedValue({ edit }) },
          send
        })
      }
    } as unknown as Client;
    const recordCompletedFocusRound = vi.fn().mockResolvedValue(undefined);
    const store: StudyTimerStore = {
      claimAndTransition: vi.fn().mockResolvedValue(true),
      listDueSessions: vi.fn().mockResolvedValue([baseSession]),
      recordCompletedFocusRound
    };
    const logger = { error: vi.fn(), info: vi.fn(), warn: vi.fn() };

    const res = await pollDueStudySessions({ client: mockClient, logger, nowMs, store });
    expect(res).toEqual({ notifiedCount: 1 });
    expect(recordCompletedFocusRound).toHaveBeenCalledWith("guild-1", ["host-1", "user-2"], 25);
    expect(edit).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]?.content).toContain("พักสายตา");
  });

  it("does not award study stats when a break phase finishes", async () => {
    const send = vi.fn().mockResolvedValue({ id: "alert-2" });
    const mockClient = {
      channels: { fetch: vi.fn().mockResolvedValue({ isTextBased: () => true, send }) }
    } as unknown as Client;
    const recordCompletedFocusRound = vi.fn().mockResolvedValue(undefined);
    const store: StudyTimerStore = {
      claimAndTransition: vi.fn().mockResolvedValue(true),
      listDueSessions: vi.fn().mockResolvedValue([{ ...baseSession, message_id: null, phase: "break" }]),
      recordCompletedFocusRound
    };
    const logger = { error: vi.fn(), info: vi.fn(), warn: vi.fn() };

    const res = await pollDueStudySessions({ client: mockClient, logger, nowMs, store });
    expect(res).toEqual({ notifiedCount: 1 });
    expect(recordCompletedFocusRound).not.toHaveBeenCalled();
  });

  it("calls increment_study_stats RPC atomically", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    const store = createSupabaseStudyTimerStore({
      serviceRoleKey: "svc",
      supabaseUrl: "https://example.supabase.co"
    });
    await store.recordCompletedFocusRound!("guild-1", ["u1", "u2", "u1"], 25);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://example.supabase.co/rest/v1/rpc/increment_study_stats");
    expect(JSON.parse(String(init.body))).toEqual({
      p_guild_id: "guild-1",
      p_minutes: 25,
      p_user_ids: ["u1", "u2"]
    });
    vi.unstubAllGlobals();
  });
});
