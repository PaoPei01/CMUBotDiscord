import { NextResponse, type NextRequest } from "next/server";

import { getAdminSession } from "../../../../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { messageId: string } }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: "DISCORD_BOT_TOKEN is not configured" }, { status: 500 });
  }

  const body = (await request.json()) as { channelId?: string; content?: string };
  const channelId = body.channelId?.trim() ?? "";
  const content = body.content ?? "";

  if (!channelId || !/^\d{10,25}$/u.test(channelId) || !content.trim()) {
    return NextResponse.json({ error: "Invalid channelId or content" }, { status: 400 });
  }

  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(params.messageId)}`,
    {
      body: JSON.stringify({ content }),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "PATCH"
    }
  );

  if (!response.ok) {
    return NextResponse.json({ error: `Edit failed (${response.status})` }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { messageId: string } }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: "DISCORD_BOT_TOKEN is not configured" }, { status: 500 });
  }

  const channelId = request.nextUrl.searchParams.get("channelId")?.trim() ?? "";
  if (!channelId || !/^\d{10,25}$/u.test(channelId)) {
    return NextResponse.json({ error: "Invalid channelId" }, { status: 400 });
  }

  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(params.messageId)}`,
    {
      headers: { Authorization: `Bot ${botToken}` },
      method: "DELETE"
    }
  );

  if (!response.ok && response.status !== 204 && response.status !== 404) {
    return NextResponse.json({ error: `Delete failed (${response.status})` }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
