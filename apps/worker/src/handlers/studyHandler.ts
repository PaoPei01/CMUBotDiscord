import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse } from "../discord/respond.js";
import type {
  DiscordActionRowComponent,
  DiscordEmbed,
  DiscordInteraction,
  DiscordWebhookPayload
} from "../discord/types.js";
import { editChannelMessage } from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

export type StudyPhase = "focus" | "break";
export type StudyStatus = "running" | "completed" | "cancelled";

export type StudySessionRow = {
  break_minutes: number;
  channel_id: string;
  created_at?: string;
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

export type StudyStatRow = {
  completed_rounds: number;
  discord_user_id: string;
  guild_id: string;
  last_studied_at?: string;
  total_minutes: number;
};

export const STUDY_MAX_ROUNDS = 4;

const ADMINISTRATOR_BIT = 0x8n;

export const STUDY_PRESETS: Record<string, { breakMinutes: number; focusMinutes: number }> = {
  "15_5": { breakMinutes: 5, focusMinutes: 15 },
  "25_5": { breakMinutes: 5, focusMinutes: 25 },
  "45_15": { breakMinutes: 15, focusMinutes: 45 },
  "50_10": { breakMinutes: 10, focusMinutes: 50 }
};

export function parseStudyPreset(raw: unknown): { breakMinutes: number; focusMinutes: number } {
  if (typeof raw === "string" && raw in STUDY_PRESETS) {
    return STUDY_PRESETS[raw]!;
  }
  return STUDY_PRESETS["25_5"]!;
}

function hasAdminBit(interaction: DiscordInteraction): boolean {
  const raw = interaction.member?.permissions;
  if (!raw) {
    return false;
  }
  try {
    return (BigInt(raw) & ADMINISTRATOR_BIT) === ADMINISTRATOR_BIT;
  } catch {
    return false;
  }
}

function getUserId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

function getOption(interaction: DiscordInteraction, name: string): string | number | boolean | undefined {
  return interaction.data?.options?.find((opt) => opt.name === name)?.value;
}

export function formatStudyDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours > 0 && mins > 0) {
    return `${hours} ชม. ${mins} นาที`;
  }
  if (hours > 0) {
    return `${hours} ชม.`;
  }
  return `${mins} นาที`;
}

export function buildStudyRankEmbed(rows: StudyStatRow[]): DiscordEmbed {
  const medals = ["🥇", "🥈", "🥉"];
  const description =
    rows.length === 0
      ? "ยังไม่มีสถิติการอ่านหนังสือในเซิร์ฟเวอร์นี้ครับ\nใช้ `/study` เพื่อเริ่มจับเวลาโฟกัส — เมื่อครบแต่ละรอบระบบจะสะสมเวลาให้อัตโนมัติ!"
      : rows
          .map((row, idx) => {
            const prefix = medals[idx] ?? `**${idx + 1}.**`;
            return `${prefix} <@${row.discord_user_id}> — **${formatStudyDuration(row.total_minutes)}** (${row.completed_rounds} รอบ)`;
          })
          .join("\n");

  return {
    color: 0xf59e0b,
    description,
    fields: [],
    footer: {
      text: "Hello CMU • นับเฉพาะรอบโฟกัสที่ครบเวลาอัตโนมัติ (กันปั๊มแต้ม)"
    },
    title: "🏆 อันดับนักอ่านยอดเยี่ยม (Study Leaderboard Top 10)"
  };
}

