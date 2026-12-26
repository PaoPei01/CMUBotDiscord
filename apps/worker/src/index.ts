import type { WorkerEnv } from "./env.js";
import { verifyDiscordRequest } from "./discord/verifyDiscordRequest.js";
import { deferredDiscordResponse, ephemeralDiscordResponse, jsonResponse } from "./discord/respond.js";
import type { DiscordInteraction } from "./discord/types.js";
import { handleAskInteraction } from "./handlers/askHandler.js";
import { handleBusCommand, handleBusComponent } from "./handlers/busHandler.js";
import { handleCalendarCommandAsync } from "./handlers/calendarHandler.js";
import { handleCampusCommand, handleCampusComponent } from "./handlers/campusHandler.js";
import {
  buildFeedbackModalResponse,
  handleCommunityFeedbackModalAsync
} from "./handlers/communityFeedbackHandler.js";
import {
  buildReviewModalResponse,
  handleReviewModalSubmitAsync,
  handleReviewSearchAsync
} from "./handlers/courseReviewHandler.js";
import {
  buildDormModalResponse,
  handleDormModalSubmitAsync,
  handleDormSearchAsync
} from "./handlers/dormHandler.js";
import { handleEatCommand, handleEatComponent } from "./handlers/eatHandler.js";
import { handleFeedbackAsync } from "./handlers/feedbackHandler.js";
import { handleGpaCommand } from "./handlers/gpaHandler.js";
import {
  handleLfgCommandAsync,
  handleLfgComponentAsync,
  runLfgExpiryCron
} from "./handlers/lfgHandler.js";
import { handlePm25Interaction } from "./handlers/pm25Handler.js";
import { handleSalapaoCommand, handleSalapaoComponent } from "./handlers/salapaoHandler.js";
import { handleSalapaoWebhook } from "./handlers/salapaoWebhookHandler.js";
import {
  buildSheetModalResponse,
  handleSheetModalSubmitAsync,
  handleSheetSearchAsync
} from "./handlers/sheetHandler.js";
import { handleSplitCommand } from "./handlers/splitHandler.js";
import {
  handleStudyCommandAsync,
  handleStudyComponentAsync
} from "./handlers/studyHandler.js";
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
  handleTicketPanelCommand,
  postTicketPanelDirectAsync
} from "./handlers/ticketHandler.js";
import {
  handleFacultyCommandAsync,
  handleVerificationComponentSync,
  handleVerificationModalAsync,
  handleVerificationSelectAsync,
  handleVerifyPanelCommand,
  handleYearCommandAsync,
  postVerifyPanelDirectAsync
} from "./handlers/verificationHandler.js";
import {
  handleVoiceActionAsync,
  handleVoiceComponentSync,
  handleVoiceModalAsync,
  handleVoicePanelCommand,
  postVoicePanelDirectAsync
} from "./handlers/voicePanelHandler.js";
import { runDailyCalendarReminderCron } from "./services/calendarService.js";
import { evaluateChannelGuard } from "./services/channelGuard.js";
import { runGatewayKeepAliveCron } from "./services/gatewayKeepAliveService.js";
import { runPartnerListingArchiveCron } from "./services/partnerArchiveService.js";
import { runDailyPm25Cron } from "./services/pm25Service.js";
import { runWeeklyDigestCron } from "./services/weeklyDigestService.js";
import { runAnnualYearPromotionCron } from "./services/yearLevelService.js";

