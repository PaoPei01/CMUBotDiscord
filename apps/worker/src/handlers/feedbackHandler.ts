import type { WorkerEnv } from "../env.js";
import { parseFeedbackCustomId } from "../discord/feedbackComponents.js";
import { editOriginalInteractionResponse, ephemeralDiscordResponse } from "../discord/respond.js";
import type { DiscordInteraction } from "../discord/types.js";
import { saveFeedback } from "../services/knowledgeSearch.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

function discordUserId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

function safeLog(payload: Record<string, unknown>): void {
  console.log(JSON.stringify(payload));
}

export async function handleFeedbackAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const feedback = parseFeedbackCustomId(interaction.data?.custom_id);

  if (!feedback) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถบันทึก feedback ได้" },
      token: interaction.token
    });
    return;
  }

  try {
    await saveFeedback(createSupabaseClient(env), {
      discordUserId: discordUserId(interaction),
      questionLogId: feedback.questionLogId,
      vote: feedback.vote
    });

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "✅ บันทึก feedback แล้ว ขอบคุณครับ!" },
      token: interaction.token
    });
  } catch (error) {
    safeLog({
      error: error instanceof Error ? error.message : String(error),
      failure_reason: "feedback_save_failed"
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถบันทึก feedback ได้ในขณะนี้ครับ" },
      token: interaction.token
    });
  }
}

export async function handleFeedbackInteraction(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<Response> {
  const feedback = parseFeedbackCustomId(interaction.data?.custom_id);

  if (!feedback) {
    return ephemeralDiscordResponse("ไม่สามารถบันทึก feedback ได้");
  }

  try {
    await saveFeedback(createSupabaseClient(env), {
      discordUserId: discordUserId(interaction),
      questionLogId: feedback.questionLogId,
      vote: feedback.vote
    });

    return ephemeralDiscordResponse("บันทึก feedback แล้ว");
  } catch {
    safeLog({
      failure_reason: "feedback_save_failed"
    });
    return ephemeralDiscordResponse("ไม่สามารถบันทึก feedback ได้");
  }
}
