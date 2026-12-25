import { editOriginalInteractionResponse } from "../discord/respond.js";
import type { DiscordInteraction } from "../discord/types.js";
import { buildPm25Embed, fetchCmuPm25 } from "../services/pm25Service.js";

export async function handlePm25Interaction(interaction: DiscordInteraction): Promise<void> {
  try {
    const reading = await fetchCmuPm25();
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        embeds: [buildPm25Embed(reading, false)]
      },
      token: interaction.token
    });
  } catch (error) {
    console.error("PM2.5 handler error", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "ไม่สามารถดึงข้อมูลค่าฝุ่น PM2.5 มช. ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งครับ"
      },
      token: interaction.token
    });
  }
}
