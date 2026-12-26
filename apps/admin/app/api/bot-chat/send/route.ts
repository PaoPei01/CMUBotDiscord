import { NextResponse, type NextRequest } from "next/server";

import { getAdminSession } from "../../../lib/auth";

const DISCORD_API_BASE = "https://discord.com/api/v10";
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB serverless safe limit
const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

type LinkButtonInput = {
  label: string;
  url: string;
};

function readFormString(formData: FormData, key: string, fallback = ""): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : fallback;
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: "DISCORD_BOT_TOKEN is not configured" }, { status: 500 });
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host;
      if (originHost !== request.nextUrl.host && originHost !== "cmu-bot-discord-admin.vercel.app") {
        return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
  }

  const formData = await request.formData();
  const channelId = readFormString(formData, "channelId").trim();
  const content = readFormString(formData, "content");
  if (content.length > 2000) {
    return NextResponse.json({ error: "Message content exceeds 2000 characters" }, { status: 400 });
  }
  const replyToId = readFormString(formData, "replyToId").trim();
  const autoPin = formData.get("autoPin") === "true";
  const isForumThread = formData.get("isForumThread") === "true";
  const threadName = readFormString(formData, "threadName").trim();

  if (isForumThread && !threadName) {
    return NextResponse.json({ error: "Thread title is required for forum channels" }, { status: 400 });
  }

  const embedTitle = readFormString(formData, "embedTitle").trim();
  const embedDescription = readFormString(formData, "embedDescription").trim();
  const embedColorHex = readFormString(formData, "embedColor", "#7c3aed").trim();
  const embedFooter = readFormString(formData, "embedFooter").trim();
  const embedImageUrl = readFormString(formData, "embedImageUrl").trim();
  const buttonsJson = readFormString(formData, "buttons", "[]").trim();

  if (!channelId || !/^\d{10,25}$/u.test(channelId)) {
    return NextResponse.json({ error: "Invalid channelId" }, { status: 400 });
  }

  const channelCheckRes = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, {
    headers: { Authorization: `Bot ${botToken}` }
  });
  if (!channelCheckRes.ok) {
    return NextResponse.json({ error: "Target channel not accessible" }, { status: 400 });
  }
  const channelInfo = (await channelCheckRes.json()) as { guild_id?: string };
  if (channelInfo.guild_id !== DEFAULT_GUILD_ID) {
    return NextResponse.json({ error: "Channel does not belong to configured guild" }, { status: 403 });
  }

  const hasEmbed = Boolean(embedTitle || embedDescription || embedImageUrl);
  const uploadedFiles: File[] = [];
  for (const entry of formData.getAll("files")) {
    if (entry instanceof File && entry.size > 0) {
      if (entry.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File "${entry.name}" exceeds 4 MB limit` },
          { status: 400 }
        );
      }
      uploadedFiles.push(entry);
    }
  }

  if (!content.trim() && !hasEmbed && uploadedFiles.length === 0) {
    return NextResponse.json(
      { error: "Provide message text, an embed, or at least one file" },
      { status: 400 }
    );
  }

  const payload: Record<string, unknown> = {};
  if (content.trim()) {
    payload.content = content;
  }
  if (replyToId && /^\d{10,25}$/u.test(replyToId)) {
    payload.message_reference = {
      fail_if_not_exists: false,
      message_id: replyToId
    };
  }
  if (hasEmbed) {
    const colorNum = Number.parseInt(embedColorHex.replace(/^#/u, ""), 16);
    const embed: Record<string, unknown> = {
      color: Number.isFinite(colorNum) ? colorNum : 0x7c3aed
    };
    if (embedTitle) {
      embed.title = embedTitle.slice(0, 256);
    }
    if (embedDescription) {
      embed.description = embedDescription.slice(0, 4096);
    }
    if (embedFooter) {
      embed.footer = { text: embedFooter.slice(0, 2048) };
    }
    if (embedImageUrl && /^https?:\/\//u.test(embedImageUrl)) {
      embed.image = { url: embedImageUrl };
    }
    payload.embeds = [embed];
  }

  try {
    const parsedButtons = JSON.parse(buttonsJson) as LinkButtonInput[];
    const validButtons = (Array.isArray(parsedButtons) ? parsedButtons : [])
      .filter(
        (btn) =>
          typeof btn?.label === "string" &&
          btn.label.trim().length > 0 &&
          typeof btn?.url === "string" &&
          /^https?:\/\//u.test(btn.url.trim())
      )
      .slice(0, 5);

    if (validButtons.length > 0) {
      payload.components = [
        {
          components: validButtons.map((btn) => ({
            label: btn.label.trim().slice(0, 80),
            style: 5,
            type: 2,
            url: btn.url.trim()
          })),
          type: 1
        }
      ];
    }
  } catch {
    // ignore malformed button json
  }

  const targetEndpoint = isForumThread
    ? `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/threads`
    : `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/messages`;
  const requestBodyPayload = isForumThread
    ? {
        message: payload,
        name: threadName.slice(0, 100)
      }
    : payload;

  let response: Response;
  if (uploadedFiles.length > 0) {
    const outbound = new FormData();
    outbound.append("payload_json", JSON.stringify(requestBodyPayload));
    uploadedFiles.forEach((file, index) => {
      outbound.append(`files[${index}]`, file, file.name);
    });
    response = await fetch(targetEndpoint, {
      body: outbound,
      headers: { Authorization: `Bot ${botToken}` },
      method: "POST"
    });
  } else {
    response = await fetch(targetEndpoint, {
      body: JSON.stringify(requestBodyPayload),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "POST"
    });
  }

  if (!response.ok) {
    const text = await response.text();
    if (isForumThread && response.status === 400 && text.includes("40067")) {
      const chRes = await fetch(`${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}`, {
        headers: { Authorization: `Bot ${botToken}` }
      });
      if (chRes.ok) {
        const chData = (await chRes.json()) as { available_tags?: Array<{ id: string }> };
        const firstTagId = chData.available_tags?.[0]?.id;
        if (firstTagId) {
          const retryPayload = { ...requestBodyPayload, applied_tags: [firstTagId] };
          if (uploadedFiles.length > 0) {
            const retryOutbound = new FormData();
            retryOutbound.append("payload_json", JSON.stringify(retryPayload));
            uploadedFiles.forEach((file, index) => {
              retryOutbound.append(`files[${index}]`, file, file.name);
            });
            response = await fetch(targetEndpoint, {
              body: retryOutbound,
              headers: { Authorization: `Bot ${botToken}` },
              method: "POST"
            });
          } else {
            response = await fetch(targetEndpoint, {
              body: JSON.stringify(retryPayload),
              headers: {
                Authorization: `Bot ${botToken}`,
                "Content-Type": "application/json"
              },
              method: "POST"
            });
          }
        }
      }
    }

    if (!response.ok) {
      const errText = response.bodyUsed ? text : await response.text();
      return NextResponse.json(
        { error: `Discord send failed (${response.status}): ${errText.slice(0, 200)}` },
        { status: 502 }
      );
    }
  }

  const created = (await response.json()) as { id: string };

  if (autoPin && created.id && !isForumThread) {
    await fetch(
      `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId)}/pins/${encodeURIComponent(created.id)}`,
      {
        headers: { Authorization: `Bot ${botToken}` },
        method: "PUT"
      }
    ).catch(() => undefined);
  }

  return NextResponse.json({ id: created.id, ok: true });
}
