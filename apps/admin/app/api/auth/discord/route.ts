import { NextResponse, type NextRequest } from "next/server";

import {
  DISCORD_OAUTH_STATE_COOKIE,
  generateRandomStateHex
} from "../../../lib/sessionToken";

export function GET(request: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.redirect(new URL("/login?error=oauth-disabled", request.url));
  }

  const state = generateRandomStateHex();
  const redirectUri = `${request.nextUrl.origin}/api/auth/discord/callback`;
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
