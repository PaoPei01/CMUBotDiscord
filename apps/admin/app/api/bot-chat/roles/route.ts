import { NextResponse } from "next/server";

import { getAdminSession } from "../../../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";
const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

type DiscordRoleRaw = {
  color: number;
  id: string;
  managed?: boolean;
  name: string;
  position: number;
};

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: "DISCORD_BOT_TOKEN is not configured" }, { status: 500 });
  }

  const response = await fetch(`${DISCORD_API_BASE}/guilds/${DEFAULT_GUILD_ID}/roles`, {
    headers: { Authorization: `Bot ${botToken}` },
    next: { revalidate: 60 }
  });

  if (!response.ok) {
    return NextResponse.json(
      { error: `Failed to fetch Discord roles (${response.status})` },
      { status: 502 }
    );
  }

  const raw = (await response.json()) as DiscordRoleRaw[];
  const roles = raw
    .filter((role) => role.name !== "@everyone" && !role.managed)
    .sort((a, b) => b.position - a.position)
    .map((role) => ({
      color: role.color,
      id: role.id,
      name: role.name
    }));

  return NextResponse.json({ roles });
}
