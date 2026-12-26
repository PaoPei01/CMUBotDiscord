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

export const FEEDBACK_COOLDOWN_SECONDS = 60;
export const FEEDBACK_WINDOW_SECONDS = 600;
export const FEEDBACK_MAX_REQUESTS_PER_WINDOW = 3;

const ADMINISTRATOR_BIT = 0x8n;
const feedbackTimestampsByUser = new Map<string, number[]>();

export function resetFeedbackRateLimitForTests(): void {
  feedbackTimestampsByUser.clear();
}

export function evaluateFeedbackRateLimit(
  recentMs: number[],
  nowMs: number = Date.now()
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const windowMs = FEEDBACK_WINDOW_SECONDS * 1000;
  const cooldownMs = FEEDBACK_COOLDOWN_SECONDS * 1000;

  const active = recentMs
    .filter((ms) => Number.isFinite(ms) && nowMs - ms < windowMs && ms <= nowMs + 5_000)
    .sort((a, b) => b - a);

  const latest = active[0];
  if (latest !== undefined && nowMs - latest < cooldownMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((cooldownMs - (nowMs - latest)) / 1000))
    };
  }

  if (active.length >= FEEDBACK_MAX_REQUESTS_PER_WINDOW) {
    const oldest = active[FEEDBACK_MAX_REQUESTS_PER_WINDOW - 1];
    const waitMs = oldest !== undefined ? Math.max(1000, oldest + windowMs - nowMs) : windowMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000))
    };
  }

  return { allowed: true };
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
            label: "ส่งแบบไม่ระบุตัวตนไหม? (ไม่บังคับ)",
            max_length: 20,
            placeholder: "พิมพ์ ใช่ เพื่อไม่ระบุตัวตน หรือเว้นว่าง",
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

async function computeSubmitterHash(userId: string, guildId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`feedback:${guildId}:${userId}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function handleCommunityFeedbackModalAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  nowMs: number = Date.now()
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

  const callerId = getUserId(interaction);
  const submitterHash = callerId ? await computeSubmitterHash(callerId, guildId) : null;
  const supabase = createSupabaseClient(env);

  if (callerId && submitterHash && !hasAdminBit(interaction)) {
    try {
      const windowStartIso = new Date(nowMs - FEEDBACK_WINDOW_SECONDS * 1000).toISOString();
      const recentRows = await supabase.request<Array<{ created_at: string }>>(
        `community_feedback?submitter_hash=eq.${encodeURIComponent(submitterHash)}&created_at=gte.${encodeURIComponent(windowStartIso)}&select=created_at&order=created_at.desc&limit=5`
      );
      const recentMs = recentRows
        .map((row) => Date.parse(row.created_at))
        .filter((ms) => Number.isFinite(ms));
      const rate = evaluateFeedbackRateLimit(recentMs, nowMs);
      if (!rate.allowed) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: `⏳ ส่งฟีดแบคถี่เกินไปครับ กรุณารออีก **${rate.retryAfterSeconds} วินาที** แล้วค่อยส่งใหม่อีกครั้งนะครับ`
          },
          token: interaction.token
        });
        return;
      }
    } catch {
      // Fallback to in-memory limiter if DB rate check fails
      const existing = feedbackTimestampsByUser.get(callerId) ?? [];
      const rate = evaluateFeedbackRateLimit(existing, nowMs);
      if (!rate.allowed) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: `⏳ ส่งฟีดแบคถี่เกินไปครับ กรุณารออีก **${rate.retryAfterSeconds} วินาที** แล้วค่อยส่งใหม่อีกครั้งนะครับ`
          },
          token: interaction.token
        });
        return;
      }
    }
  }

  const category = normalizeFeedbackCategory(getModalValue(interaction, "category"));
  const rating = parseOptionalRating(getModalValue(interaction, "rating"));
  const isAnonymous = parseAnonymousFlag(getModalValue(interaction, "anonymous"));
  const userId = isAnonymous ? null : callerId;
  const message = rawMessage.slice(0, 1000);

  try {
    await supabase.request("community_feedback", {
      body: JSON.stringify({
        category,
        discord_user_id: userId,
        guild_id: guildId,
        is_anonymous: isAnonymous,
        message,
        rating,
        status: "new",
        submitter_hash: submitterHash
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });

    if (callerId && !hasAdminBit(interaction)) {
      const windowMs = FEEDBACK_WINDOW_SECONDS * 1000;
      const pruned = (feedbackTimestampsByUser.get(callerId) ?? []).filter(
        (ms) => nowMs - ms < windowMs
      );
      pruned.push(nowMs);
      feedbackTimestampsByUser.set(callerId, pruned);
    }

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
