/**
 * Zero-dependency Discord <-> PaoID linking contract & signed start-token helpers.
 * Uses Web Crypto API only so it is safe across Cloudflare Workers, Next.js, and Node.
 *
 * Dormant behind FEATURE_PAOID_LINK=false until explicitly enabled.
 * Zero Duplicate Accounts rule:
 * - Always key identity links by discord_user_id <-> paoid_sub (UUID).
 * - Never link or merge accounts by @cmu.ac.th email (verifications.email_hash is
 *   strictly for Dek CMU status checks and anti-impersonation).
 * - Always register the link in SALAPAO STUDIO core.external_identities
 *   (provider = "discord", provider_user_id = discord_user_id, profile_id = paoid_sub).
 */

export const PAOID_LINK_FEATURE_FLAG_ENV = "FEATURE_PAOID_LINK";
export const PAOID_LINK_TOKEN_MAX_TTL_SECONDS = 600;
export const PAOID_LINK_TOKEN_DEFAULT_TTL_SECONDS = 600;

export type PaoIdLinkStatus = "pending" | "linked" | "unlinked";
export type PaoIdLinkedVia = "discord_command" | "paoid_oauth" | "admin";

export type PaoIdNotifyPrefs = {
  dm_demands: boolean;
  dm_reminders: boolean;
  dm_sales: boolean;
};

export const DEFAULT_PAOID_NOTIFY_PREFS: PaoIdNotifyPrefs = {
  dm_demands: false,
  dm_reminders: false,
  dm_sales: false
};

export type PaoIdLinkRecord = {
  cmu_synced_at: string | null;
  created_at: string;
  discord_user_id: string;
  link_status: PaoIdLinkStatus;
  linked_at: string | null;
  linked_via: PaoIdLinkedVia | null;
  notify_prefs: PaoIdNotifyPrefs;
  paoid_handle: string | null;
  paoid_sub: string | null;
  unlinked_at: string | null;
  updated_at: string;
};

export type PaoIdExternalIdentityMetadata = {
  cmu_verified: boolean;
  faculty_code: string | null;
  source: "hello_cmu";
};

export type PaoIdExternalIdentitySyncPayload = {
  metadata: PaoIdExternalIdentityMetadata;
  profile_id: string;
  provider: "discord";
  provider_user_id: string;
};

export type PaoIdLinkStartTokenPayload = {
  discord_user_id: string;
  exp: number;
  iat: number;
  nonce: string;
  v: 1;
};

const DISCORD_SNOWFLAKE_RE = /^\d{17,20}$/u;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const MAX_FUTURE_CLOCK_SKEW_SECONDS = 60;

export function isPaoIdLinkFeatureEnabled(
  rawValue: string | boolean | null | undefined
): boolean {
  if (rawValue === true) {
    return true;
  }
  if (typeof rawValue !== "string") {
    return false;
  }
  return rawValue.trim().toLowerCase() === "true";
}

export function isValidDiscordUserId(value: string): boolean {
  return DISCORD_SNOWFLAKE_RE.test(value.trim());
}

export function isValidPaoIdSub(value: string): boolean {
  return UUID_RE.test(value.trim());
}

export function buildPaoIdExternalIdentitySyncPayload(input: {
  cmuVerified: boolean;
  discordUserId: string;
  facultyCode?: string | null;
  paoidSub: string;
}): PaoIdExternalIdentitySyncPayload {
  const discordUserId = input.discordUserId.trim();
  const paoidSub = input.paoidSub.trim().toLowerCase();

  if (!isValidDiscordUserId(discordUserId)) {
    throw new Error("Invalid Discord user ID for PaoID external identity sync");
  }
  if (!isValidPaoIdSub(paoidSub)) {
    throw new Error("Invalid paoid_sub UUID for PaoID external identity sync");
  }

  const facultyCode = input.facultyCode?.trim().toUpperCase() || null;

  return {
    metadata: {
      cmu_verified: Boolean(input.cmuVerified),
      faculty_code: facultyCode,
      source: "hello_cmu"
    },
    profile_id: paoidSub,
    provider: "discord",
    provider_user_id: discordUserId
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replaceAll("-", "+").replaceAll("_", "/");
    const padLength = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLength));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < left.length; i += 1) {
    mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return mismatch === 0;
}