export async function handleStudyRankAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const guildId = interaction.guild_id;
  if (!guildId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ดูอันดับได้เฉพาะภายในเซิร์ฟเวอร์เท่านั้นครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);
  try {
    const rows = await supabase.request<StudyStatRow[]>(
      `study_stats?guild_id=eq.${encodeURIComponent(guildId)}&order=total_minutes.desc,completed_rounds.desc&limit=10`
    );
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { embeds: [buildStudyRankEmbed(rows)] },
      token: interaction.token
    });
  } catch (error) {
    console.error("Study rank query failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "❌ โหลดอันดับการอ่านหนังสือไม่สำเร็จ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

function formatParticipantsValue(participantIds: string[], maxLen = 900): string {
  const rendered: string[] = [];
  let length = 0;
  for (let i = 0; i < participantIds.length; i += 1) {
    const token = `<@${participantIds[i]}>`;
    const added = rendered.length === 0 ? token.length : token.length + 2;
    if (length + added > maxLen) {
      const remaining = participantIds.length - i;
      rendered.push(`… และอีก ${remaining} คน`);
      break;
    }
    rendered.push(token);
    length += added;
  }
  return rendered.join(", ");
}

export function buildStudyMessagePayload(session: StudySessionRow): DiscordWebhookPayload {
  const participants =
    session.participant_ids.length > 0 ? session.participant_ids : [session.host_user_id];
  const isFinished = session.status !== "running";
  const endsUnix = Math.floor(Date.parse(session.ends_at) / 1000);

  const title = isFinished
    ? "✅ จบเซสชันอ่านหนังสือแล้ว"
    : session.phase === "focus"
      ? `🍅 โหมดโฟกัส รอบที่ ${session.round_number}/${STUDY_MAX_ROUNDS}`
      : `☕ เวลาพักผ่อน รอบที่ ${session.round_number}/${STUDY_MAX_ROUNDS}`;

  const color = isFinished ? 0x64748b : session.phase === "focus" ? 0x7c3aed : 0x10b981;

  const description = isFinished
    ? `อ่านครบแล้ว พักสายตา ดื่มน้ำ และพักผ่อนให้เต็มที่นะครับ!`
    : session.phase === "focus"
      ? `โฟกัส **${session.focus_minutes} นาที** (พัก ${session.break_minutes} นาที) — เมื่อครบเวลาบอทจะแท็กเตือนในห้องนี้ครับ`
      : `พักยืดเส้นยืดสาย **${session.break_minutes} นาที** — ครบเวลาแล้วกลับมาลุยรอบถัดไปกันครับ!`;

  const embed: DiscordEmbed = {
    color,
    description,
    fields: [
      { inline: true, name: "หัวข้อ", value: session.topic?.trim() || "อ่านหนังสือ / ทำงานทั่วไป" },
      {
        inline: true,
        name: isFinished ? "สถานะ" : "หมดเวลารอบนี้",
        value: isFinished
          ? "จบแล้ว"
          : Number.isFinite(endsUnix)
            ? `<t:${endsUnix}:R>`
            : "-"
      },
      { inline: true, name: "ผู้สร้างห้อง", value: `<@${session.host_user_id}>` },
      {
        inline: false,
        name: `ผู้ร่วมอ่าน (${participants.length} คน)`,
        value: formatParticipantsValue(participants)
      }
    ],
    footer: { text: "Hello CMU • Pomodoro Study Timer (ใช้ /study ในห้องเสียง Study หรือห้องแชทได้)" },
    title
  };

  const components: DiscordActionRowComponent[] = [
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
  ];

  return { components, embeds: [embed] };
}

export async function handleStudyCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  nowMs: number = Date.now()
): Promise<void> {
  const guildId = interaction.guild_id;
  const channelId = interaction.channel_id;
  const hostUserId = getUserId(interaction);

  if (!guildId || !channelId || !hostUserId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำสั่ง `/study` ต้องใช้งานภายในเซิร์ฟเวอร์เท่านั้นครับ" },
      token: interaction.token
    });
    return;
  }

  if (getOption(interaction, "mode") === "rank") {
    await handleStudyRankAsync(interaction, env);
    return;
  }

  const supabase = createSupabaseClient(env);
  const preset = parseStudyPreset(getOption(interaction, "preset"));
  const rawTopic = String(getOption(interaction, "topic") ?? "").trim();
  const topic = rawTopic ? rawTopic.slice(0, 100) : null;

  try {
    const nowIso = new Date(nowMs).toISOString();
    const activeRows = await supabase.request<StudySessionRow[]>(
      `study_sessions?guild_id=eq.${encodeURIComponent(guildId)}&channel_id=eq.${encodeURIComponent(channelId)}&status=eq.running&ends_at=gt.${encodeURIComponent(nowIso)}&limit=1`
    );
    if (activeRows.length > 0) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content:
            "⏱️ ห้องนี้มีเซสชันอ่านหนังสือกำลังเดินอยู่แล้วครับ กดปุ่ม **📖 ร่วมอ่านด้วย** บนการ์ดด้านบนได้เลย หรือให้เจ้าของเซสชันกดจบก่อนเริ่มรอบใหม่นะครับ"
        },
        token: interaction.token
      });
      return;
    }

    const endsAt = new Date(nowMs + preset.focusMinutes * 60 * 1000).toISOString();
    const inserted = await supabase.request<StudySessionRow[]>("study_sessions", {
      body: JSON.stringify({
        break_minutes: preset.breakMinutes,
        channel_id: channelId,
        ends_at: endsAt,
        focus_minutes: preset.focusMinutes,
        guild_id: guildId,
        host_user_id: hostUserId,
        participant_ids: [hostUserId],
        phase: "focus",
        round_number: 1,
        status: "running",
        topic
      }),
      headers: { Prefer: "return=representation" },
      method: "POST"
    });
    const session = inserted[0];
    if (!session) {
      throw new Error("Failed to insert study session");
    }

    const message = await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: buildStudyMessagePayload(session),
      token: interaction.token
    });

    if (message.id) {
      await supabase.request(`study_sessions?id=eq.${encodeURIComponent(session.id)}`, {
        body: JSON.stringify({ message_id: message.id }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
    }
  } catch (error) {
    console.error("Study command failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "❌ เริ่มตัวจับเวลาอ่านหนังสือไม่สำเร็จ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export async function handleStudyComponentAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  nowMs: number = Date.now()
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const userId = getUserId(interaction);
  const parts = customId.split(":");
  const action = parts[1];
  const sessionId = parts[2];

  if (action === "rank") {
    await handleStudyRankAsync(interaction, env);
    return;
  }

  if (!userId || !sessionId || (action !== "join" && action !== "next" && action !== "stop")) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำขอไม่ถูกต้องครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);

  try {
    const rows = await supabase.request<StudySessionRow[]>(
      `study_sessions?id=eq.${encodeURIComponent(sessionId)}&limit=1`
    );
    const session = rows[0];
    if (!session) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "ไม่พบเซสชันอ่านหนังสือนี้แล้วครับ" },
        token: interaction.token
      });
      return;
    }

    if (session.status !== "running") {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "เซสชันนี้จบไปแล้วครับ ใช้ `/study` เพื่อเริ่มรอบใหม่ได้เลย" },
        token: interaction.token
      });
      return;
    }

    if (action === "join") {
      const current =
        session.participant_ids.length > 0 ? [...session.participant_ids] : [session.host_user_id];
      let nextParticipants: string[];
      let replyText: string;

      if (current.includes(userId)) {
        if (userId === session.host_user_id) {
          await editOriginalInteractionResponse({
            applicationId: interaction.application_id,
            payload: { content: "คุณเป็นผู้สร้างห้องครับ — หากต้องการออกให้กดปุ่ม **🛑 จบเซสชัน** นะครับ" },
            token: interaction.token
          });
          return;
        }
        nextParticipants = current.filter((id) => id !== userId);
        replyText = "👋 ออกจากรายชื่อผู้ร่วมอ่านแล้วครับ";
      } else {
        nextParticipants = [...current, userId];
        replyText = "📖 ลงชื่อร่วมอ่านเรียบร้อย! พอครบเวลาบอทจะแท็กเตือนในห้องนี้ครับ";
      }

      const updated: StudySessionRow = { ...session, participant_ids: nextParticipants };
      await supabase.request(`study_sessions?id=eq.${encodeURIComponent(session.id)}`, {
        body: JSON.stringify({ participant_ids: nextParticipants }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && session.message_id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: session.channel_id,
          messageId: session.message_id,
          payload: buildStudyMessagePayload(updated)
        });
      }
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: replyText },
        token: interaction.token
      });
      return;
    }

    if (session.host_user_id !== userId && !hasAdminBit(interaction)) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "ปุ่มนี้กดได้เฉพาะผู้สร้างเซสชันหรือแอดมินเท่านั้นครับ" },
        token: interaction.token
      });
      return;
    }

    if (action === "stop") {
      const updated: StudySessionRow = { ...session, status: "completed" };
      await supabase.request(`study_sessions?id=eq.${encodeURIComponent(session.id)}`, {
        body: JSON.stringify({ status: "completed" }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && session.message_id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: session.channel_id,
          messageId: session.message_id,
          payload: buildStudyMessagePayload(updated)
        });
      }
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "🛑 จบเซสชันอ่านหนังสือเรียบร้อย เก่งมากครับ!" },
        token: interaction.token
      });
      return;
    }

    // action === "next"
    let updated: StudySessionRow;
    let replyText: string;
    if (session.phase === "focus") {
      updated = {
        ...session,
        ends_at: new Date(nowMs + session.break_minutes * 60 * 1000).toISOString(),
        phase: "break"
      };
      replyText = `☕ สลับเป็นช่วงพักผ่อน **${session.break_minutes} นาที** แล้วครับ`;
    } else if (session.round_number < STUDY_MAX_ROUNDS) {
      const nextRound = session.round_number + 1;
      updated = {
        ...session,
        ends_at: new Date(nowMs + session.focus_minutes * 60 * 1000).toISOString(),
        phase: "focus",
        round_number: nextRound
      };
      replyText = `🍅 เริ่มโฟกัสรอบที่ **${nextRound}/${STUDY_MAX_ROUNDS}** (${session.focus_minutes} นาที) แล้วครับ`;
    } else {
      updated = { ...session, status: "completed" };
      replyText = "🎉 ครบ 4 รอบเรียบร้อย! จบเซสชันอ่านหนังสือแล้วครับ";
    }

    await supabase.request(`study_sessions?id=eq.${encodeURIComponent(session.id)}`, {
      body: JSON.stringify({
        ends_at: updated.ends_at,
        phase: updated.phase,
        round_number: updated.round_number,
        status: updated.status
      }),
      headers: { Prefer: "return=minimal" },
      method: "PATCH"
    });
    if (env.DISCORD_BOT_TOKEN && session.message_id) {
      await editChannelMessage({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: session.channel_id,
        messageId: session.message_id,
        payload: buildStudyMessagePayload(updated)
      });
    }
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: replyText },
      token: interaction.token
    });
  } catch (error) {
    console.error("Study component failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "❌ อัปเดตตัวจับเวลาไม่สำเร็จ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}
