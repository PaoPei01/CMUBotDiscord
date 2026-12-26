import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse } from "../discord/respond.js";
import type { DiscordInteraction } from "../discord/types.js";
import {
  buildCalendarEmbed,
  listUpcomingAcademicEvents
} from "../services/calendarService.js";
import { attachEphemeralHint } from "../services/channelGuard.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

export async function handleCalendarCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  ephemeralHint?: string
): Promise<void> {
  const guildId = interaction.guild_id;
  if (!guildId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำสั่งนี้ต้องใช้งานภายในเซิร์ฟเวอร์เท่านั้นครับ" },
      token: interaction.token
    });
    return;
  }

  try {
    const supabase = createSupabaseClient(env);
    const events = await listUpcomingAcademicEvents(supabase, guildId);
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: attachEphemeralHint(
        {
          components: [
            {
              components: [
                {
                  label: "📅 จัดตารางเตือนด้วย PaoLekha",
                  style: 5,
                  type: 2,
                  url: "https://paolekha.salapaostudio.com?ref=hellocmu_calendar"
                },
                {
                  label: "📚 หาชีทเตรียมสอบที่ PaoLearn",
                  style: 5,
                  type: 2,
                  url: "https://paolearn.salapaostudio.com?ref=hellocmu_calendar"
                }
              ],
              type: 1
            }
          ],
          embeds: [buildCalendarEmbed(events)]
        },
        ephemeralHint
      ),
      token: interaction.token
    });
  } catch (error) {
    console.error("calendar command error", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content:
          "ℹ️ ระบบปฏิทินการศึกษา มช. ยังไม่ได้เปิดใช้งานฐานข้อมูล (`academic_events`) กรุณาให้แอดมินรัน SQL Migration ล่าสุดครับ"
      },
      token: interaction.token
    });
  }
}
