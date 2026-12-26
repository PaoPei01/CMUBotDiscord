import type { Client } from "discord.js";

export type StudyPhase = "focus" | "break";
export type StudyStatus = "running" | "completed" | "cancelled";

export const STUDY_MAX_ROUNDS = 4;
export const STUDY_POLL_INTERVAL_MS = 30_000;

export type StudySessionRow = {
  break_minutes: number;
  channel_id: string;
  ends_at: string;
  focus_minutes: number;
  guild_id: string;
  host_user_id: string;
  id: string;
  message_id: string | null;
  participant_ids: string[];
  phase: StudyPhase;
  round_number: number;
  status: StudyStatus;
  topic: string | null;
};

export type StudyTransitionResult = {
  alertMessage: string;
  nextEndsAt: string;
  nextPhase: StudyPhase;
  nextRound: number;
  nextStatus: StudyStatus;
};

export type StudyTimerLogger = {
  error: (obj: Record<string, unknown>, msg: string) => void;
  info: (obj: Record<string, unknown>, msg: string) => void;
  warn: (obj: Record<string, unknown>, msg: string) => void;
};

export type StudyTimerStore = {
  claimAndTransition: (
    session: StudySessionRow,
    transition: StudyTransitionResult
  ) => Promise<boolean>;
  listDueSessions: (nowIso: string) => Promise<StudySessionRow[]>;
  recordCompletedFocusRound?: (
    guildId: string,
    participantIds: string[],
    focusMinutes: number
  ) => Promise<void>;
};

export function computeNextStudyTransition(
  session: StudySessionRow,
  nowMs: number = Date.now()
): StudyTransitionResult {
  const participants =
    session.participant_ids.length > 0 ? session.participant_ids : [session.host_user_id];
  const mentions = participants.map((id) => `<@${id}>`).join(" ");
  const topicSuffix = session.topic?.trim() ? ` (${session.topic.trim()})` : "";

  if (session.phase === "focus") {
    return {
      alertMessage: `☕ หมดเวลาโฟกัสรอบที่ **${session.round_number}/${STUDY_MAX_ROUNDS}**${topicSuffix} แล้วครับ! พักสายตา **${session.break_minutes} นาที** นะครับ ${mentions}`,
      nextEndsAt: new Date(nowMs + session.break_minutes * 60 * 1000).toISOString(),
      nextPhase: "break",
      nextRound: session.round_number,
      nextStatus: "running"
    };
  }

  if (session.round_number < STUDY_MAX_ROUNDS) {
    const nextRound = session.round_number + 1;
    return {
      alertMessage: `🍅 หมดเวลาพักแล้วครับ! เริ่มโฟกัสรอบที่ **${nextRound}/${STUDY_MAX_ROUNDS}** (**${session.focus_minutes} นาที**)${topicSuffix} กันต่อเลย ${mentions}`,
      nextEndsAt: new Date(nowMs + session.focus_minutes * 60 * 1000).toISOString(),
      nextPhase: "focus",
      nextRound,
      nextStatus: "running"
    };
  }

  return {
    alertMessage: `🎉 ครบ **${STUDY_MAX_ROUNDS} รอบ**${topicSuffix} แล้วครับ! จบเซสชันอ่านหนังสือ เก่งมากทุกคนเลย ${mentions}`,
    nextEndsAt: session.ends_at,
    nextPhase: session.phase,
    nextRound: session.round_number,
    nextStatus: "completed"
  };
}

