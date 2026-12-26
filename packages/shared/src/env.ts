import { z } from "zod";

const logLevelSchema = z.enum(["trace", "debug", "info", "warn", "error", "fatal"]);

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: logLevelSchema.default("info"),
  ADMIN_PASSWORD: z.string().optional(),
  DISCORD_TOKEN: z.string().optional(),
  DISCORD_CLIENT_ID: z.string().optional(),
  DISCORD_APPLICATION_ID: z.string().optional(),
  DISCORD_PUBLIC_KEY: z.string().optional(),
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  DISCORD_INTERACTIONS_ENDPOINT_URL: z.string().optional(),
  NATURAL_QA_ENABLED: z.string().optional(),
  CAMPUS_QA_CHANNEL_IDS: z.string().optional(),
  NATURAL_QA_REQUIRE_MENTION: z.string().optional(),
  NATURAL_QA_PREFIXES: z.string().optional(),
  NATURAL_QA_MIN_QUESTION_LENGTH: z.string().optional(),
  TEMP_VOICE_ENABLED: z.string().optional(),
  TEMP_VOICE_CATEGORY_ID: z.string().optional(),
  TEMP_VOICE_CREATOR_CHANNEL_ID: z.string().optional(),
  TEMP_VOICE_STUDY_CHANNEL_ID: z.string().optional(),
  WELCOME_CHANNEL_ID: z.string().optional(),
  MEMBER_LOG_CHANNEL_ID: z.string().optional(),
  MESSAGE_LOG_CHANNEL_ID: z.string().optional(),
  VOICE_LOG_CHANNEL_ID: z.string().optional(),
  UNVERIFIED_ROLE_ID: z.string().optional(),
  PORT: z.string().optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  AI_PROVIDER: z.string().optional(),
  EMBEDDING_PROVIDER: z.string().optional(),
  EMBEDDING_MODEL: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().optional(),
  KNOWLEDGE_IMPORT_MAX_BYTES: z.string().optional(),
  FEATURE_PAOID_LINK: z.string().optional().default("false"),
  PAOID_LINK_SIGNING_SECRET: z.string().optional()
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(input: NodeJS.ProcessEnv): AppEnv {
  return envSchema.parse(input);
}
