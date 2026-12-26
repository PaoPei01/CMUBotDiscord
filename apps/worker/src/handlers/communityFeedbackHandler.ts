import type { WorkerEnv } from "../env.js";
import {
  editOriginalInteractionResponse,
  modalDiscordResponse
} from "../discord/respond.js";
import type { DiscordInteraction } from "../discord/types.js";
import { sendChannelMessage } from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import { getGuildSettings } from "../services/verificationService.js";

export type CommunityFeedbackCategory = "feature" | "bug" | "data" | "praise" | "other";

const CATEGORY_LABELS: Record<CommunityFeedbackCategory, string> = {
  bug: "🐛 แจ้งบัค / ปัญหาระบบ",
  data: "📝 แจ้งข้อมูลผิด / ล้าสมัย",
  feature: "💡 เสนอฟีเจอร์ใหม่",
  other: "💬 อื่น ๆ",
  praise: "💜 ติชม / ให้กำลังใจ"
};

const CATEGORY_COLORS: Record<CommunityFeedbackCategory, number> = {
  bug: 0xef4444,
  data: 0xf59e0b,
  feature: 0x7c3aed,
  other: 0x64748b,
  praise: 0x10b981
};

const CATEGORY_PREFILL: Record<CommunityFeedbackCategory, string> = {
  bug: "แจ้งบัค",
  data: "ข้อมูลผิด",
  feature: "เสนอฟีเจอร์",
  other: "อื่น ๆ",
  praise: "ติชม"
};

export function normalizeFeedbackCategory(raw: string): CommunityFeedbackCategory {
  const value = raw.trim().toLowerCase();
  if (!value) {
    return "other";
  }
  if (/(feature|ฟีเจอร์|เสนอ|เพิ่ม|ไอเดีย|idea)/u.test(value)) {
    return "feature";
  }
  if (/(bug|บัค|บั๊ก|พัง|error|ล่ม|ค้าง|ใช้ไม่ได้)/u.test(value)) {
    return "bug";
  }
  if (/(data|ข้อมูล|ผิด|ไม่อัปเดต|ล้าสมัย|ไม่ตรง)/u.test(value)) {
    return "data";
  }
  if (/(praise|ชม|ชอบ|ดี|ขอบคุณ|สุดยอด|love|great|good)/u.test(value)) {
    return "praise";
  }
  return "other";
}

export function parseOptionalRating(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^[1-5]$/u.test(trimmed)) {
    return null;
  }
  return Number.parseInt(trimmed, 10);
}

export function parseAnonymousFlag(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  return ["ใช่", "yes", "true", "1", "y", "ไม่ระบุ", "ไม่ระบุตัวตน", "anon", "anonymous"].includes(
    trimmed
  );
}

function getModalValue(interaction: DiscordInteraction, fieldId: string): string {
  for (const row of interaction.data?.components ?? []) {
    for (const component of row.components) {
      if (component.custom_id === fieldId) {
        return component.value?.trim() ?? "";
      }
    }
  }
  return "";
}

function getUserId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

export function buildFeedbackModalResponse(defaultCategory?: string): Response {
  const normalized =
    defaultCategory && defaultCategory.trim()
      ? normalizeFeedbackCategory(defaultCategory)
      : undefined;

  return modalDiscordResponse({
    components: [
      {
        components: [
          {
            custom_id: "category",
            label: "หมวดหมู่ (ไม่บังคับ)",
            max_length: 40,
            placeholder: "เสนอฟีเจอร์ / แจ้งบัค / ข้อมูลผิด / ติชม",
            required: false,
            style: 1,
            type: 4,
            ...(normalized ? { value: CATEGORY_PREFILL[normalized] } : {})
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "rating",
            label: "คะแนนความพึงพอใจ 1–5 (ไม่บังคับ)",
            max_length: 5,
            placeholder: "ใส่เลข 1 ถึง 5 เช่น 5",
            required: false,
            style: 1,
            type: 4
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "message",
            label: "รายละเอียดข้อเสนอแนะ / บัค / ติชม",
            max_length: 1000,
            min_length: 5,
            placeholder: "พิมพ์สิ่งที่อยากให้ปรับปรุงหรือเพิ่มได้เลยครับ...",
            required: true,
            style: 2,
            type: 4
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "anonymous",
            label: "ส่งแบบไม่ระบุตัวตนไหม? (พิมพ์ ใช่ หรือเว้นว่าง)",
            max_length: 20,
            placeholder: "เว้นว่าง = แสดงชื่อ / พิมพ์ ใช่ = ไม่ระบุตัวตน",
            required: false,
            style: 1,
            type: 4
          }
        ],
        type: 1
      }
    ],
    customId: "community_feedback:submit",
    title: "💡 ส่งฟีดแบค / เสนอแนะ (Hello CMU)"
  });
}

export async function handleCommunityFeedbackModalAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const guildId = interaction.guild_id ?? "1347892298624794727";
  const rawMessage = getModalValue(interaction, "message");
  if (rawMessage.length < 5) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "กรุณาพิมพ์รายละเอียดอย่างน้อย 5 ตัวอักษรครับ" },
      token: interaction.token
    });
    return;
  }

  const category = normalizeFeedbackCategory(getModalValue(interaction, "category"));
  const rating = parseOptionalRating(getModalValue(interaction, "rating"));
  const isAnonymous = parseAnonymousFlag(getModalValue(interaction, "anonymous"));
  const userId = isAnonymous ? null : getUserId(interaction);
  const message = rawMessage.slice(0, 1000);

  const supabase = createSupabaseClient(env);

  try {
    await supabase.request("community_feedback", {
      body: JSON.stringify({
        category,
        discord_user_id: userId,
        guild_id: guildId,
        is_anonymous: isAnonymous,
        message,
        rating,
        status: "new"
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });

    if (env.DISCORD_BOT_TOKEN) {
      try {
        const settings = await getGuildSettings(supabase, guildId);
        const logChannelId =
          settings?.ticket_log_channel_id?.trim() ||
          settings?.verify_review_channel_id?.trim() ||
          null;
        if (logChannelId) {
          const stars = rating ? "⭐".repeat(rating) + ` (${rating}/5)` : "-";
          await sendChannelMessage({
            botToken: env.DISCORD_BOT_TOKEN,
            channelId: logChannelId,
            payload: {
              embeds: [
                {
                  color: CATEGORY_COLORS[category],
                  description: message,
                  fields: [
                    { inline: true, name: "หมวดหมู่", value: CATEGORY_LABELS[category] },
                    { inline: true, name: "คะแนน", value: stars },
                    {
                      inline: true,
                      name: "ผู้ส่ง",
                      value: isAnonymous || !userId ? "🕵️ ไม่ระบุตัวตน" : `<@${userId}>`
                    }
                  ],
                  footer: { text: "Hello CMU • ฟีดแบคสมาชิก (จัดการได้ใน Admin Web → /tickets)" },
                  timestamp: new Date().toISOString(),
                  title: "💡 มีฟีดแบคใหม่จากสมาชิก"
                }
              ]
            }
          });
        }
      } catch (logError) {
        console.warn("Community feedback log embed skipped", {
          error: logError instanceof Error ? logError.message : String(logError)
        });
      }
    }

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content:
          "💜 ขอบคุณสำหรับฟีดแบคมาก ๆ ครับ! ทีมงานได้รับเรื่องเรียบร้อยแล้วและจะนำไปปรับปรุง Hello CMU & ช้างน้อย CMU ให้ดียิ่งขึ้นครับ"
      },
      token: interaction.token
    });
  } catch (error) {
    console.error("Community feedback save failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "❌ ส่งฟีดแบคไม่สำเร็จในขณะนี้ กรุณาลองใหม่อีกครั้งนะครับ"
      },
      token: interaction.token
    });
  }
}
