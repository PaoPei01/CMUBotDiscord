import { timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  type AdminSessionPayload,
  getSessionSecret,
  signAdminSession,
  verifyAdminSession
} from "./sessionToken";

const FAILED_ATTEMPTS_WINDOW_MS = 60_000;
const MAX_FAILED_ATTEMPTS = 5;
const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();

function safeEqualsString(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyPassword(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return false;
  }
  return safeEqualsString(candidate, expected);
}

export function isLoginRateLimited(key: string): boolean {
  const entry = failedLoginTracker.get(key);
  if (!entry) {
    return false;
  }
  if (Date.now() > entry.resetAt) {
    failedLoginTracker.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const entry = failedLoginTracker.get(key);
  if (!entry || now > entry.resetAt) {
    failedLoginTracker.set(key, { count: 1, resetAt: now + FAILED_ATTEMPTS_WINDOW_MS });
    return;
  }
  entry.count += 1;
}

export function clearLoginFailures(key: string): void {
  failedLoginTracker.delete(key);
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }
  const cookieValue = cookies().get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSession(cookieValue, secret);
}

export function isAdminAuthenticated(): boolean {
  // Fast synchronous check for presence/format; cryptographic HMAC & exp are enforced by Edge middleware
  // and full async verification is available via getAdminSession().
  const cookieValue = cookies().get(ADMIN_COOKIE_NAME)?.value;
  return Boolean(cookieValue && cookieValue.includes("."));
}

export function requireAdmin(): void {
  if (!isAdminAuthenticated()) {
    redirect("/login");
  }
}

export async function requireAdminSession(): Promise<AdminSessionPayload> {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function assertAdminApiAuth(): Promise<boolean> {
  return Boolean(await getAdminSession());
}

export async function createAdminSession(
  identity: { name: string; provider: "discord" | "password"; sub: string } = {
    name: "admin-password",
    provider: "password",
    sub: "password-admin"
  }
): Promise<void> {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET or ADMIN_PASSWORD is required");
  }
  const token = await signAdminSession(identity, secret, ADMIN_SESSION_TTL_SECONDS);
  cookies().set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    maxAge: ADMIN_SESSION_TTL_SECONDS,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });
}

export function clearAdminSession(): void {
  cookies().delete(ADMIN_COOKIE_NAME);
}

export function isDiscordOAuthEnabled(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID?.trim() &&
      process.env.DISCORD_CLIENT_SECRET?.trim() &&
      process.env.DISCORD_BOT_TOKEN?.trim()
  );
}
