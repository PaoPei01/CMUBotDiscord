import { describe, expect, it } from "vitest";
import {
  buildPaoIdExternalIdentitySyncPayload,
  buildPaoIdStartUrl,
  extractPaoIdStartToken,
  generatePaoIdLinkNonce,
  isPaoIdLinkFeatureEnabled,
  isValidDiscordUserId,
  isValidPaoIdSub,
  PAOID_LINK_TOKEN_MAX_TTL_SECONDS,
  signPaoIdLinkStartToken,
  verifyPaoIdLinkStartToken
} from "@campus-qa/shared/paoid";

const TEST_SECRET = "test-paoid-signing-secret-32-chars-min";
const TEST_DISCORD_ID = "1347892298624794727";
const TEST_PAOID_SUB = "A7BB7F49-3CB5-486F-B02F-922D18C978ED";

describe("PaoID link contract (dormant behind FEATURE_PAOID_LINK=false)", () => {
  describe("feature flag guard", () => {
    it("defaults to false for unset or non-true values", () => {
      expect(isPaoIdLinkFeatureEnabled(undefined)).toBe(false);
      expect(isPaoIdLinkFeatureEnabled(null)).toBe(false);
      expect(isPaoIdLinkFeatureEnabled("")).toBe(false);
      expect(isPaoIdLinkFeatureEnabled("false")).toBe(false);
      expect(isPaoIdLinkFeatureEnabled("0")).toBe(false);
      expect(isPaoIdLinkFeatureEnabled("1")).toBe(false);
      expect(isPaoIdLinkFeatureEnabled("yes")).toBe(false);
    });

    it("enables only when explicitly set to true", () => {
      expect(isPaoIdLinkFeatureEnabled(true)).toBe(true);
      expect(isPaoIdLinkFeatureEnabled("true")).toBe(true);
      expect(isPaoIdLinkFeatureEnabled(" TRUE ")).toBe(true);
    });
  });

  describe("HMAC-signed short-lived start token", () => {
    it("signs and verifies a valid token within 10 minutes", async () => {
      const now = 1_798_270_000;
      const nonce = generatePaoIdLinkNonce();
      const token = await signPaoIdLinkStartToken({
        discordUserId: TEST_DISCORD_ID,
        nonce,
        nowSeconds: now,
        secret: TEST_SECRET,
        ttlSeconds: PAOID_LINK_TOKEN_MAX_TTL_SECONDS
      });

      const payload = await verifyPaoIdLinkStartToken(token, TEST_SECRET, now + 120);
      expect(payload).toEqual({
        discord_user_id: TEST_DISCORD_ID,
        exp: now + 600,
        iat: now,
        nonce,
        v: 1
      });
    });

    it("rejects expired tokens", async () => {
      const now = 1_798_270_000;
      const token = await signPaoIdLinkStartToken({
        discordUserId: TEST_DISCORD_ID,
        nowSeconds: now,
        secret: TEST_SECRET,
        ttlSeconds: 300
      });

      expect(await verifyPaoIdLinkStartToken(token, TEST_SECRET, now + 300)).toBeNull();
      expect(await verifyPaoIdLinkStartToken(token, TEST_SECRET, now + 600)).toBeNull();
    });

    it("rejects tampered payloads, wrong signatures, and wrong secrets", async () => {
      const now = 1_798_270_000;
      const token = await signPaoIdLinkStartToken({
        discordUserId: TEST_DISCORD_ID,
        nowSeconds: now,
        secret: TEST_SECRET
      });
      const [encoded = "", signature = ""] = token.split(".");

      expect(
        await verifyPaoIdLinkStartToken(token, "different-secret-value-123456", now + 10)
      ).toBeNull();
      expect(
        await verifyPaoIdLinkStartToken(`${encoded}.deadbeef${signature.slice(8)}`, TEST_SECRET, now + 10)
      ).toBeNull();
      const fakePayload = btoa(
        JSON.stringify({
          discord_user_id: "999999999999999999",
          exp: now + 600,
          iat: now,
          nonce: "1234567890abcdef1234567890abcdef",
          v: 1
        })
      )
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/u, "");
      expect(
        await verifyPaoIdLinkStartToken(`${fakePayload}.${signature}`, TEST_SECRET, now + 10)
      ).toBeNull();
    });

    it("rejects signing with TTL above 10 minutes or non-positive TTL", async () => {
      await expect(
        signPaoIdLinkStartToken({
          discordUserId: TEST_DISCORD_ID,
          secret: TEST_SECRET,
          ttlSeconds: PAOID_LINK_TOKEN_MAX_TTL_SECONDS + 1
        })
      ).rejects.toThrow();

      await expect(
        signPaoIdLinkStartToken({
          discordUserId: TEST_DISCORD_ID,
          secret: TEST_SECRET,
          ttlSeconds: 0
        })
      ).rejects.toThrow();

      await expect(
        signPaoIdLinkStartToken({
          discordUserId: TEST_DISCORD_ID,
          secret: TEST_SECRET,
          ttlSeconds: -30
        })
      ).rejects.toThrow();
    });

    it("builds start URLs without raw discord_user_id and rejects raw discord_user_id params", async () => {
      const token = await signPaoIdLinkStartToken({
        discordUserId: TEST_DISCORD_ID,
        secret: TEST_SECRET
      });

      const startUrl = buildPaoIdStartUrl("https://cmu-bot-discord-admin.vercel.app/login", token);
      const parsed = new URL(startUrl);
      expect(parsed.origin).toBe("https://cmu-bot-discord-admin.vercel.app");
      expect(parsed.pathname).toBe("/api/paoid/start");
      expect(parsed.searchParams.has("discord_user_id")).toBe(false);
      expect(extractPaoIdStartToken(parsed)).toBe(token);

      expect(
        extractPaoIdStartToken(
          new URL(`https://cmu-bot-discord-admin.vercel.app/api/paoid/start?discord_user_id=${TEST_DISCORD_ID}`)
        )
      ).toBeNull();
      expect(
        extractPaoIdStartToken(
          new URL(
            `https://cmu-bot-discord-admin.vercel.app/api/paoid/start?token=${encodeURIComponent(token)}&discord_user_id=${TEST_DISCORD_ID}`
          )
        )
      ).toBeNull();
    });
  });

  describe("external identity sync contract (Zero Duplicate Accounts)", () => {
    it("validates Discord snowflake and PaoID UUID", () => {
      expect(isValidDiscordUserId(TEST_DISCORD_ID)).toBe(true);
      expect(isValidDiscordUserId("not-a-snowflake")).toBe(false);
      expect(isValidPaoIdSub(TEST_PAOID_SUB)).toBe(true);
      expect(isValidPaoIdSub("not-a-uuid")).toBe(false);
    });

    it("builds exact core.external_identities payload without email fields", () => {
      const payload = buildPaoIdExternalIdentitySyncPayload({
        cmuVerified: true,
        discordUserId: TEST_DISCORD_ID,
        facultyCode: " eng ",
        paoidSub: TEST_PAOID_SUB
      });

      expect(payload).toEqual({
        metadata: {
          cmu_verified: true,
          faculty_code: "ENG",
          source: "hello_cmu"
        },
        profile_id: TEST_PAOID_SUB.toLowerCase(),
        provider: "discord",
        provider_user_id: TEST_DISCORD_ID
      });
      expect("email" in payload).toBe(false);
      expect("email_hash" in payload).toBe(false);
      expect("email" in payload.metadata).toBe(false);
      expect("email_hash" in payload.metadata).toBe(false);
    });

    it("rejects invalid discordUserId or paoidSub", () => {
      expect(() =>
        buildPaoIdExternalIdentitySyncPayload({
          cmuVerified: false,
          discordUserId: "123",
          paoidSub: TEST_PAOID_SUB
        })
      ).toThrow();

      expect(() =>
        buildPaoIdExternalIdentitySyncPayload({
          cmuVerified: false,
          discordUserId: TEST_DISCORD_ID,
          paoidSub: "invalid-uuid"
        })
      ).toThrow();
    });
  });
});