function hasAdminBit(interaction: DiscordInteraction): boolean {
  const raw = interaction.member?.permissions;
  if (!raw) {
    return false;
  }
  try {
    return (BigInt(raw) & 0x8n) === 0x8n;
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return new Response("OK");
    }

    if (request.method === "POST" && url.pathname === "/webhooks/salapao") {
      return handleSalapaoWebhook(request, env);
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
      const guard = evaluateChannelGuard("ask", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleAskInteraction(interaction, env, guard.redirectHint));
      return deferredDiscordResponse(guard.ephemeral);
    }

    if (interaction.type === 2 && interaction.data?.name === "verify-panel") {
      if (env.DISCORD_BOT_TOKEN && interaction.channel_id) {
        if (!hasAdminBit(interaction)) {
          return ephemeralDiscordResponse("คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ");
        }
        ctx.waitUntil(postVerifyPanelDirectAsync(interaction, env));
        return deferredDiscordResponse(true);
      }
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
      if (env.DISCORD_BOT_TOKEN && interaction.channel_id) {
        if (!hasAdminBit(interaction)) {
          return ephemeralDiscordResponse("คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ");
        }
        ctx.waitUntil(postTicketPanelDirectAsync(interaction, env));
        return deferredDiscordResponse(true);
      }
      return handleTicketPanelCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "voice-panel") {
      if (env.DISCORD_BOT_TOKEN && interaction.channel_id) {
        if (!hasAdminBit(interaction)) {
          return ephemeralDiscordResponse("คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ");
        }
        ctx.waitUntil(postVoicePanelDirectAsync(interaction, env));
        return deferredDiscordResponse(true);
      }
      return handleVoicePanelCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "pm25") {
      const guard = evaluateChannelGuard("pm25", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handlePm25Interaction(interaction, guard.redirectHint));
      return deferredDiscordResponse(guard.ephemeral);
    }

    if (interaction.type === 2 && interaction.data?.name === "calendar") {
      const guard = evaluateChannelGuard("calendar", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleCalendarCommandAsync(interaction, env, guard.redirectHint));
      return deferredDiscordResponse(guard.ephemeral);
    }

    if (interaction.type === 2 && interaction.data?.name === "campus") {
      const guard = evaluateChannelGuard("campus", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      return handleCampusCommand(interaction, {
        ephemeral: guard.ephemeral,
        hint: guard.redirectHint
      });
    }

    if (interaction.type === 2 && interaction.data?.name === "bus") {
      const guard = evaluateChannelGuard("bus", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      return handleBusCommand(interaction, {
        ephemeral: guard.ephemeral,
        hint: guard.redirectHint
      });
    }

    if (interaction.type === 2 && interaction.data?.name === "eat") {
      const guard = evaluateChannelGuard("eat", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      return handleEatCommand(interaction, {
        ephemeral: guard.ephemeral,
        hint: guard.redirectHint
      });
    }

    if (interaction.type === 2 && interaction.data?.name === "gpa") {
      return handleGpaCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "vocab") {
      const guard = evaluateChannelGuard("vocab", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleVocabCommandAsync(interaction, env));
      return deferredDiscordResponse();
    }

    if (interaction.type === 2 && interaction.data?.name === "split") {
      const guard = evaluateChannelGuard("split", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      return handleSplitCommand(interaction, {
        ephemeral: guard.ephemeral,
        hint: guard.redirectHint
      });
    }

    if (interaction.type === 2 && interaction.data?.name === "salapao") {
      return handleSalapaoCommand(interaction);
    }

    if (interaction.type === 2 && interaction.data?.name === "sheet") {
      const modeOpt = interaction.data.options?.find((opt) => opt.name === "mode")?.value;
      if (modeOpt === "post") {
        return buildSheetModalResponse();
      }
      const guard = evaluateChannelGuard("sheet", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleSheetSearchAsync(interaction, env, guard.redirectHint));
      return deferredDiscordResponse(guard.ephemeral);
    }

    if (interaction.type === 2 && interaction.data?.name === "dorm") {
      const modeOpt = interaction.data.options?.find((opt) => opt.name === "mode")?.value;
      if (modeOpt === "post") {
        return buildDormModalResponse();
      }
      const guard = evaluateChannelGuard("dorm", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleDormSearchAsync(interaction, env, guard.redirectHint));
      return deferredDiscordResponse(guard.ephemeral);
    }

    if (interaction.type === 2 && interaction.data?.name === "review") {
      const modeOpt = interaction.data.options?.find((opt) => opt.name === "mode")?.value;
      if (modeOpt === "write") {
        const courseOpt = interaction.data.options?.find((opt) => opt.name === "course")?.value;
        return buildReviewModalResponse(typeof courseOpt === "string" ? courseOpt : undefined);
      }
      const guard = evaluateChannelGuard("review", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleReviewSearchAsync(interaction, env, guard.redirectHint));
      return deferredDiscordResponse(guard.ephemeral);
    }

    if (interaction.type === 2 && interaction.data?.name === "role-panel") {
      ctx.waitUntil(handleRolePanelCommandAsync(interaction, env));
      return deferredDiscordResponse();
    }

    if (interaction.type === 2 && interaction.data?.name === "lfg") {
      const guard = evaluateChannelGuard("lfg", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleLfgCommandAsync(interaction, env));
      return deferredDiscordResponse(false);
    }

    if (interaction.type === 2 && interaction.data?.name === "study") {
      const guard = evaluateChannelGuard("study", interaction, env);
      if (!guard.allowed) {
        return ephemeralDiscordResponse(guard.message);
      }
      ctx.waitUntil(handleStudyCommandAsync(interaction, env));
      return deferredDiscordResponse(false);
    }

    if (interaction.type === 2 && interaction.data?.name === "feedback") {
      const catOpt = interaction.data.options?.find((opt) => opt.name === "category")?.value;
      return buildFeedbackModalResponse(typeof catOpt === "string" ? catOpt : undefined);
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

      if (customId === "vocab:rank") {
        ctx.waitUntil(handleVocabComponentAsync(interaction, env));
        return deferredDiscordResponse();
      }

      if (customId.startsWith("vocab:ans:")) {
        ctx.waitUntil(handleVocabComponentAsync(interaction, env));
        return jsonResponse({ type: 6 });
      }

      if (customId.startsWith("vocab:")) {
        ctx.waitUntil(handleVocabComponentAsync(interaction, env));
        return deferredDiscordResponse();
      }

      if (customId === "sheet:open_modal") {
        return buildSheetModalResponse();
      }

      if (customId === "dorm:open_modal") {
        return buildDormModalResponse();
      }

      if (customId.startsWith("review:open_modal")) {
        const code = customId.split(":")[2];
        return buildReviewModalResponse(code || undefined);
      }

      if (customId.startsWith("lfg:")) {
        ctx.waitUntil(handleLfgComponentAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("study:")) {
        ctx.waitUntil(handleStudyComponentAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId === "community_feedback:open") {
        return buildFeedbackModalResponse();
      }

      ctx.waitUntil(handleFeedbackAsync(interaction, env));
      return deferredDiscordResponse(true);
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

      if (customId.startsWith("sheet:")) {
        ctx.waitUntil(handleSheetModalSubmitAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("dorm:")) {
        ctx.waitUntil(handleDormModalSubmitAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId.startsWith("review:")) {
        ctx.waitUntil(handleReviewModalSubmitAsync(interaction, env));
        return deferredDiscordResponse(true);
      }

      if (customId === "community_feedback:submit") {
        ctx.waitUntil(handleCommunityFeedbackModalAsync(interaction, env));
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
    const runJobs = async (jobs: Array<{ name: string; run: () => Promise<unknown> }>) => {
      const results = await Promise.allSettled(jobs.map((job) => job.run()));
      results.forEach((result, idx) => {
        if (result.status === "rejected") {
          console.error("Scheduled cron job failed", {
            cron: controller.cron,
            error: result.reason instanceof Error ? result.reason.message : String(result.reason),
            job: jobs[idx]?.name ?? "unknown"
          });
        }
      });
    };

    if (controller.cron === "*/10 * * * *") {
      ctx.waitUntil(
        runJobs([
          { name: "gateway_keep_alive", run: () => runGatewayKeepAliveCron(env) },
          { name: "lfg_expiry", run: () => runLfgExpiryCron(env) }
        ])
      );
      return;
    }

    ctx.waitUntil(
      runJobs([
        { name: "gateway_keep_alive", run: () => runGatewayKeepAliveCron(env) },
        { name: "lfg_expiry", run: () => runLfgExpiryCron(env) },
        { name: "partner_archive", run: () => runPartnerListingArchiveCron(env) },
        { name: "daily_pm25", run: () => runDailyPm25Cron(env) },
        { name: "annual_year_promotion", run: () => runAnnualYearPromotionCron(env) },
        { name: "daily_calendar_reminder", run: () => runDailyCalendarReminderCron(env) },
        { name: "weekly_digest", run: () => runWeeklyDigestCron(env) }
      ])
    );
  }
};