function buildUpdatedEmbedPayload(session: StudySessionRow, transition: StudyTransitionResult) {
  const participants =
    session.participant_ids.length > 0 ? session.participant_ids : [session.host_user_id];
  const isFinished = transition.nextStatus !== "running";
  const endsUnix = Math.floor(Date.parse(transition.nextEndsAt) / 1000);

  return {
    components: [
      {
        components: [
          {
            custom_id: `study:join:${session.id}`,
            disabled: isFinished,
            label: "📖 ร่วมอ่านด้วย",
            style: isFinished ? 2 : 1,
            type: 2
          },
          {
            custom_id: `study:next:${session.id}`,
            disabled: isFinished,
            label: "⏭️ สลับรอบ",
            style: 2,
            type: 2
          },
          {
            custom_id: `study:stop:${session.id}`,
            disabled: isFinished,
            label: "🛑 จบเซสชัน",
            style: 4,
            type: 2
          },
          {
            custom_id: "study:rank",
            disabled: false,
            label: "🏆 อันดับอ่านหนังสือ",
            style: 2,
            type: 2
          }
        ],
        type: 1
      }
    ],
    embeds: [
      {
        color: isFinished ? 0x64748b : transition.nextPhase === "focus" ? 0x7c3aed : 0x10b981,
        description: isFinished
          ? "อ่านครบแล้ว พักสายตา ดื่มน้ำ และพักผ่อนให้เต็มที่นะครับ!"
          : transition.nextPhase === "focus"
            ? `โฟกัส **${session.focus_minutes} นาที** (พัก ${session.break_minutes} นาที) — เมื่อครบเวลาบอทจะแท็กเตือนในห้องนี้ครับ`
            : `พักยืดเส้นยืดสาย **${session.break_minutes} นาที** — ครบเวลาแล้วกลับมาลุยรอบถัดไปกันครับ!`,
        fields: [
          { inline: true, name: "หัวข้อ", value: session.topic?.trim() || "อ่านหนังสือ / ทำงานทั่วไป" },
          {
            inline: true,
            name: isFinished ? "สถานะ" : "หมดเวลารอบนี้",
            value: isFinished ? "จบแล้ว" : Number.isFinite(endsUnix) ? `<t:${endsUnix}:R>` : "-"
          },
          { inline: true, name: "ผู้สร้างห้อง", value: `<@${session.host_user_id}>` },
          {
            inline: false,
            name: `ผู้ร่วมอ่าน (${participants.length} คน)`,
            value: participants.map((id) => `<@${id}>`).join(", ")
          }
        ],
        footer: {
          text: "Hello CMU • Pomodoro Study Timer (ใช้ /study ในห้องเสียง Study หรือห้องแชทได้)"
        },
        title: isFinished
          ? "✅ จบเซสชันอ่านหนังสือแล้ว"
          : transition.nextPhase === "focus"
            ? `🍅 โหมดโฟกัส รอบที่ ${transition.nextRound}/${STUDY_MAX_ROUNDS}`
            : `☕ เวลาพักผ่อน รอบที่ ${transition.nextRound}/${STUDY_MAX_ROUNDS}`
      }
    ]
  };
}

export async function pollDueStudySessions({
  client,
  logger,
  nowMs = Date.now(),
  store
}: {
  client: Client;
  logger: StudyTimerLogger;
  nowMs?: number;
  store: StudyTimerStore;
}): Promise<{ notifiedCount: number }> {
  const due = await store.listDueSessions(new Date(nowMs).toISOString());
  let notifiedCount = 0;

  for (const session of due) {
    const transition = computeNextStudyTransition(session, nowMs);
    const claimed = await store.claimAndTransition(session, transition);
    if (!claimed) {
      continue;
    }

    if (session.phase === "focus" && store.recordCompletedFocusRound) {
      const participants =
        session.participant_ids.length > 0 ? session.participant_ids : [session.host_user_id];
      try {
        await store.recordCompletedFocusRound(
          session.guild_id,
          participants,
          session.focus_minutes
        );
      } catch (statsError) {
        logger.warn(
          {
            error: statsError instanceof Error ? statsError.message : String(statsError),
            guildId: session.guild_id,
            sessionId: session.id
          },
          "Failed to record study stats"
        );
      }
    }

    try {
      const channel = await client.channels.fetch(session.channel_id);
      if (!channel || !channel.isTextBased() || !("send" in channel)) {
        logger.warn({ channelId: session.channel_id, sessionId: session.id }, "Study timer channel not sendable");
        continue;
      }

      if (session.message_id && "messages" in channel) {
        try {
          const original = await channel.messages.fetch(session.message_id);
          await original.edit(buildUpdatedEmbedPayload(session, transition) as never);
        } catch {
          // Original card may be deleted; still send the timer notification.
        }
      }

      await channel.send({ content: transition.alertMessage });
      notifiedCount += 1;
    } catch (error) {
      logger.warn(
        { channelId: session.channel_id, error: error instanceof Error ? error.message : String(error), sessionId: session.id },
        "Failed to deliver study timer alert"
      );
    }
  }

  return { notifiedCount };
}

