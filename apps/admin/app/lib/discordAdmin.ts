const DISCORD_API_BASE = "https://discord.com/api/v10";

export type DiscordUserProfile = {
  displayName: string | null;
  id: string;
  username: string;
};

type DiscordMemberResponse = {
  nick?: string | null;
  user?: {
    global_name?: string | null;
    id: string;
    username: string;
  };
};

type DiscordUserResponse = {
  global_name?: string | null;
  id: string;
  username: string;
};

async function fetchSingleDiscordProfile(
  botToken: string,
  userId: string,
  guildId?: string
): Promise<DiscordUserProfile | null> {
  const headers = {
    Authorization: `Bot ${botToken}`
  };

  if (guildId) {
    try {
      const response = await fetch(
        `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
        {
          headers,
          next: { revalidate: 300 },
          signal: AbortSignal.timeout(3500)
        }
      );

      if (response.ok) {
        const data = (await response.json()) as DiscordMemberResponse;
        if (data.user?.username) {
          return {
            displayName: data.nick ?? data.user.global_name ?? null,
            id: userId,
            username: data.user.username
          };
        }
      }
    } catch {
      // Fall back to global user lookup below.
    }
  }

  try {
    const response = await fetch(`${DISCORD_API_BASE}/users/${encodeURIComponent(userId)}`, {
      headers,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3500)
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as DiscordUserResponse;
    if (!data.username) {
      return null;
    }

    return {
      displayName: data.global_name ?? null,
      id: userId,
      username: data.username
    };
  } catch {
    return null;
  }
}

export async function fetchDiscordUserProfiles(
  userIds: string[],
  guildId?: string
): Promise<Map<string, DiscordUserProfile>> {
  const result = new Map<string, DiscordUserProfile>();
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return result;
  }

  const uniqueIds = Array.from(
    new Set(userIds.map((id) => id.trim()).filter((id) => id.length > 0))
  ).slice(0, 40);

  const chunkSize = 8;
  for (let index = 0; index < uniqueIds.length; index += chunkSize) {
    const chunk = uniqueIds.slice(index, index + chunkSize);
    const profiles = await Promise.all(
      chunk.map((userId) => fetchSingleDiscordProfile(botToken, userId, guildId))
    );

    for (const profile of profiles) {
      if (profile) {
        result.set(profile.id, profile);
      }
    }
  }

  return result;
}

async function addRole({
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
    throw new Error(`Discord add role ${roleId} failed (status ${response.status})`);
  }
}

async function removeRole({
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
    throw new Error(`Discord remove role ${roleId} failed (status ${response.status})`);
  }
}

export async function grantVerificationRoles({
  facultyRoleId,
  guildId,
  settings,
  userId,
  userType,
  yearRoleId
}: {
  facultyRoleId: string | null;
  guildId: string;
  settings: {
    dek_cmu_role_id: string | null;
    outsider_role_id: string | null;
    unverified_role_id: string | null;
  } | null;
  userId: string;
  userType: "dek_cmu" | "outsider";
  yearRoleId?: string | null;
}): Promise<{ note: string; status: "synced" | "skipped" | "failed" }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return {
      note: "DISCORD_BOT_TOKEN is not set on Vercel",
      status: "skipped"
    };
  }
  if (!settings) {
    return {
      note: "guild_settings not found for guild",
      status: "skipped"
    };
  }

  try {
    if (userType === "dek_cmu") {
      if (settings.dek_cmu_role_id) {
        await addRole({ botToken, guildId, roleId: settings.dek_cmu_role_id, userId });
      }
      if (facultyRoleId) {
        await addRole({ botToken, guildId, roleId: facultyRoleId, userId });
      }
      if (yearRoleId) {
        await addRole({ botToken, guildId, roleId: yearRoleId, userId });
      }
      if (settings.outsider_role_id) {
        await removeRole({ botToken, guildId, roleId: settings.outsider_role_id, userId });
      }
    } else if (settings.outsider_role_id) {
      await addRole({ botToken, guildId, roleId: settings.outsider_role_id, userId });
    }

    if (settings.unverified_role_id) {
      await removeRole({ botToken, guildId, roleId: settings.unverified_role_id, userId });
    }

    return { note: "Roles synced to Discord", status: "synced" };
  } catch (error) {
    return {
      note: error instanceof Error ? error.message : String(error),
      status: "failed"
    };
  }
}

export async function revokeVerificationRoles({
  extraRoleIds,
  facultyRoleId,
  guildId,
  settings,
  userId,
  yearRoleId
}: {
  extraRoleIds?: string[];
  facultyRoleId: string | null;
  guildId: string;
  settings: {
    dek_cmu_role_id: string | null;
    outsider_role_id: string | null;
    unverified_role_id: string | null;
  } | null;
  userId: string;
  yearRoleId?: string | null;
}): Promise<{ note: string; status: "synced" | "skipped" | "failed" }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return {
      note: "DISCORD_BOT_TOKEN is not set on Vercel",
      status: "skipped"
    };
  }
  if (!settings) {
    return {
      note: "guild_settings not found for guild",
      status: "skipped"
    };
  }

  try {
    if (settings.dek_cmu_role_id) {
      await removeRole({ botToken, guildId, roleId: settings.dek_cmu_role_id, userId });
    }
    if (settings.outsider_role_id) {
      await removeRole({ botToken, guildId, roleId: settings.outsider_role_id, userId });
    }
    if (facultyRoleId) {
      await removeRole({ botToken, guildId, roleId: facultyRoleId, userId });
    }
    if (yearRoleId) {
      await removeRole({ botToken, guildId, roleId: yearRoleId, userId });
    }
    for (const extraRoleId of extraRoleIds ?? []) {
      if (extraRoleId) {
        await removeRole({ botToken, guildId, roleId: extraRoleId, userId });
      }
    }
    if (settings.unverified_role_id) {
      await addRole({ botToken, guildId, roleId: settings.unverified_role_id, userId });
    }

    return { note: "Verification roles revoked in Discord", status: "synced" };
  } catch (error) {
    return {
      note: error instanceof Error ? error.message : String(error),
      status: "failed"
    };
  }
}

export async function swapYearRoleInDiscord({
  guildId,
  newRoleId,
  oldRoleId,
  userId
}: {
  guildId: string;
  newRoleId: string | null;
  oldRoleId: string | null;
  userId: string;
}): Promise<{ note: string; status: "synced" | "skipped" | "failed" }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken) {
    return { note: "DISCORD_BOT_TOKEN is not set on Vercel", status: "skipped" };
  }
  try {
    if (oldRoleId && oldRoleId !== newRoleId) {
      await removeRole({ botToken, guildId, roleId: oldRoleId, userId });
    }
    if (newRoleId) {
      await addRole({ botToken, guildId, roleId: newRoleId, userId });
    }
    return { note: "Year role swapped", status: "synced" };
  } catch (error) {
    return {
      note: error instanceof Error ? error.message : String(error),
      status: "failed"
    };
  }
}

export async function sendAdminVerificationLogEmbed(input: {
  channelId: string | null | undefined;
  color: number;
  fields: Array<{ inline?: boolean; name: string; value: string }>;
  title: string;
}): Promise<void> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!botToken || !input.channelId) {
    return;
  }

  try {
    await fetch(`${DISCORD_API_BASE}/channels/${encodeURIComponent(input.channelId)}/messages`, {
      body: JSON.stringify({
        embeds: [
          {
            color: input.color,
            fields: input.fields,
            timestamp: new Date().toISOString(),
            title: input.title
          }
        ]
      }),
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json"
      },
      method: "POST",
      signal: AbortSignal.timeout(3500)
    });
  } catch {
    // Best-effort log embed
  }
}
