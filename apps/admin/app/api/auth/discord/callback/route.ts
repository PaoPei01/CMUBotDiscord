import { NextResponse, type NextRequest } from "next/server";

import { createAdminSession } from "../../../../lib/auth";
import { DISCORD_OAUTH_STATE_COOKIE } from "../../../../lib/sessionToken";
import { getGuildSettingsById } from "../../../../lib/verificationDb";

const ADMINISTRATOR_BIT = 0x8n;
const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

export async function GET(request: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const clientSecret = process.env.DISCORD_CLIENT_SECRET?.trim();
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();

  if (!clientId || !clientSecret || !botToken) {
    return NextResponse.redirect(new URL("/login?error=oauth-disabled", request.url));
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = request.cookies.get(DISCORD_OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(new URL("/login?error=oauth-state", request.url));
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const allowedHosts = new Set<string>([
    "cmu-bot-discord-admin.vercel.app",
    "localhost:3000",
    "127.0.0.1:3000",
    ...(vercelUrl ? [vercelUrl] : [])
  ]);
  const origin = configured
    ? configured.replace(/\/$/u, "")
    : allowedHosts.has(request.nextUrl.host)
      ? request.nextUrl.origin
      : "https://cmu-bot-discord-admin.vercel.app";
  const redirectUri = `${origin}/api/auth/discord/callback`;

  try {
    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri
      }),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "DiscordBot (https://cmu-bot-discord-admin.vercel.app, 1.0)"
      },
      method: "POST"
    });
    if (!tokenRes.ok) {
      let discordError = "";
      let discordDesc = "";
      try {
        const errBody = (await tokenRes.json()) as {
          error?: string;
          error_description?: string;
        };
        discordError = errBody.error ?? "";
        discordDesc = errBody.error_description ?? "";
      } catch {
        // ignore non-json error body
      }
      console.error("[discord-oauth] token exchange failed", {
        discordDesc,
        discordError,
        redirectUri,
        status: tokenRes.status
      });
      if (discordError === "invalid_client") {
        return NextResponse.redirect(new URL("/login?error=oauth-invalid-client", origin));
      }
      if (discordError === "invalid_grant") {
        return NextResponse.redirect(new URL("/login?error=oauth-invalid-grant", origin));
      }
      return NextResponse.redirect(new URL("/login?error=oauth-token", origin));
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth-token", request.url));
    }

    const discordHeaders = {
      Accept: "application/json",
      "User-Agent": "DiscordBot (https://cmu-bot-discord-admin.vercel.app, 1.0)"
    };

    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { ...discordHeaders, Authorization: `Bearer ${tokenJson.access_token}` }
    });
    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth-user", origin));
    }
    const userJson = (await userRes.json()) as {
      global_name?: string | null;
      id: string;
      username: string;
    };

    const [memberRes, guildRes, settings] = await Promise.all([
      fetch(
        `https://discord.com/api/v10/guilds/${DEFAULT_GUILD_ID}/members/${userJson.id}`,
        { headers: { ...discordHeaders, Authorization: `Bot ${botToken}` } }
      ),
      fetch(`https://discord.com/api/v10/guilds/${DEFAULT_GUILD_ID}`, {
        headers: { ...discordHeaders, Authorization: `Bot ${botToken}` }
      }),
      getGuildSettingsById(DEFAULT_GUILD_ID)
    ]);

    if (!memberRes.ok) {
      return NextResponse.redirect(new URL("/login?error=not-staff", origin));
    }

    const memberJson = (await memberRes.json()) as { roles?: string[] };
    const memberRoles = memberJson.roles ?? [];
    let isAuthorized = Boolean(
      settings?.staff_role_id && memberRoles.includes(settings.staff_role_id)
    );

    if (guildRes.ok) {
      const guildJson = (await guildRes.json()) as { owner_id?: string };
      if (guildJson.owner_id === userJson.id) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      const rolesRes = await fetch(
        `https://discord.com/api/v10/guilds/${DEFAULT_GUILD_ID}/roles`,
        { headers: { ...discordHeaders, Authorization: `Bot ${botToken}` } }
      );
      if (rolesRes.ok) {
        const allRoles = (await rolesRes.json()) as Array<{ id: string; permissions: string }>;
        for (const role of allRoles) {
          if (memberRoles.includes(role.id)) {
            try {
              if ((BigInt(role.permissions) & ADMINISTRATOR_BIT) === ADMINISTRATOR_BIT) {
                isAuthorized = true;
                break;
              }
            } catch {
              // ignore malformed permissions string
            }
          }
        }
      }
    }

    if (!isAuthorized) {
      return NextResponse.redirect(new URL("/login?error=not-staff", origin));
    }

    await createAdminSession({
      name: `discord:${userJson.username}`,
      provider: "discord",
      sub: userJson.id
    });

    const response = NextResponse.redirect(new URL("/", origin));
    response.cookies.delete(DISCORD_OAUTH_STATE_COOKIE);
    return response;
  } catch (err) {
    console.error("[discord-oauth] unexpected callback error", err);
    return NextResponse.redirect(new URL("/login?error=oauth-failed", origin));
  }
}
