import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildClusterSelectRow,
  buildVerificationPanelPayload,
  buildYearSelectRow,
  handleFacultyCommandAsync,
  handleVerificationComponentSync,
  handleVerificationModalAsync,
  handleVerificationSelectAsync,
  handleVerifyPanelCommand,
  handleYearCommandAsync
} from "../src/handlers/verificationHandler.js";
import type { WorkerEnv } from "../src/env.js";

afterEach(() => {
  vi.unstubAllGlobals();
});
import {
  generateOtpCode,
  getEffectiveEmailDomainRules,
  getOtpCooldownRemainingSeconds,
  matchEmailDomainRule,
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

  it("computes remaining OTP cooldown seconds accurately", () => {
    const now = Date.parse("2026-12-25T12:01:00Z");
    expect(getOtpCooldownRemainingSeconds("2026-12-25T12:00:35Z", now)).toBe(35);
    expect(getOtpCooldownRemainingSeconds("2026-12-25T11:59:59Z", now)).toBe(0);
  });
});

describe("verificationHandler sync responses", () => {
  it("builds a 3-button Hybrid verification panel with PDPA notice and 3-cluster select menu", () => {
    const panel = buildVerificationPanelPayload();
    expect(panel.components[0]?.components).toHaveLength(3);
    expect(panel.embeds[0]?.title).toContain("Unofficial");
    expect(panel.embeds[0]?.description).toContain("ไม่ใช่ช่องทางทางการ");
    expect(panel.embeds[0]?.fields.some((field) => field.name.includes("PDPA"))).toBe(true);
    expect(panel.embeds[0]?.footer?.text).toContain("Unofficial");

    const clusterRow = buildClusterSelectRow();
    const select = clusterRow.components[0];
    expect(select?.type).toBe(3);
    if (select?.type === 3) {
      expect(select.options).toHaveLength(3);
    }

    const yearRow = buildYearSelectRow();
    const yearSelect = yearRow.components[0];
    expect(yearSelect?.type).toBe(3);
    if (yearSelect?.type === 3) {
      expect(yearSelect.options).toHaveLength(8);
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
      "verify:open_otp_modal:ENG:y3",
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
      const body: {
        data?: {
          components?: Array<{
            components: Array<{ custom_id: string; label?: string; placeholder?: string }>;
          }>;
          custom_id?: string;
          title?: string;
        };
        type: number;
      } | undefined = await response?.json();
      expect(body?.type).toBe(9);
      expect((body?.data?.title ?? "").length).toBeLessThanOrEqual(45);
      for (const row of body?.data?.components ?? []) {
        for (const field of row.components) {
          expect((field.label ?? "").length).toBeLessThanOrEqual(45);
          expect((field.placeholder ?? "").length).toBeLessThanOrEqual(100);
        }
      }
      if (customId === "verify:start_cmu") {
        expect(body?.data?.components?.some((r) => r.components[0]?.custom_id === "student_prefix")).toBe(true);
      }
      if (customId === "verify:open_otp_modal:ENG:y3") {
        expect(body?.data?.custom_id).toBe("verify:modal_cmu_otp:ENG:y3");
      }
      if (customId === "verify:start_outsider") {
        expect(body?.data?.components?.some((r) => r.components[0]?.custom_id === "rule_confirm")).toBe(true);
      }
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

describe("handleYearCommandAsync and verify:select_year", () => {
  const env: WorkerEnv = {
    DISCORD_APPLICATION_ID: "app-1",
    DISCORD_BOT_TOKEN: "bot-tok",
    DISCORD_PUBLIC_KEY: "pub-1",
    SUPABASE_SERVICE_ROLE_KEY: "srk",
    SUPABASE_URL: "https://example.supabase.co"
  };

  it("rejects outsider users for /year", async () => {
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
              user_type: "outsider",
              year_level: null
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await handleYearCommandAsync(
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

  it("shows the year select menu for approved Dek CMU users", async () => {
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
              user_type: "dek_cmu",
              year_level: "y2"
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await handleYearCommandAsync(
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
    expect(body).toContain("verify:select_year");
    expect(body).toContain("ปี 2");
  });

  it("swaps old/new year roles and persists year_level on verify:select_year", async () => {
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
              user_type: "dek_cmu",
              year_level: "y1"
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              guild_id: "g1",
              year_role_ids: { y1: "r-y1", y2: "r-y2" }
            }
          ]),
          { status: 200 }
        )
      )
      // 3. consumeOtpRecord
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "otp-cu" }]), { status: 200 }))
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await handleVerificationSelectAsync(
      {
        application_id: "app-1",
        data: { custom_id: "verify:select_year", values: ["y2"] },
        guild_id: "g1",
        id: "i3",
        member: { user: { id: "u2" } },
        token: "tok-3",
        type: 3
      },
      env
    );

    const calls = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit | undefined;
      return {
        body: typeof init?.body === "string" ? init.body : "",
        method: init?.method ?? "GET",
        url: String(call[0])
      };
    });

    expect(calls.some((c) => c.method === "DELETE" && c.url.includes("/u2/roles/r-y1"))).toBe(true);
    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u2/roles/r-y2"))).toBe(true);
    expect(calls.some((c) => c.method === "PATCH" && c.url.includes("verifications") && c.body.includes('"y2"'))).toBe(true);
  });

  it("auto-assigns Dek CMU + faculty + year roles when OTP modal includes prefix hints", async () => {
    const otpCode = "123456";
    const otpHash = await sha256Hex(otpCode, "g1");
    const fetchMock = vi
      .fn()
      // 1. getGuildSettings
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              dek_cmu_role_id: "r-dek",
              guild_id: "g1",
              outsider_role_id: "r-out",
              unverified_role_id: "r-unv",
              year_role_ids: { y2: "r-y2" }
            }
          ]),
          { status: 200 }
        )
      )
      // 2. getLatestActiveOtp
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              attempts: 0,
              consumed_at: null,
              created_at: new Date().toISOString(),
              discord_user_id: "u9",
              email_hash: "eh-9",
              expires_at: new Date(Date.now() + 600_000).toISOString(),
              guild_id: "g1",
              id: "otp-9",
              nickname: "Mint",
              otp_hash: otpHash
            }
          ]),
          { status: 200 }
        )
      )
      // 3. consumeOtpRecord
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "otp-9" }]), { status: 200 }))
      // 4. getFacultyByCode("ENG")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              code: "ENG",
              discord_role_id: "r-eng",
              name_en: "Faculty of Engineering",
              name_th: "คณะวิศวกรรมศาสตร์"
            }
          ]),
          { status: 200 }
        )
      )
      // 5+ upsert, role calls, response edit
      .mockResolvedValue(new Response(null, { status: 204 }));

    vi.stubGlobal("fetch", fetchMock);

    await handleVerificationModalAsync(
      {
        application_id: "app-1",
        data: {
          components: [{ components: [{ custom_id: "otp", type: 4, value: otpCode }], type: 1 }],
          custom_id: "verify:modal_cmu_otp:ENG:y2"
        },
        guild_id: "g1",
        id: "m1",
        member: { user: { id: "u9" } },
        token: "tok-9",
        type: 5
      },
      env
    );

    const calls = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit | undefined;
      return {
        body: typeof init?.body === "string" ? init.body : "",
        method: init?.method ?? "GET",
        url: String(call[0])
      };
    });

    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u9/roles/r-dek"))).toBe(true);
    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u9/roles/r-eng"))).toBe(true);
    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u9/roles/r-y2"))).toBe(true);
    expect(calls.some((c) => c.method === "DELETE" && c.url.includes("/u9/roles/r-unv"))).toBe(true);
    expect(
      calls.some(
        (c) =>
          c.method === "POST" &&
          c.url.includes("verifications?on_conflict") &&
          c.body.includes('"faculty_code":"ENG"') &&
          c.body.includes('"year_level":"y2"')
      )
    ).toBe(true);
  });

  it("matches custom email domain rules and grants partner university role (e.g. Dek CU)", async () => {
    const rules = getEffectiveEmailDomainRules({
      allowed_email_domains: ["cmu.ac.th"],
      dek_cmu_role_id: "r-dek-cmu",
      email_domain_rules: [
        {
          allow_faculty_selection: true,
          domain: "cmu.ac.th",
          enabled: true,
          label: "Dek CMU",
          role_id: "r-dek-cmu"
        },
        {
          allow_faculty_selection: false,
          domain: "chula.ac.th",
          enabled: true,
          label: "Dek CU",
          role_id: "r-dek-cu"
        },
        {
          allow_faculty_selection: false,
          domain: "ku.th",
          enabled: false,
          label: "Dek KU",
          role_id: "r-dek-ku"
        }
      ]
    });

    expect(matchEmailDomainRule("690610661@cmu.ac.th", rules)?.label).toBe("Dek CMU");
    expect(matchEmailDomainRule("student@student.chula.ac.th", rules)?.label).toBe("Dek CU");
    expect(matchEmailDomainRule("student@ku.th", rules, true)).toBeNull();

    const otpCode = "654321";
    const otpHash = await sha256Hex(otpCode, "g1");
    const fetchMock = vi
      .fn()
      // 1. getGuildSettings
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              allowed_email_domains: ["cmu.ac.th", "chula.ac.th"],
              dek_cmu_role_id: "r-dek-cmu",
              email_domain_rules: rules,
              guild_id: "g1",
              outsider_role_id: "r-out",
              unverified_role_id: "r-unv"
            }
          ]),
          { status: 200 }
        )
      )
      // 2. getLatestActiveOtp
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              attempts: 0,
              created_at: new Date().toISOString(),
              discord_user_id: "u-cu",
              email_hash: "hash-cu",
              expires_at: new Date(Date.now() + 60_000).toISOString(),
              guild_id: "g1",
              id: "otp-cu",
              nickname: "ChulaFriend",
              otp_hash: otpHash
            }
          ]),
          { status: 200 }
        )
      )
      // 3. consumeOtpRecord
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "otp-cu" }]), { status: 200 }))
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await handleVerificationModalAsync(
      {
        application_id: "app-1",
        data: {
          components: [{ components: [{ custom_id: "otp", type: 4, value: otpCode }], type: 1 }],
          custom_id: "verify:modal_cmu_otp:-:-:chula.ac.th"
        },
        guild_id: "g1",
        id: "m-cu",
        member: { user: { id: "u-cu" } },
        token: "tok-cu",
        type: 5
      },
      env
    );

    const calls = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit | undefined;
      return {
        body: typeof init?.body === "string" ? init.body : "",
        method: init?.method ?? "GET",
        url: String(call[0])
      };
    });

    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u-cu/roles/r-dek-cu"))).toBe(
      true
    );
    expect(calls.some((c) => c.method === "PUT" && c.url.includes("/u-cu/roles/r-dek-cmu"))).toBe(
      false
    );
    expect(calls.some((c) => c.method === "DELETE" && c.url.includes("/u-cu/roles/r-unv"))).toBe(
      true
    );
    expect(
      calls.some(
        (c) =>
          c.method === "POST" &&
          c.url.includes("verifications?on_conflict") &&
          c.body.includes('"email_domain":"chula.ac.th"')
      )
    ).toBe(true);
  });

  it("blocks approved Dek CMU from overwriting their status via outsider modal", async () => {
    const fetchMock = vi
      .fn()
      // 1. getGuildSettings
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ guild_id: "g1", outsider_auto_approve: true }]), {
          status: 200
        })
      )
      // 2. getVerificationByUser
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              discord_user_id: "u-dek",
              faculty_code: "ENG",
              guild_id: "g1",
              status: "approved",
              user_type: "dek_cmu",
              year_level: "y2"
            }
          ]),
          { status: 200 }
        )
      )
      // 3. editOriginalInteractionResponse
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await handleVerificationModalAsync(
      {
        application_id: "app-1",
        data: {
          components: [
            { components: [{ custom_id: "nickname", type: 4, value: "Test" }], type: 1 },
            { components: [{ custom_id: "source_note", type: 4, value: "Friend" }], type: 1 },
            { components: [{ custom_id: "rule_confirm", type: 4, value: "ยอมรับ" }], type: 1 }
          ],
          custom_id: "verify:modal_outsider"
        },
        guild_id: "g1",
        id: "m-block",
        member: { user: { id: "u-dek" } },
        token: "tok-block",
        type: 5
      },
      env
    );

    const calls = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit | undefined;
      return {
        body: typeof init?.body === "string" ? init.body : "",
        method: init?.method ?? "GET",
        url: String(call[0])
      };
    });
    expect(calls.some((c) => c.method === "POST" && c.url.includes("verifications"))).toBe(false);
    expect(calls[2]?.body).toContain("Dek CMU");
  });

  it("blocks duplicate pending special verification requests", async () => {
    const fetchMock = vi
      .fn()
      // 1. getGuildSettings
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ guild_id: "g1", verify_review_channel_id: "ch-rev" }]), {
          status: 200
        })
      )
      // 2. getVerificationByUser
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              discord_user_id: "u-pend",
              guild_id: "g1",
              status: "pending",
              user_type: "dek_cmu"
            }
          ]),
          { status: 200 }
        )
      )
      // 3. editOriginalInteractionResponse
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await handleVerificationModalAsync(
      {
        application_id: "app-1",
        data: {
          components: [
            { components: [{ custom_id: "nickname", type: 4, value: "Pend" }], type: 1 },
            { components: [{ custom_id: "profile_hint", type: 4, value: "ศิษย์เก่า" }], type: 1 },
            { components: [{ custom_id: "reason", type: 4, value: "เมลหมดอายุ" }], type: 1 }
          ],
          custom_id: "verify:modal_special"
        },
        guild_id: "g1",
        id: "m-pend",
        member: { user: { id: "u-pend" } },
        token: "tok-pend",
        type: 5
      },
      env
    );

    const calls = fetchMock.mock.calls.map((call) => {
      const init = call[1] as RequestInit | undefined;
      return {
        body: typeof init?.body === "string" ? init.body : "",
        method: init?.method ?? "GET",
        url: String(call[0])
      };
    });
    expect(calls.some((c) => c.method === "POST" && c.url.includes("messages"))).toBe(false);
    expect(calls[2]?.body).toContain("รอแอดมินตรวจสอบอยู่แล้ว");
  });
});
