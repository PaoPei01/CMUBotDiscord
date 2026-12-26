import { NextResponse, type NextRequest } from "next/server";

import { getAdminSession } from "../../../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const channelId = request.nextUrl.searchParams.get("channelId")?.trim();
  if (!channelId || !/^\d{10,25}$/u.test(channelId)) {
    return NextResponse.json({ error: "Invalid channelId" }, { status: 400 });
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: "DISCORD_BOT_TOKEN is not configured" }, { status: 500 });
  }

  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/messages?limit=35`,
    {
      cache: "no-store",
      headers: { Authorization: `Bot ${botToken}` }
    }
  );

  if (!response.ok) {
    return NextResponse.json(
      { error: `Failed to fetch messages (${response.status})` },
      { status: 502 }
    );
  }

  const raw = (await response.json()) as Array<{
    attachments?: Array<{ content_type?: string; filename: string; id: string; url: string }>;
    author: { avatar?: string | null; bot?: boolean; global_name?: string | null; id: string; username: string };
    components?: Array<{ components?: Array<{ label?: string; style?: number; type: number; url?: string }>; type: number }>;
    content: string;
    embeds?: Array<{
      color?: number;
      description?: string;
      fields?: Array<{ inline?: boolean; name: string; value: string }>;
      footer?: { text: string };
      image?: { url: string };
      title?: string;
    }>;
    id: string;
    message_reference?: { message_id?: string };
    pinned?: boolean;
    timestamp: string;
  }>;

  const botId = process.env.DISCORD_APPLICATION_ID ?? process.env.DISCORD_CLIENT_ID ?? "1511082532077306076";

  const messages = raw
    .slice()
    .reverse()
    .map((msg) => ({
      attachments: (msg.attachments ?? []).map((att) => ({
        contentType: att.content_type ?? null,
        filename: att.filename,
        id: att.id,
        url: att.url
      })),
      author: {
        avatarUrl: msg.author.avatar
          ? `https://cdn.discordapp.com/avatars/${msg.author.id}/${msg.author.avatar}.png?size=64`
          : null,
        bot: Boolean(msg.author.bot),
        displayName: msg.author.global_name ?? msg.author.username,
        id: msg.author.id,
        isSelfBot: msg.author.id === botId,
        username: msg.author.username
      },
      components: msg.components ?? [],
      content: msg.content,
      embeds: msg.embeds ?? [],
      id: msg.id,
      pinned: Boolean(msg.pinned),
      replyToId: msg.message_reference?.message_id ?? null,
      timestamp: msg.timestamp
    }));

  return NextResponse.json({ botId, messages });
}
