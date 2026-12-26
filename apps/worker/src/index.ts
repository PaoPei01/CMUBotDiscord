import type { WorkerEnv } from "./env.js";
import { verifyDiscordRequest } from "./discord/verifyDiscordRequest.js";
import { deferredDiscordResponse, jsonResponse } from "./discord/respond.js";
import type { DiscordInteraction } from "./discord/types.js";
import { handleAskInteraction } from "./handlers/askHandler.js";
import { handleBusCommand, handleBusComponent } from "./handlers/busHandler.js";
import { handleCalendarCommandAsync } from "./handlers/calendarHandler.js";
import { handleCampusCommand, handleCampusComponent } from "./handlers/campusHandler.js";
import { handleEatCommand, handleEatComponent } from "./handlers/eatHandler.js";
import { handleFeedbackInteraction } from "./handlers/feedbackHandler.js";
import { handleGpaCommand } from "./handlers/gpaHandler.js";
import { handlePm25Interaction } from "./handlers/pm25Handler.js";
import { handleSalapaoCommand, handleSalapaoComponent } from "./handlers/salapaoHandler.js";
import { handleSplitCommand } from "./handlers/splitHandler.js";
import {
  handleVocabCommandAsync,
  handleVocabComponentAsync,
  handleVocabNextComponent
} from "./handlers/vocabHandler.js";
import {
  handleRolePanelCommandAsync,
  handleRolePanelOpenAsync,
  handleRolePanelSelectAsync
} from "./handlers/rolePanelHandler.js";
import {
  handleTicketActionAsync,
  handleTicketComponentSync,
  handleTicketModalAsync,
  handleTicketPanelCommand
} from "./handlers/ticketHandler.js";
import {
  handleFacultyCommandAsync,
  handleVerificationComponentSync,
  handleVerificationModalAsync,
  handleVerificationSelectAsync,
  handleVerifyPanelCommand,
  handleYearCommandAsync
} from "./handlers/verificationHandler.js";
import {
  handleVoiceActionAsync,
  handleVoiceComponentSync,
  handleVoiceModalAsync,
  handleVoicePanelCommand
} from "./handlers/voicePanelHandler.js";
import { runDailyCalendarReminderCron } from "./services/calendarService.js";
import { runGatewayKeepAliveCron } from "./services/gatewayKeepAliveService.js";
import { runDailyPm25Cron } from "./services/pm25Service.js";
import { runWeeklyDigestCron } from "./services/weeklyDigestService.js";
import { runAnnualYearPromotionCron } from "./services/yearLevelService.js";

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return new Response("OK");
    }

    if (request.method !== "POST" || url.pathname !== "/discord") {
      return new Response("Not found", { status: 404 });
    }

    const rawBody = await request.text();
    const isVerified = verifyDiscordRequest({
      body: rawBody,
      publicKey: env.DISCORD_PUBLIC_KEY,
      signature: request.headers.get("X-Signature-Ed25519"),
      timestamp: request.headers.get("X-Signature-Timestamp")
    });

    if (!isVerified) {
      return new Response("Invalid request signature", { status: 401 });
    }

    const interaction = JSON.parse(rawBody) as DiscordInteraction;

    if (interaction.type === 1) {
      return jsonResponse({ type: 1 });
    }

    if (interaction.type === 2 && interaction.data?.name === "ask") {
      ctx.waitUntil(handleAskInteraction(interaction, env));
      return deferredDiscordResponse();
    }

    if (interaction.type === 2 && interaction.data?.name === "verify-panel") {
      return handleVerifyPanelCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "faculty") {
      ctx.waitUntil(handleFacultyCommandAsync(interaction, env));
      return deferredDiscordResponse(true);
    }

    if (interaction.type === 2 && interaction.data?.name === "year") {
      ctx.waitUntil(handleYearCommandAsync(interaction, env));
      return deferredDiscordResponse(true);
    }

    if (interaction.type === 2 && interaction.data?.name === "ticket-panel") {
      return handleTicketPanelCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "voice-panel") {
      return handleVoicePanelCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "pm25") {
      ctx.waitUntil(handlePm25Interaction(interaction));
      return deferredDiscordResponse();
    }

    if (interaction.type === 2 && interaction.data?.name === "calendar") {
      ctx.waitUntil(handleCalendarCommandAsync(interaction, env));
      return deferredDiscordResponse();
    }

    if (interaction.type === 2 && interaction.data?.name === "campus") {
      return handleCampusCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "bus") {
      return handleBusCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "eat") {
      return handleEatCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "gpa") {
      return handleGpaCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "vocab") {
      ctx.waitUntil(handleVocabCommandAsync(interaction, env));
      return deferredDiscordResponse();
    }

    if (interaction.type === 2 && interaction.data?.name === "split") {
      return handleSplitCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "salapao") {
      return handleSalapaoCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "role-panel") {
      ctx.waitUntil(handleRolePanelCommandAsync(interaction, env));
      return deferredDiscordResponse();
    }

    if (interaction.type === 3) {
      const customId = interaction.data?.custom_id ?? "";
      if (customId.startsWith("verify:")) {
        const syncResponse = handleVerificationComponentSync(interaction);
        if (syncResponse) {
          return syncResponse;
        }
        ctx.waitUntil(handleVerificationSelectAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("ticket:")) {
        const syncResponse = handleTicketComponentSync(interaction);
        if (syncResponse) {
          return syncResponse;
        }
        ctx.waitUntil(handleTicketActionAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("voice:")) {
        const syncResponse = handleVoiceComponentSync(interaction);
        if (syncResponse) {
          return syncResponse;
        }
        ctx.waitUntil(handleVoiceActionAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("rolepanel:open:")) {
        ctx.waitUntil(handleRolePanelOpenAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("rolepanel:")) {
        ctx.waitUntil(handleRolePanelSelectAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("bus:")) {
        return handleBusComponent(interaction);
      }

      if (customId.startsWith("eat:")) {
        return handleEatComponent(interaction);
      }

      if (customId.startsWith("campus:")) {
        return handleCampusComponent(interaction);
      }

      if (customId.startsWith("salapao:")) {
        return handleSalapaoComponent(interaction);
      }

      if (customId.startsWith("vocab:next:")) {
        return handleVocabNextComponent(interaction);
      }

      if (customId.startsWith("vocab:")) {
        ctx.waitUntil(handleVocabComponentAsync(interaction, env));
        return deferredDiscordResponse();
      }

      return handleFeedbackInteraction(interaction, env);
    }

    if (interaction.type === 5) {
      const customId = interaction.data?.custom_id ?? "";
      if (customId.startsWith("verify:")) {
        ctx.waitUntil(handleVerificationModalAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("ticket:")) {
        ctx.waitUntil(handleTicketModalAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("voice:")) {
        ctx.waitUntil(handleVoiceModalAsync(interaction, env));
        return deferredDiscordResponse(true);
      }
    }

    return jsonResponse({
      data: {
        content: "Unsupported command"
      },
      type: 4
    });
  },

  scheduled(controller: ScheduledController, env: WorkerEnv, ctx: ExecutionContext): void {
    if (controller.cron === "*/10 * * * *") {
      ctx.waitUntil(runGatewayKeepAliveCron(env));
      return;
    }

    ctx.waitUntil(
      Promise.allSettled([
        runGatewayKeepAliveCron(env),
        runDailyPm25Cron(env),
        runAnnualYearPromotionCron(env),
        runDailyCalendarReminderCron(env),
        runWeeklyDigestCron(env)
      ])
    );
  }
};
