import { createServer } from "node:http";

import { createAIProviderFromEnv } from "@campus-qa/ai";
import { createSupabaseDatabaseService, getKnowledgeEntries } from "@campus-qa/database";
import { KnowledgeEngine } from "@campus-qa/knowledge";
import { createLogger } from "@campus-qa/shared";

import { loadConfig, naturalQaConfig, tempVoiceConfig } from "./config.js";
import { createDiscordClient } from "./services/discordClient.js";
import { createSupabaseGuildOpsStore } from "./services/guildOps.js";
import { createSupabaseStudyTimerStore } from "./services/studyTimerPoller.js";
import { createSupabaseTempVoiceStore } from "./services/tempVoiceStore.js";

const config = loadConfig();
const naturalQa = naturalQaConfig(config);
const tempVoice = tempVoiceConfig(config);
const logger = createLogger({ level: config.LOG_LEVEL, name: "bot" });
const tempVoiceStore = createSupabaseTempVoiceStore({
  serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY,
  supabaseUrl: config.SUPABASE_URL
});
const guildOpsStore = createSupabaseGuildOpsStore({
  serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY,
  supabaseUrl: config.SUPABASE_URL
});
const studyTimerStore = createSupabaseStudyTimerStore({
  serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY,
  supabaseUrl: config.SUPABASE_URL
});
const database = createSupabaseDatabaseService({
  serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY,
  supabaseUrl: config.SUPABASE_URL
});
const knowledge = new KnowledgeEngine({
  getKnowledgeEntries() {
    return getKnowledgeEntries(database);
  }
});
const aiProvider = createAIProviderFromEnv({
  AI_PROVIDER: config.AI_PROVIDER,
  GEMINI_API_KEY: config.GEMINI_API_KEY,
  GROQ_API_KEY: config.GROQ_API_KEY
});

const client = createDiscordClient(
  { aiProvider, database, knowledge, logger },
  naturalQa,
  {
    deps: {
      fallbackConfig: tempVoice,
      logger,
      store: tempVoiceStore
    },
    guildId: config.DISCORD_GUILD_ID
  },
  {
    config: {
      memberLogChannelId: config.MEMBER_LOG_CHANNEL_ID?.trim() || null,
      messageLogChannelId: config.MESSAGE_LOG_CHANNEL_ID?.trim() || null,
      unverifiedRoleId: config.UNVERIFIED_ROLE_ID?.trim() || null,
      voiceLogChannelId: config.VOICE_LOG_CHANNEL_ID?.trim() || null,
      welcomeChannelId: config.WELCOME_CHANNEL_ID?.trim() || null
    },
    store: guildOpsStore
  },
  { store: studyTimerStore }
);

const port = Number(config.PORT) || 8080;
const healthServer = createServer((req, res) => {
  if (req.url === "/health" || req.url === "/") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        botReady: client.isReady(),
        memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        ok: true,
        uptimeSeconds: Math.floor(process.uptime())
      })
    );
    return;
  }
  res.writeHead(404);
  res.end("Not found");
});
healthServer.listen(port, "0.0.0.0", () => {
  logger.info({ port }, "Bot health check server listening");
});

client.on("error", (error) => {
  logger.error({ error: error instanceof Error ? error.message : String(error) }, "Discord client error");
});

const shutdown = (signal: string) => {
  logger.info({ signal }, "Shutting down bot gracefully");
  client.destroy();
  healthServer.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5_000).unref();
};
process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

try {
  logger.info(
    {
      aiProvider: aiProvider?.providerName ?? null,
      environment: config.NODE_ENV,
      memberLogEnabled: Boolean(config.MEMBER_LOG_CHANNEL_ID?.trim()),
      messageLogEnabled: Boolean(config.MESSAGE_LOG_CHANNEL_ID?.trim()),
      naturalQaEnabled: naturalQa.enabled,
      tempVoiceEnabled: tempVoice.enabled,
      welcomeChannelId: config.WELCOME_CHANNEL_ID?.trim() || null
    },
    "Starting Campus Discord Q&A Bot"
  );
  await client.login(config.DISCORD_TOKEN);
} catch (error) {
  logger.error({ error }, "Bot startup failed");
  process.exitCode = 1;
}