export function createSupabaseStudyTimerStore({
  serviceRoleKey,
  supabaseUrl
}: {
  serviceRoleKey: string;
  supabaseUrl: string;
}): StudyTimerStore {
  const baseUrl = supabaseUrl.replace(/\/$/u, "");
  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json"
  };

  return {
    async listDueSessions(nowIso: string): Promise<StudySessionRow[]> {
      const res = await fetch(
        `${baseUrl}/rest/v1/study_sessions?status=eq.running&ends_at=lte.${encodeURIComponent(nowIso)}&order=ends_at.asc&limit=10`,
        { headers, method: "GET" }
      );
      if (!res.ok) {
        throw new Error(`Failed to list due study sessions (${res.status})`);
      }
      return (await res.json()) as StudySessionRow[];
    },

    async claimAndTransition(
      session: StudySessionRow,
      transition: StudyTransitionResult
    ): Promise<boolean> {
      const res = await fetch(
        `${baseUrl}/rest/v1/study_sessions?id=eq.${encodeURIComponent(session.id)}&status=eq.running&ends_at=eq.${encodeURIComponent(session.ends_at)}`,
        {
          body: JSON.stringify({
            ends_at: transition.nextEndsAt,
            phase: transition.nextPhase,
            round_number: transition.nextRound,
            status: transition.nextStatus
          }),
          headers: {
            ...headers,
            Prefer: "return=representation"
          },
          method: "PATCH"
        }
      );
      if (!res.ok) {
        throw new Error(`Failed to transition study session ${session.id} (${res.status})`);
      }
      const rows = (await res.json()) as Array<{ id: string }>;
      return rows.length > 0;
    },

    async recordCompletedFocusRound(
      guildId: string,
      participantIds: string[],
      focusMinutes: number
    ): Promise<void> {
      const uniqueIds = Array.from(new Set(participantIds.filter((id) => id.trim().length > 0)));
      if (uniqueIds.length === 0 || focusMinutes <= 0) {
        return;
      }

      const idList = uniqueIds.map((id) => encodeURIComponent(id)).join(",");
      const existingRes = await fetch(
        `${baseUrl}/rest/v1/study_stats?guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=in.(${idList})&select=discord_user_id,total_minutes,completed_rounds`,
        { headers, method: "GET" }
      );
      if (!existingRes.ok) {
        throw new Error(`Failed to fetch existing study stats (${existingRes.status})`);
      }

      const existingRows = (await existingRes.json()) as Array<{
        completed_rounds: number;
        discord_user_id: string;
        total_minutes: number;
      }>;
      const existingMap = new Map(existingRows.map((row) => [row.discord_user_id, row]));
      const nowIso = new Date().toISOString();

      const upsertPayload = uniqueIds.map((userId) => {
        const prev = existingMap.get(userId);
        return {
          completed_rounds: (prev?.completed_rounds ?? 0) + 1,
          discord_user_id: userId,
          guild_id: guildId,
          last_studied_at: nowIso,
          total_minutes: (prev?.total_minutes ?? 0) + focusMinutes,
          updated_at: nowIso
        };
      });

      const upsertRes = await fetch(
        `${baseUrl}/rest/v1/study_stats?on_conflict=guild_id,discord_user_id`,
        {
          body: JSON.stringify(upsertPayload),
          headers: {
            ...headers,
            Prefer: "resolution=merge-duplicates,return=minimal"
          },
          method: "POST"
        }
      );
      if (!upsertRes.ok) {
        throw new Error(`Failed to upsert study stats (${upsertRes.status})`);
      }
    }
  };
}

export function startStudyTimerPoller({
  client,
  intervalMs = STUDY_POLL_INTERVAL_MS,
  logger,
  store
}: {
  client: Client;
  intervalMs?: number;
  logger: StudyTimerLogger;
  store: StudyTimerStore;
}): NodeJS.Timeout {
  let inFlight = false;
  const timer = setInterval(() => {
    if (inFlight || !client.isReady()) {
      return;
    }
    inFlight = true;
    void pollDueStudySessions({ client, logger, store })
      .catch((error) => {
        logger.error(
          { error: error instanceof Error ? error.message : String(error) },
          "Study timer poller tick failed"
        );
      })
      .finally(() => {
        inFlight = false;
      });
  }, intervalMs);

  timer.unref();
  logger.info({ intervalMs }, "Study timer poller started");
  return timer;
}
