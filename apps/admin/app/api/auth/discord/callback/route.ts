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

  const redirectUri = `${request.nextUrl.origin}/api/auth/discord/callback`;

  try {
    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri
      }),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      method: "POST"
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth-token", request.url));
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth-token", request.url));
    }

    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` }
    });
    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth-user", request.url));
    }
    const userJson = (await userRes.json()) as {
      global_name?: string | null;
      id: string;
      username: string;
    };

    const [memberRes, guildRes, settings] = await Promise.all([
      fetch(
        `https://discord.com/api/v10/guilds/${DEFAULT_GUILD_ID}/members/${userJson.id}`,
        { headers: { Authorization: `Bot ${botToken}` } }
      ),
      fetch(`https://discord.com/api/v10/guilds/${DEFAULT_GUILD_ID}`, {
        headers: { Authorization: `Bot ${botToken}` }
      }),
      getGuildSettingsById(DEFAULT_GUILD_ID)
    ]);

    if (!memberRes.ok) {
      return NextResponse.redirect(new URL("/login?error=not-staff", request.url));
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
        { headers: { Authorization: `Bot ${botToken}` } }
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
      return NextResponse.redirect(new URL("/login?error=not-staff", request.url));
    }

    await createAdminSession({
      name: `discord:${userJson.username}`,
      provider: "discord",
      sub: userJson.id
    });

    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.delete(DISCORD_OAUTH_STATE_COOKIE);
    return response;
  } catch {
    return NextResponse.redirect(new URL("/login?error=oauth-failed", request.url));
  }
}