async function computeHmacHex(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return bytesToHex(new Uint8Array(sig));
}

export function generatePaoIdLinkNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function signPaoIdLinkStartToken(input: {
  discordUserId: string;
  nonce?: string;
  nowSeconds?: number;
  secret: string;
  ttlSeconds?: number;
}): Promise<string> {
  const discordUserId = input.discordUserId.trim();
  const secret = input.secret.trim();
  const nonce = (input.nonce ?? generatePaoIdLinkNonce()).trim();
  const ttlSeconds = input.ttlSeconds ?? PAOID_LINK_TOKEN_DEFAULT_TTL_SECONDS;
  const iat = input.nowSeconds ?? Math.floor(Date.now() / 1000);

  if (!isValidDiscordUserId(discordUserId)) {
    throw new Error("Invalid Discord user ID");
  }
  if (!secret) {
    throw new Error("PAOID link signing secret is required");
  }
  if (nonce.length < 16) {
    throw new Error("PaoID link nonce must be at least 16 characters");
  }
  if (
    !Number.isInteger(ttlSeconds) ||
    ttlSeconds <= 0 ||
    ttlSeconds > PAOID_LINK_TOKEN_MAX_TTL_SECONDS
  ) {
    throw new Error(
      `PaoID link token TTL must be an integer between 1 and ${PAOID_LINK_TOKEN_MAX_TTL_SECONDS} seconds`
    );
  }

  const payload: PaoIdLinkStartTokenPayload = {
    discord_user_id: discordUserId,
    exp: iat + ttlSeconds,
    iat,
    nonce,
    v: 1
  };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await computeHmacHex(encoded, secret);
  return `${encoded}.${signature}`;
}

export async function verifyPaoIdLinkStartToken(
  token: string | null | undefined,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<PaoIdLinkStartTokenPayload | null> {
  const trimmedSecret = secret.trim();
  if (!token || !trimmedSecret) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encoded = "", signature = ""] = parts;
  if (!encoded || !signature) {
    return null;
  }

  const expected = await computeHmacHex(encoded, trimmedSecret);
  if (!constantTimeEqual(signature, expected)) {
    return null;
  }

  const rawBytes = base64UrlToBytes(encoded);
  if (!rawBytes) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(rawBytes)
    ) as Partial<PaoIdLinkStartTokenPayload>;
    if (
      parsed.v !== 1 ||
      typeof parsed.discord_user_id !== "string" ||
      !isValidDiscordUserId(parsed.discord_user_id) ||
      typeof parsed.nonce !== "string" ||
      parsed.nonce.length < 16 ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number" ||
      !Number.isInteger(parsed.iat) ||
      !Number.isInteger(parsed.exp)
    ) {
      return null;
    }

    const lifetime = parsed.exp - parsed.iat;
    if (lifetime <= 0 || lifetime > PAOID_LINK_TOKEN_MAX_TTL_SECONDS) {
      return null;
    }
    if (parsed.exp <= nowSeconds) {
      return null;
    }
    if (parsed.iat > nowSeconds + MAX_FUTURE_CLOCK_SKEW_SECONDS) {
      return null;
    }

    return {
      discord_user_id: parsed.discord_user_id,
      exp: parsed.exp,
      iat: parsed.iat,
      nonce: parsed.nonce,
      v: 1
    };
  } catch {
    return null;
  }
}

export function buildPaoIdStartUrl(baseUrl: string, signedToken: string): string {
  const trimmedToken = signedToken.trim();
  if (!trimmedToken) {
    throw new Error("Signed PaoID link token is required");
  }
  const origin = new URL(baseUrl).origin;
  return `${origin}/api/paoid/start?token=${encodeURIComponent(trimmedToken)}`;
}

export function extractPaoIdStartToken(urlOrParams: URL | URLSearchParams): string | null {
  const params = urlOrParams instanceof URL ? urlOrParams.searchParams : urlOrParams;
  if (params.has("discord_user_id")) {
    return null;
  }
  const token = params.get("token")?.trim();
  return token ? token : null;
}
