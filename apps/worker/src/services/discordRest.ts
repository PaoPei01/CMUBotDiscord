import type { DiscordWebhookPayload } from "../discord/types.js";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export async function addGuildMemberRole({
  botToken,
  guildId,
  roleId,
  userId
}: {
  botToken: string;
  guildId: string;
  roleId: string;
  userId: string;
}): Promise<void> {
  const response = await fetch(
    `${DISCORD_API_BASE}/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    {
      headers: {
        Authorization: `Bot ${botToken}`
      },
      method: "PUT"
    }
  );

  if (!response.ok && response.status !== 204) {
    throw new Error(`Failed to add role ${roleId} (status ${response.status})`);
  }
}

export async function removeGuildMemberRole({
  botToken,
  guildId,
  roleId,
  userId
}: {
  botToken: string;
  guildId: string;
  roleId: string;
  userId: string;
}): Promise<void> {
  const response = await fetch(
    `${DISCORD_API_BASE}/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    {
      headers: {
        Authorization: `Bot ${botToken}`
      },
      method: "DELETE"
    }
  );

  if (!response.ok && response.status !== 204 && response.status !== 404) {
    throw new Error(`Failed to remove role ${roleId} (status ${response.status})`);
  }
}

export type DiscordPermissionOverwrite = {
  allow?: string;
  deny?: string;
  id: string;
  type: 0 | 1; // 0 = role, 1 = member
};

export type DiscordChannelMessage = {
  author: {
    bot?: boolean;
    id: string;
    username: string;
  };
  content: string;
  id: string;
  timestamp: string;
};

export async function createGuildTextChannel({
  botToken,
  guildId,
  name,
  parentId,
  permissionOverwrites,
  topic
}: {
  botToken: string;
  guildId: string;
  name: string;
  parentId?: string | null;
  permissionOverwrites?: DiscordPermissionOverwrite[];
  topic?: string;
}): Promise<{ id: string; name: string }> {
  const body: Record<string, unknown> = {
    name,
    type: 0
  };
  if (parentId) {
    body.parent_id = parentId;
  }
  if (topic) {
    body.topic = topic;
  }
  if (permissionOverwrites && permissionOverwrites.length > 0) {
    body.permission_overwrites = permissionOverwrites;
  }

  const response = await fetch(`${DISCORD_API_BASE}/guilds/${guildId}/channels`, {
    body: JSON.stringify(body),
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) {
    throw new Error(`Failed to create channel ${name} (status ${response.status})`);
  }

  const created: { id: string; name: string } = await response.json();
  return created;
}

export async function fetchChannelMessages({
  botToken,
  channelId,
  limit = 100
}: {
  botToken: string;
  channelId: string;
  limit?: number;
}): Promise<DiscordChannelMessage[]> {
  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${channelId}/messages?limit=${Math.min(limit, 100)}`,
    {
      headers: {
        Authorization: `Bot ${botToken}`
      },
      method: "GET"
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch messages for channel ${channelId} (status ${response.status})`);
  }

  const messages: DiscordChannelMessage[] = await response.json();
  return messages;
}

export async function deleteChannel({
  botToken,
  channelId
}: {
  botToken: string;
  channelId: string;
}): Promise<void> {
  const response = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, {
    headers: {
      Authorization: `Bot ${botToken}`
    },
    method: "DELETE"
  });

  if (!response.ok && response.status !== 404) {
    throw new Error(`Failed to delete channel ${channelId} (status ${response.status})`);
  }
}

export async function updateChannel({
  botToken,
  channelId,
  payload
}: {
  botToken: string;
  channelId: string;
  payload: { name?: string; user_limit?: number };
}): Promise<void> {
  const response = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, {
    body: JSON.stringify(payload),
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json"
    },
    method: "PATCH"
  });

  if (!response.ok) {
    throw new Error(`Failed to update channel ${channelId} (status ${response.status})`);
  }
}

export async function putChannelPermission({
  allow,
  botToken,
  channelId,
  deny,
  overwriteId,
  type
}: {
  allow: string;
  botToken: string;
  channelId: string;
  deny: string;
  overwriteId: string;
  type: 0 | 1;
}): Promise<void> {
  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${channelId}/permissions/${overwriteId}`,
    {
      body: JSON.stringify({ allow, deny, type }),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "PUT"
    }
  );

  if (!response.ok && response.status !== 204) {
    throw new Error(
      `Failed to update permission overwrite on channel ${channelId} (status ${response.status})`
    );
  }
}

export async function sendChannelMessage({
  botToken,
  channelId,
  payload
}: {
  botToken: string;
  channelId: string;
  payload: DiscordWebhookPayload;
}): Promise<void> {
  const response = await fetch(`${DISCORD_API_BASE}/channels/${channelId}/messages`, {
    body: JSON.stringify(payload),
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) {
    throw new Error(`Failed to post message to channel ${channelId} (status ${response.status})`);
  }
}
