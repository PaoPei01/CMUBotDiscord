import type { SupabaseFetchClient } from "./supabaseClient.js";

export const ASK_COOLDOWN_SECONDS = 10;
export const ASK_WINDOW_SECONDS = 300;
export const ASK_MAX_REQUESTS_PER_WINDOW = 5;

export type AskRateLimitResult =
  | { allowed: true }
  | {
      allowed: false;
      reason: "cooldown" | "window";
      retryAfterSeconds: number;
    };

export function evaluateAskRateLimit(
  recentTimestampsIso: string[],
  nowMs: number = Date.now()
): AskRateLimitResult {
  const windowMs = ASK_WINDOW_SECONDS * 1000;
  const cooldownMs = ASK_COOLDOWN_SECONDS * 1000;

  const recentMs = recentTimestampsIso
    .map((iso) => Date.parse(iso))
    .filter((ms) => Number.isFinite(ms) && nowMs - ms < windowMs && ms <= nowMs + 5_000)
    .sort((a, b) => b - a);

  const latestMs = recentMs[0];
  if (latestMs !== undefined) {
    const elapsedMs = Math.max(0, nowMs - latestMs);
    if (elapsedMs < cooldownMs) {
      return {
        allowed: false,
        reason: "cooldown",
        retryAfterSeconds: Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000))
      };
    }
  }

  if (recentMs.length >= ASK_MAX_REQUESTS_PER_WINDOW) {
    const oldestInLimitMs = recentMs[ASK_MAX_REQUESTS_PER_WINDOW - 1];
    const waitMs =
      oldestInLimitMs !== undefined ? Math.max(1000, oldestInLimitMs + windowMs - nowMs) : windowMs;
    return {
      allowed: false,
      reason: "window",
      retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000))
    };
  }

  return { allowed: true };
}

export async function checkUserAskRateLimit(
  supabase: SupabaseFetchClient,
  discordUserId: string,
  nowMs: number = Date.now()
): Promise<AskRateLimitResult> {
  const windowStartIso = new Date(nowMs - ASK_WINDOW_SECONDS * 1000).toISOString();
  try {
    const rows = await supabase.request<Array<{ created_at: string }>>(
      `question_logs?discord_user_id=eq.${encodeURIComponent(discordUserId)}&created_at=gte.${encodeURIComponent(windowStartIso)}&select=created_at&order=created_at.desc&limit=${ASK_MAX_REQUESTS_PER_WINDOW}`
    );
    return evaluateAskRateLimit(
      rows.map((row) => row.created_at),
      nowMs
    );
  } catch (error) {
    console.warn("Ask rate limit check failed open", {
      error: error instanceof Error ? error.message : String(error)
    });
    return { allowed: true };
  }
}
