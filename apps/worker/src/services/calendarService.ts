import type { DiscordEmbed } from "../discord/types.js";
import type { WorkerEnv } from "../env.js";
import { sendChannelMessage } from "./discordRest.js";
import { createSupabaseClient } from "./supabaseClient.js";
import type { GuildVerificationSettings } from "./verificationService.js";

export type AcademicEventRecord = {
  category: string;
  description: string | null;
  end_date: string | null;
  event_date: string;
  guild_id: string;
  id: string;
  is_active: boolean;
  last_notified_offset: number | null;
  notify_days_before: number[];
  source_url: string | null;
  title: string;
};

export function getBangkokDateString(now: Date = new Date()): string {
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return bkk.toISOString().slice(0, 10);
}

export function getDaysUntilDate(targetDateYmd: string, now: Date = new Date()): number {
  const todayStr = getBangkokDateString(now);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const targetMs = Date.parse(`${targetDateYmd.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(todayMs) || !Number.isFinite(targetMs)) {
    return -9999;
  }
  return Math.round((targetMs - todayMs) / (24 * 60 * 60 * 1000));
}

export function formatCountdownLabel(daysUntil: number): string {
  if (daysUntil === 0) {
    return "🔥 วันนี้!";
  }
  if (daysUntil === 1) {
    return "⏰ พรุ่งนี้";
  }
  if (daysUntil > 1) {
    return `อีก ${daysUntil} วัน`;
  }
  return "ผ่านไปแล้ว";
}

export function buildCalendarEmbed(
  events: AcademicEventRecord[],
  now: Date = new Date()
): DiscordEmbed {
  const sorted = [...events].sort((a, b) => a.event_date.localeCompare(b.event_date));
  const fields = sorted.slice(0, 10).map((event) => {
    const days = getDaysUntilDate(event.event_date, now);
    const dateRange = event.end_date ? `${event.event_date} – ${event.end_date}` : event.event_date;
    const descParts = [`📆 ${dateRange} • **${formatCountdownLabel(days)}**`];
    if (event.description?.trim()) {
      descParts.push(event.description.trim());
    }
    if (event.source_url?.trim()) {
      descParts.push(`[ดูประกาศทางการ](${event.source_url.trim()})`);
    }
    return {
      name: event.title,
      value: descParts.join("\n").slice(0, 1024)
    };
  });

  return {
    color: 0x7c3aed,
    description:
      fields.length > 0
        ? "กำหนดการสำคัญของมหาวิทยาลัยเชียงใหม่ที่กำลังจะมาถึงครับ:"
        : "ยังไม่มีกำหนดการสำคัญที่บันทึกไว้ในขณะนี้ สามารถติดตามประกาศล่าสุดหรือถามข้อมูลปฏิทินการศึกษาได้ด้วยคำสั่ง /ask ครับ",
    fields,
    title: "📅 ปฏิทินการศึกษา มช. ที่กำลังจะมาถึง"
  };
}

export async function listUpcomingAcademicEvents(
  supabase: ReturnType<typeof createSupabaseClient>,
  guildId: string,
  now: Date = new Date()
): Promise<AcademicEventRecord[]> {
  const today = getBangkokDateString(now);
  return supabase.request<AcademicEventRecord[]>(
    `academic_events?guild_id=eq.${encodeURIComponent(guildId)}&is_active=eq.true&event_date=gte.${today}&order=event_date.asc&limit=20`
  );
}

export async function runDailyCalendarReminderCron(
  env: WorkerEnv,
  now: Date = new Date()
): Promise<{ sentCount: number }> {
  const botToken = env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return { sentCount: 0 };
  }

  const supabase = createSupabaseClient(env);
  let guilds: GuildVerificationSettings[] = [];
  try {
    guilds = await supabase.request<GuildVerificationSettings[]>(
      "guild_settings?calendar_channel_id=not.is.null"
    );
  } catch {
    return { sentCount: 0 };
  }

  let sentCount = 0;

  for (const guild of guilds) {
    if (!guild.calendar_channel_id) {
      continue;
    }

    let events: AcademicEventRecord[] = [];
    try {
      events = await listUpcomingAcademicEvents(supabase, guild.guild_id, now);
    } catch {
      continue;
    }

    for (const event of events) {
      const daysUntil = getDaysUntilDate(event.event_date, now);
      const notifyOffsets = Array.isArray(event.notify_days_before)
        ? event.notify_days_before
        : [3, 1, 0];

      if (!notifyOffsets.includes(daysUntil) || event.last_notified_offset === daysUntil) {
        continue;
      }

      const color = daysUntil === 0 ? 0xef4444 : daysUntil === 1 ? 0xf59e0b : 0x7c3aed;
      const fields = [
        { inline: true, name: "วันที่", value: event.end_date ? `${event.event_date} – ${event.end_date}` : event.event_date },
        { inline: true, name: "นับถอยหลัง", value: formatCountdownLabel(daysUntil) }
      ];
      if (event.description?.trim()) {
        fields.push({ inline: false, name: "รายละเอียด", value: event.description.trim().slice(0, 500) });
      }
      if (event.source_url?.trim()) {
        fields.push({ inline: false, name: "ลิงก์อ้างอิง", value: event.source_url.trim() });
      }

      try {
        await sendChannelMessage({
          botToken,
          channelId: guild.calendar_channel_id,
          payload: {
            embeds: [
              {
                color,
                fields,
                timestamp: now.toISOString(),
                title: `📅 แจ้งเตือนกำหนดการ มช.: ${event.title}`
              }
            ]
          }
        });
        await supabase.request(`academic_events?id=eq.${encodeURIComponent(event.id)}`, {
          body: JSON.stringify({
            last_notified_offset: daysUntil,
            updated_at: now.toISOString()
          }),
          headers: { Prefer: "return=minimal" },
          method: "PATCH"
        });
        sentCount += 1;
      } catch (error) {
        console.error("Failed to send calendar reminder", {
          error: error instanceof Error ? error.message : String(error),
          eventId: event.id
        });
      }
    }
  }

  return { sentCount };
}
