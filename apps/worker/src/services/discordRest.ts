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
  before,
  botToken,
  channelId,
  limit = 100
}: {
  before?: string;
  botToken: string;
  channelId: string;
  limit?: number;
}): Promise<DiscordChannelMessage[]> {
  const params = new URLSearchParams({ limit: String(Math.min(limit, 100)) });
  if (before) {
    params.set("before", before);
  }
  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${channelId}/messages?${params.toString()}`,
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

export async function fetchAllChannelMessages({
  botToken,
  channelId,
  maxMessages = 500
}: {
  botToken: string;
  channelId: string;
  maxMessages?: number;
}): Promise<DiscordChannelMessage[]> {
  const collected: DiscordChannelMessage[] = [];
  let before: string | undefined;

  while (collected.length < maxMessages) {
    const batchSize = Math.min(100, maxMessages - collected.length);
    const batch = await fetchChannelMessages({
      before,
      botToken,
      channelId,
      limit: batchSize
    });
    if (batch.length === 0) {
      break;
    }
    collected.push(...batch);
    if (batch.length < batchSize) {
      break;
    }
    const oldest = batch[batch.length - 1];
    if (!oldest?.id || oldest.id === before) {
      break;
    }
    before = oldest.id;
  }

  return collected;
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

export async function editChannelMessage({
  botToken,
  channelId,
  messageId,
  payload
}: {
  botToken: string;
  channelId: string;
  messageId: string;
  payload: DiscordWebhookPayload;
}): Promise<boolean> {
  const response = await fetch(
    `${DISCORD_API_BASE}/channels/${channelId}/messages/${messageId}`,
    {
      body: JSON.stringify(payload),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "PATCH"
    }
  );

  if (response.status === 404) {
    return false;
  }
  if (!response.ok) {
    throw new Error(
      `Failed to edit message ${messageId} in channel ${channelId} (status ${response.status})`
    );
  }
  return true;
}

export async function createForumThread({
  botToken,
  channelId,
  name,
  payload,
  tagName
}: {
  botToken: string;
  channelId: string;
  name: string;
  payload: DiscordWebhookPayload;
  tagName?: string;
}): Promise<{ id: string }> {
  let appliedTags: string[] | undefined;

  if (tagName) {
    try {
      const chRes = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, {
        headers: { Authorization: `Bot ${botToken}` }
      });
      if (chRes.ok) {
        const chData: {
          available_tags?: Array<{ id: string; name: string }>;
        } = await chRes.json();
        const needle = tagName.trim().toLowerCase();
        const match = chData.available_tags?.find(
          (tag) => tag.name.trim().toLowerCase() === needle || tag.name.toLowerCase().includes(needle)
        );
        if (match) {
          appliedTags = [match.id];
        }
      }
    } catch {
      // Optional tag lookup failure should not block thread creation
    }
  }

  const body: Record<string, unknown> = {
    message: payload,
    name: name.slice(0, 100)
  };
  if (appliedTags && appliedTags.length > 0) {
    body.applied_tags = appliedTags;
  }

  const response = await fetch(`${DISCORD_API_BASE}/channels/${channelId}/threads`, {
    body: JSON.stringify(body),
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Failed to create forum thread in ${channelId} (status ${response.status}): ${text.slice(0, 200)}`
    );
  }

  const created: { id: string } = await response.json();
  return { id: created.id };
}

export async function archiveThreadChannel({
  botToken,
  threadId
}: {
  botToken: string;
  threadId: string;
}): Promise<boolean> {
  const response = await fetch(`${DISCORD_API_BASE}/channels/${threadId}`, {
    body: JSON.stringify({
      archived: true,
      locked: false
    }),
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json"
    },
    method: "PATCH"
  });

  if (response.status === 404 || response.status === 400) {
    return false;
  }
  if (!response.ok) {
    throw new Error(`Failed to archive thread ${threadId} (status ${response.status})`);
  }
  return true;
}
