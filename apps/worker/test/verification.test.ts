import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildClusterSelectRow,
  buildVerificationPanelPayload,
  handleFacultyCommandAsync,
  handleVerificationComponentSync,
  handleVerifyPanelCommand
} from "../src/handlers/verificationHandler.js";
import type { WorkerEnv } from "../src/env.js";

afterEach(() => {
  vi.unstubAllGlobals();
});
import {
  generateOtpCode,
  normalizeAndValidateEmail,
  sha256Hex
} from "../src/services/verificationService.js";

describe("verificationService helpers", () => {
  it("accepts valid @cmu.ac.th and subdomain emails", () => {
    expect(normalizeAndValidateEmail("  Somchai_K@CMU.AC.TH ")).toEqual({
      email: "somchai_k@cmu.ac.th",
      ok: true
    });
    expect(normalizeAndValidateEmail("student@elearning.cmu.ac.th")).toEqual({
      email: "student@elearning.cmu.ac.th",
      ok: true
    });
  });

  it("rejects non-CMU or malformed emails", () => {
    const gmail = normalizeAndValidateEmail("student@gmail.com");
    expect(gmail.ok).toBe(false);

    const fakeDomain = normalizeAndValidateEmail("student@notcmu.ac.th");
    expect(fakeDomain.ok).toBe(false);

    const malformed = normalizeAndValidateEmail("invalid-email");
    expect(malformed.ok).toBe(false);
  });

  it("generates a 6-digit numeric OTP", () => {
    const otp = generateOtpCode();
    expect(otp).toMatch(/^\d{6}$/u);
  });

  it("hashes values deterministically with salt using SHA-256", async () => {
    const h1 = await sha256Hex("somchai@cmu.ac.th", "salt-1");
    const h2 = await sha256Hex("somchai@cmu.ac.th", "salt-1");
    const h3 = await sha256Hex("somchai@cmu.ac.th", "salt-2");
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});

describe("verificationHandler sync responses", () => {
  it("builds a 3-button Hybrid verification panel and 3-cluster select menu", () => {
    const panel = buildVerificationPanelPayload();
    expect(panel.components[0]?.components).toHaveLength(3);

    const clusterRow = buildClusterSelectRow();
    const select = clusterRow.components[0];
    expect(select?.type).toBe(3);
    if (select?.type === 3) {
      expect(select.options).toHaveLength(3);
    }
  });

  it("restricts /verify-panel to Administrator permission", async () => {
    const denied = handleVerifyPanelCommand({
      application_id: "app-1",
      id: "int-1",
      member: { permissions: "0" },
      token: "tok-1",
      type: 2
    });
    const deniedJson: { data: { flags?: number } } = await denied.json();
    expect(deniedJson.data.flags).toBe(64);

    const allowed = handleVerifyPanelCommand({
      application_id: "app-1",
      id: "int-2",
      member: { permissions: "8" },
      token: "tok-2",
      type: 2
    });
    const allowedJson: { data: { embeds?: unknown[] }; type: number } = await allowed.json();
    expect(allowedJson.type).toBe(4);
    expect(allowedJson.data.embeds).toHaveLength(1);
  });

  it("opens modals for CMU, OTP, Outsider, and Special buttons", async () => {
    for (const customId of [
      "verify:start_cmu",
      "verify:open_otp_modal",
      "verify:start_outsider",
      "verify:start_special"
    ]) {
      const response = handleVerificationComponentSync({
        application_id: "app-1",
        data: { custom_id: customId },
        id: "int-3",
        token: "tok-3",
        type: 3
      });
      expect(response).not.toBeNull();
      const body: { type: number } | undefined = await response?.json();
      expect(body?.type).toBe(9);
    }
  });
});

describe("handleFacultyCommandAsync", () => {
  const env: WorkerEnv = {
    DISCORD_APPLICATION_ID: "app-1",
    DISCORD_PUBLIC_KEY: "pub-1",
    SUPABASE_SERVICE_ROLE_KEY: "srk",
    SUPABASE_URL: "https://example.supabase.co"
  };

  it("rejects unverified or outsider users", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              discord_user_id: "u1",
              faculty_code: null,
              guild_id: "g1",
              status: "approved",
              user_type: "outsider"
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    vi.stubGlobal("fetch", fetchMock);

    await handleFacultyCommandAsync(
      {
        application_id: "app-1",
        guild_id: "g1",
        id: "i1",
        member: { user: { id: "u1" } },
        token: "tok-1",
        type: 2
      },
      env
    );

    const patchCall = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(patchCall[1].body).toContain("Dek CMU");
  });

  it("returns the cluster select menu for approved Dek CMU users", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              discord_user_id: "u2",
              faculty_code: "ENG",
              guild_id: "g1",
              status: "approved",
              user_type: "dek_cmu"
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    vi.stubGlobal("fetch", fetchMock);

    await handleFacultyCommandAsync(
      {
        application_id: "app-1",
        guild_id: "g1",
        id: "i2",
        member: { user: { id: "u2" } },
        token: "tok-2",
        type: 2
      },
      env
    );

    const patchCall = fetchMock.mock.calls[1] as [string, RequestInit];
    const body = typeof patchCall[1].body === "string" ? patchCall[1].body : "";
    expect(body).toContain("verify:select_cluster");
    expect(body).toContain("ENG");
  });
});
