import { AIProviderFactory } from "@campus-qa/ai";
import { AI_NOT_FOUND_MESSAGE } from "@campus-qa/ai";
import type { AIProvider } from "@campus-qa/ai";

import type { WorkerEnv } from "../env.js";
import { createFeedbackComponents } from "../discord/feedbackComponents.js";
import { editOriginalInteractionResponse } from "../discord/respond.js";
import type { DiscordInteraction } from "../discord/types.js";
import { formatAnswerEmbed, formatNotFoundEmbed } from "../discord/formatAnswerEmbed.js";
import { composeWorkerAnswer } from "../services/aiComposer.js";
import { ASK_MAX_REQUESTS_PER_WINDOW, checkUserAskRateLimit } from "../services/askRateLimit.js";
import { buildCalendarEmbed, listUpcomingAcademicEvents } from "../services/calendarService.js";
import { attachEphemeralHint } from "../services/channelGuard.js";
import { searchKnowledge, logQuestion } from "../services/knowledgeSearch.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

const ADMINISTRATOR_BIT = 0x8n;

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

function optionValue(interaction: DiscordInteraction, name: string): string | null {
  const option = interaction.data?.options?.find((candidate) => candidate.name === name);
  return typeof option?.value === "string" ? option.value.trim() : null;
}

function discordUserId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

function feedbackComponents(questionLogId: string | null) {
  return questionLogId ? createFeedbackComponents(questionLogId) : undefined;
}

function safeLog(payload: Record<string, unknown>): void {
  console.log(JSON.stringify(payload));
}

function createAIProvider(env: WorkerEnv): AIProvider | null {
  try {
    return AIProviderFactory.fromEnv({
      AI_PROVIDER: env.AI_PROVIDER,
      GEMINI_API_KEY: env.GEMINI_API_KEY,
      GEMINI_MODEL: env.GEMINI_MODEL
    });
  } catch {
    return null;
  }
}

const CALENDAR_DATE_PATTERN =
  /(วันไหน|เมื่อไหร่|กี่โมง|วันที่เท่าไหร่|เปิดเทอม|ปิดเทอม|ปฏิทิน|กำหนดการ|วันหยุด|ช่วงสอบ|สอบมิดเทอม|สอบไฟนอล|midterm|final|ถอน\s*w)/iu;

const CALENDAR_EXPLICIT_PATTERN = /(ปฏิทิน|กำหนดการ|วันไหน|เมื่อไหร่|วันที่เท่าไหร่)/iu;

const HOW_TO_EXCLUSION_PATTERN =
  /(ยังไง|อย่างไร|ทำไง|วิธี|ขั้นตอน|เว็บไหน|ที่ไหน|ระบบไหน|ต้องทำอะไร|กดตรงไหน|ลิงก์)/iu;

export function isCalendarQuestion(question: string): boolean {
  if (!CALENDAR_DATE_PATTERN.test(question)) {
    return false;
  }
  if (HOW_TO_EXCLUSION_PATTERN.test(question) && !CALENDAR_EXPLICIT_PATTERN.test(question)) {
    return false;
  }
  return true;
}

export async function handleAskInteraction(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  ephemeralHint?: string
): Promise<void> {
  const startedAt = Date.now();
  const question = optionValue(interaction, "question");
  const supabase = createSupabaseClient(env);

  if (!question) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "กรุณาระบุคำถาม" },
      token: interaction.token
    });
    return;
  }

  try {
    const callerId = discordUserId(interaction);
    if (callerId && !hasAdminBit(interaction)) {
      const rateLimit = await checkUserAskRateLimit(supabase, callerId);
      if (!rateLimit.allowed) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: `⏳ ใจเย็น ๆ นะครับ พี่ช้างน้อยขอพักหายใจสัก **${rateLimit.retryAfterSeconds} วินาที** (ถามได้สูงสุด ${ASK_MAX_REQUESTS_PER_WINDOW} ครั้งใน 5 นาที เพื่อแบ่งโควต้า AI ให้เพื่อน ๆ ในเซิร์ฟเวอร์ด้วยครับ)`
          },
          token: interaction.token
        });
        return;
      }
    }

    const result = await searchKnowledge(supabase, question, {
      apiKey: env.GEMINI_API_KEY,
      modelName: env.EMBEDDING_MODEL
    });
    const composition = await composeWorkerAnswer({
      aiProvider: createAIProvider(env),
      question,
      result
    });
    const responseTimeMs = Date.now() - startedAt;

    const questionLogId = await logQuestion(supabase, {
      confidence: result.confidence,
      discordGuildId: interaction.guild_id ?? null,
      discordUserId: discordUserId(interaction),
      matchedFaqId: result.faqId,
      method: result.method,
      responseTimeMs,
      userQuestion: question
    });

    safeLog({
      ai_used: composition.aiUsed,
      confidence: result.confidence,
      failure_reason: composition.failureReason,
      method: result.method,
      model: composition.model,
      provider: composition.aiProvider,
      response_time_ms: responseTimeMs
    });

    if (!composition.shouldAnswer || !composition.answer) {
      if (interaction.guild_id && isCalendarQuestion(question)) {
        try {
          const upcomingEvents = await listUpcomingAcademicEvents(supabase, interaction.guild_id);
          if (upcomingEvents.length > 0) {
            await editOriginalInteractionResponse({
              applicationId: interaction.application_id,
              payload: attachEphemeralHint(
                {
                  components: feedbackComponents(questionLogId),
                  content: "📅 ข้อมูลกำหนดการจากปฏิทินการศึกษา มช. ที่กำลังจะมาถึงครับ (ดูเพิ่มเติมได้ด้วย `/calendar`):",
                  embeds: [buildCalendarEmbed(upcomingEvents)]
                },
                ephemeralHint
              ),
              token: interaction.token
            });
            return;
          }
        } catch {
          // Fall back to standard not-found message
        }
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: attachEphemeralHint(
          {
            components: feedbackComponents(questionLogId),
            embeds: [formatNotFoundEmbed(question)]
          },
          ephemeralHint
        ),
        token: interaction.token
      });
      return;
    }

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: attachEphemeralHint(
        {
          components: feedbackComponents(questionLogId),
          embeds: [
            formatAnswerEmbed({
              answer: composition.answer,
              result,
              sourceNames: composition.sources.map((source) => source.name)
            })
          ]
        },
        ephemeralHint
      ),
      token: interaction.token
    });
  } catch (error) {
    safeLog({
      ai_used: false,
      error: error instanceof Error ? error.message : String(error),
      failure_reason: "worker_ask_failed",
      provider: null
    });

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ขออภัย ระบบไม่สามารถค้นหาคำตอบได้ในขณะนี้" },
      token: interaction.token
    });
  }
}
