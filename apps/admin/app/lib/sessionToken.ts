export const ADMIN_COOKIE_NAME = "campus_admin_session";
export const DISCORD_OAUTH_STATE_COOKIE = "campus_admin_oauth_state";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export type AdminSessionPayload = {
  exp: number;
  name: string;
  provider: "discord" | "password";
  sub: string;
};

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

export function getSessionSecret(): string | null {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit) {
    return explicit;
  }
  const fallback = process.env.ADMIN_PASSWORD?.trim();
  return fallback || null;
}

export async function signAdminSession(
  input: Omit<AdminSessionPayload, "exp">,
  secret: string,
  ttlSeconds: number = ADMIN_SESSION_TTL_SECONDS
): Promise<string> {
  const payload: AdminSessionPayload = {
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    name: input.name,
    provider: input.provider,
    sub: input.sub
  };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await computeHmacHex(encoded, secret);
  return `${encoded}.${signature}`;
}

export async function verifyAdminSession(
  token: string | undefined | null,
  secret: string
): Promise<AdminSessionPayload | null> {
  if (!token) {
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

  const expected = await computeHmacHex(encoded, secret);
  if (!constantTimeEqual(signature, expected)) {
    return null;
  }

  const rawBytes = base64UrlToBytes(encoded);
  if (!rawBytes) {
    return null;
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(rawBytes)) as Partial<AdminSessionPayload>;
    if (
      typeof parsed.exp !== "number" ||
      typeof parsed.sub !== "string" ||
      typeof parsed.name !== "string" ||
      (parsed.provider !== "discord" && parsed.provider !== "password")
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      exp: parsed.exp,
      name: parsed.name,
      provider: parsed.provider,
      sub: parsed.sub
    };
  } catch {
    return null;
  }
}

export function generateRandomStateHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}
