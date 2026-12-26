import type { WorkerEnv } from "../env.js";
import { sendChannelMessage } from "./discordRest.js";
import { createSupabaseClient } from "./supabaseClient.js";
import type { GuildVerificationSettings } from "./verificationService.js";

export function getBangkokWeekKey(now: Date = new Date()): { isMonday: boolean; weekKey: string } {
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const isMonday = bkk.getUTCDay() === 1;
  // Monday-based date key in Asia/Bangkok
  const dateKey = bkk.toISOString().slice(0, 10);
  return { isMonday, weekKey: dateKey };
}

export async function runWeeklyDigestCron(
  env: WorkerEnv,
  now: Date = new Date()
): Promise<{ sentCount: number }> {
  const botToken = env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return { sentCount: 0 };
  }

  const { isMonday, weekKey } = getBangkokWeekKey(now);
  if (!isMonday) {
    return { sentCount: 0 };
  }

  const supabase = createSupabaseClient(env);
  let guilds: GuildVerificationSettings[] = [];
  try {
    guilds = await supabase.request<GuildVerificationSettings[]>(
      "guild_settings?weekly_digest_channel_id=not.is.null"
    );
  } catch {
    return { sentCount: 0 };
  }

  const sinceIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  let sentCount = 0;

  for (const guild of guilds) {
    if (!guild.weekly_digest_channel_id || guild.last_weekly_digest_week === weekKey) {
      continue;
    }

    try {
      const [verifications, logs, tickets] = await Promise.all([
        supabase.request<Array<{ faculty_code: string | null; status: string; user_type: string }>>(
          `verifications?guild_id=eq.${encodeURIComponent(guild.guild_id)}&created_at=gte.${encodeURIComponent(sinceIso)}&limit=1000`
        ),
        supabase.request<Array<{ matched_faq_id: string | null; user_question: string }>>(
          `question_logs?discord_guild_id=eq.${encodeURIComponent(guild.guild_id)}&created_at=gte.${encodeURIComponent(sinceIso)}&limit=1000`
        ),
        supabase.request<Array<{ status: string }>>(
          `tickets?guild_id=eq.${encodeURIComponent(guild.guild_id)}&created_at=gte.${encodeURIComponent(sinceIso)}&limit=500`
        )
      ]);

      const approvedDek = verifications.filter(
        (row) => row.status === "approved" && row.user_type === "dek_cmu"
      ).length;
      const approvedOut = verifications.filter(
        (row) => row.status === "approved" && row.user_type === "outsider"
      ).length;
      const pending = verifications.filter((row) => row.status === "pending").length;

      const facultyCounts = new Map<string, number>();
      for (const row of verifications) {
        if (row.status === "approved" && row.faculty_code) {
          facultyCounts.set(row.faculty_code, (facultyCounts.get(row.faculty_code) ?? 0) + 1);
        }
      }
      const topFaculties = Array.from(facultyCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([code, count]) => `\`${code}\` (${count})`)
        .join(", ");

      const unanswered = logs.filter((log) => !log.matched_faq_id);
      const topUnanswered = unanswered
        .slice(0, 3)
        .map((log) => `• ${log.user_question.slice(0, 60)}`)
        .join("\n");

      const openTickets = tickets.filter((ticket) => ticket.status === "open").length;

      await sendChannelMessage({
        botToken,
        channelId: guild.weekly_digest_channel_id,
        payload: {
          embeds: [
            {
              color: 0x7c3aed,
              description: `สรุปภาพรวม 7 วันล่าสุด (ประจำวันจันทร์ที่ ${weekKey})`,
              fields: [
                {
                  inline: true,
                  name: "✅ ยืนยันตัวตนใหม่",
                  value: `Dek CMU: **${approvedDek}**\nOutsider: **${approvedOut}**\nรอตรวจ: **${pending}**`
                },
                {
                  inline: true,
                  name: "🤖 คำถาม `/ask`",
                  value: `ทั้งหมด: **${logs.length}**\nตอบไม่ได้: **${unanswered.length}**`
                },
                {
                  inline: true,
                  name: "🎫 Ticket",
                  value: `ใหม่: **${tickets.length}**\nเปิดค้าง: **${openTickets}**`
                },
                {
                  name: "🏛️ คณะที่มาใหม่สูงสุด",
                  value: topFaculties || "-"
                },
                {
                  name: "❓ ตัวอย่างคำถามที่บอทยังตอบไม่ได้",
                  value: topUnanswered || "ไม่มีคำถามตกหล่นในสัปดาห์นี้ 🎉"
                }
              ],
              timestamp: now.toISOString(),
              title: "📊 รายงานสุขภาพเซิร์ฟเวอร์ประจำสัปดาห์ (Hello CMU)"
            }
          ]
        }
      });

      await supabase.request(`guild_settings?guild_id=eq.${encodeURIComponent(guild.guild_id)}`, {
        body: JSON.stringify({
          last_weekly_digest_week: weekKey,
          updated_at: now.toISOString()
        }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });

      sentCount += 1;
    } catch (error) {
      console.error("Failed to send weekly digest", {
        error: error instanceof Error ? error.message : String(error),
        guildId: guild.guild_id
      });
    }
  }

  return { sentCount };
}
