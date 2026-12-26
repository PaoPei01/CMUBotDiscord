import type { WorkerEnv } from "../env.js";

export type GatewayKeepAliveResult = {
  ok: boolean;
  skipped?: boolean;
  status?: number;
};

export async function runGatewayKeepAliveCron(
  env: WorkerEnv,
  fetchImpl: typeof fetch = fetch
): Promise<GatewayKeepAliveResult> {
  const healthUrl = env.GATEWAY_HEALTH_URL?.trim();
  if (!healthUrl) {
    return { ok: true, skipped: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetchImpl(healthUrl, {
      headers: {
        "User-Agent": "campus-discord-qa-bot-keepalive/1.0"
      },
      method: "GET",
      signal: controller.signal
    });
    return {
      ok: response.ok,
      status: response.status
    };
  } catch (error) {
    console.error("Gateway keep-alive ping failed:", error);
    return { ok: false };
  } finally {
    clearTimeout(timeout);
  }
}
