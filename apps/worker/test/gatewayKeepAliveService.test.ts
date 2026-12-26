import { describe, expect, it, vi } from "vitest";

import type { WorkerEnv } from "../src/env.js";
import { runGatewayKeepAliveCron } from "../src/services/gatewayKeepAliveService.js";

const baseEnv: WorkerEnv = {
  DISCORD_APPLICATION_ID: "app-id",
  DISCORD_PUBLIC_KEY: "pub-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
  SUPABASE_URL: "https://example.supabase.co"
};

describe("runGatewayKeepAliveCron", () => {
  it("skips when GATEWAY_HEALTH_URL is not configured", async () => {
    const fetchMock = vi.fn();
    const result = await runGatewayKeepAliveCron(baseEnv, fetchMock);

    expect(result).toEqual({ ok: true, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pings configured health endpoint and returns status", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("OK", { status: 200 }));
    const result = await runGatewayKeepAliveCron(
      { ...baseEnv, GATEWAY_HEALTH_URL: "https://cmu-bot-gateway.onrender.com/health" },
      fetchMock
    );

    expect(result).toEqual({ ok: true, status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://cmu-bot-gateway.onrender.com/health");
  });

  it("returns ok:false gracefully on network error", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("timeout"));
    const result = await runGatewayKeepAliveCron(
      { ...baseEnv, GATEWAY_HEALTH_URL: "https://cmu-bot-gateway.onrender.com/health" },
      fetchMock
    );

    expect(result).toEqual({ ok: false });
  });
});
