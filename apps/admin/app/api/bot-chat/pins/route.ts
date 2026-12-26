import { NextResponse, type NextRequest } from "next/server";

import { getAdminSession } from "../../../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: "DISCORD_BOT_TOKEN is not configured" }, { status: 500 });
  }

  const body = (await request.json()) as {
    channelId?: string;
    messageId?: string;
    pin?: boolean;
  };
  const channelId = body.channelId?.trim() ?? "";
  const messageId = body.messageId?.trim() ?? "";
  const pin = Boolean(body.pin);

  if (!/^\d{10,25}$/u.test(channelId) || !/^\d{10,25}$/u.test(messageId)) {
    return NextResponse.json({ error: "Invalid channelId or messageId" }, { status: 400 });
  }

  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/pins/${encodeURIComponent(messageId)}`,
    {
      headers: { Authorization: `Bot ${botToken}` },
      method: pin ? "PUT" : "DELETE"
    }
  );

  if (!response.ok && response.status !== 204) {
    return NextResponse.json({ error: `Pin toggle failed (${response.status})` }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
