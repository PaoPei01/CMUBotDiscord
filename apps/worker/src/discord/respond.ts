import type { DiscordWebhookPayload } from "./types.js";

export function jsonResponse(payload: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(payload), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init.headers
    }
  });
}

export function deferredDiscordResponse(ephemeral = false): Response {
  return jsonResponse({
    data: ephemeral
      ? {
          flags: 64
        }
      : {
          content: "กำลังค้นหาข้อมูลจากฐานความรู้..."
        },
    type: 5
  });
}

export function ephemeralDiscordResponse(
  content: string,
  extra: Pick<DiscordWebhookPayload, "components" | "embeds"> = {}
): Response {
  return jsonResponse({
    data: {
      ...extra,
      content,
      flags: 64
    },
    type: 4
  });
}

export function modalDiscordResponse({
  components,
  customId,
  title
}: {
  components: NonNullable<DiscordWebhookPayload["components"]>;
  customId: string;
  title: string;
}): Response {
  return jsonResponse({
    data: {
      components,
      custom_id: customId,
      title
    },
    type: 9
  });
}

export async function editOriginalInteractionResponse({
  applicationId,
  payload,
  token
}: {
  applicationId: string;
  payload: DiscordWebhookPayload;
  token: string;
}): Promise<{ id?: string }> {
  const response = await fetch(
    `https://discord.com/api/v10/webhooks/${applicationId}/${token}/messages/@original`,
    {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json"
      },
      method: "PATCH"
    }
  );

  if (!response.ok) {
    throw new Error(`Discord original response edit failed with status ${response.status}`);
  }

  try {
    return (await response.json()) as { id?: string };
  } catch {
    return {};
  }
}
