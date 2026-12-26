import { NextResponse } from "next/server";

import { getAdminSession } from "../../../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";
const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

type DiscordChannelRaw = {
  id: string;
  name: string;
  parent_id: string | null;
  position: number;
  type: number;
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

  const response = await fetch(`${DISCORD_API_BASE}/guilds/${DEFAULT_GUILD_ID}/channels`, {
    headers: { Authorization: `Bot ${botToken}` },
    next: { revalidate: 30 }
  });

  if (!response.ok) {
    return NextResponse.json(
      { error: `Failed to fetch Discord channels (${response.status})` },
      { status: 502 }
    );
  }

  const raw = (await response.json()) as DiscordChannelRaw[];
  const categories = raw
    .filter((ch) => ch.type === 4)
    .sort((a, b) => a.position - b.position)
    .map((ch) => ({ id: ch.id, name: ch.name }));

  const categoryNameById = new Map(categories.map((cat) => [cat.id, cat.name]));

  // Include Text (0), Announcement (5), and Forum (15) channels
  const textChannels = raw
    .filter((ch) => ch.type === 0 || ch.type === 5 || ch.type === 15)
    .sort((a, b) => a.position - b.position)
    .map((ch) => ({
      categoryId: ch.parent_id,
      categoryName: ch.parent_id ? categoryNameById.get(ch.parent_id) ?? "Other" : "Uncategorized",
      id: ch.id,
      isForum: ch.type === 15,
      name: ch.name,
      type: ch.type
    }));

  return NextResponse.json({ categories, channels: textChannels });
}
