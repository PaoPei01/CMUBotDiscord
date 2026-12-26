import { NextResponse, type NextRequest } from "next/server";

import {
  DISCORD_OAUTH_STATE_COOKIE,
  generateRandomStateHex
} from "../../../lib/sessionToken";

function resolveAllowedOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/u, "");
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const allowedHosts = new Set<string>([
    "cmu-bot-discord-admin.vercel.app",
    "localhost:3000",
    "127.0.0.1:3000",
    ...(vercelUrl ? [vercelUrl] : [])
  ]);
  const host = request.nextUrl.host;
  if (allowedHosts.has(host)) {
    return request.nextUrl.origin;
  }
  return "https://cmu-bot-discord-admin.vercel.app";
}

export function GET(request: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.redirect(new URL("/login?error=oauth-disabled", request.url));
  }

  const state = generateRandomStateHex();
  const origin = resolveAllowedOrigin(request);
  const redirectUri = `${origin}/api/auth/discord/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify",
    state
  });

  const response = NextResponse.redirect(
    `https://discord.com/oauth2/authorize?${params.toString()}`
  );
  response.cookies.set(DISCORD_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    maxAge: 300,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });
  return response;
}
