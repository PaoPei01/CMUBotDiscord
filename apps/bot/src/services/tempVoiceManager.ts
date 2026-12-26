import {
  ChannelType,
  PermissionFlagsBits,
  type Client,
  type VoiceState
} from "discord.js";

import type { TempVoiceRuntimeConfig } from "../config.js";
import type { BotLogger } from "./commandRegistry.js";
import type { TempVoiceMode, TempVoiceStore } from "./tempVoiceStore.js";

export type TempVoiceDeps = {
  fallbackConfig: TempVoiceRuntimeConfig;
  logger: BotLogger;
  store: TempVoiceStore;
};

export function buildTempVoiceChannelName(displayName: string, mode: TempVoiceMode): string {
  const cleaned = displayName.replace(/\s+/gu, " ").trim() || "Member";
  const prefix = mode === "study" ? "📚 Study | " : "🔊 ห้องของ ";
  const maxNameLength = 100 - prefix.length;
  return `${prefix}${cleaned.slice(0, maxNameLength)}`;
}

export function resolveTriggerMode(
  channelId: string | null,
  cfg: { creatorChannelId: string | null; studyChannelId: string | null }
): TempVoiceMode | null {
  if (!channelId) {
    return null;
  }
  if (cfg.creatorChannelId && channelId === cfg.creatorChannelId) {
    return "general";
  }
  if (cfg.studyChannelId && channelId === cfg.studyChannelId) {
    return "study";
  }
  return null;
}

const creatingTempVoiceUsers = new Set<string>();

export async function handleVoiceStateUpdate(
  oldState: VoiceState,
  newState: VoiceState,
  deps: TempVoiceDeps
): Promise<void> {
  const { fallbackConfig, logger, store } = deps;
  const guildId = newState.guild.id;

  // 1. Auto-cleanup when a member leaves a managed temporary voice channel
  if (oldState.channelId && oldState.channelId !== newState.channelId) {
    try {
      const managed = await store.getTempVoiceChannel(oldState.channelId);
      if (managed && oldState.channel && oldState.channel.members.size === 0) {
        await oldState.channel.delete("Empty temporary voice channel");
        await store.deleteTempVoiceChannel(oldState.channelId);
        logger.info(
          { channelId: oldState.channelId, guildId },
          "Deleted empty temporary voice channel"
        );
      }
    } catch (error) {
      logger.error(
        { channelId: oldState.channelId, error, guildId },
        "Failed to clean up temporary voice channel"
      );
    }
  }

  // 2. Join-to-Create when a member joins a creator trigger channel
  if (!newState.channelId || newState.channelId === oldState.channelId || !newState.member) {
    return;
  }

  const userKey = `${guildId}:${newState.member.id}`;
  if (creatingTempVoiceUsers.has(userKey)) {
    return;
  }
  creatingTempVoiceUsers.add(userKey);

  try {
    const dbConfig = await store.getGuildTempVoiceConfig(guildId);
    const mergedConfig = {
      categoryId: dbConfig?.temp_voice_category_id ?? fallbackConfig.categoryId,
      creatorChannelId:
        dbConfig?.temp_voice_creator_channel_id ?? fallbackConfig.creatorChannelId,
      studyChannelId: dbConfig?.temp_voice_study_channel_id ?? fallbackConfig.studyChannelId
    };

    const mode = resolveTriggerMode(newState.channelId, mergedConfig);
    if (!mode) {
      return;
    }

    const userLimit = mode === "study" ? 8 : 0;
    const channelName = buildTempVoiceChannelName(newState.member.displayName, mode);
    const parentId = mergedConfig.categoryId ?? newState.channel?.parentId ?? undefined;

    // Preserve parent category permission overwrites so @everyone / unverified role denies stay intact
    const channelsManager = newState.guild.channels as {
      cache?: { get?: (id: string) => unknown };
      fetch?: (id: string) => Promise<unknown>;
    };
    const parentChannel = parentId
      ? (channelsManager.cache?.get?.(parentId) ??
        (channelsManager.fetch ? await channelsManager.fetch(parentId).catch(() => null) : null))
      : null;

    const inheritedOverwrites =
      parentChannel &&
      typeof parentChannel === "object" &&
      "permissionOverwrites" in parentChannel &&
      (parentChannel as { permissionOverwrites?: { cache?: { filter: (fn: (o: { id: string }) => boolean) => { map: (fn: (o: { allow: { bitfield: bigint }; deny: { bitfield: bigint }; id: string; type: number }) => unknown) => unknown[] } } } }).permissionOverwrites?.cache
        ? (
            parentChannel as {
              permissionOverwrites: {
                cache: {
                  filter: (fn: (o: { id: string }) => boolean) => {
                    map: (
                      fn: (o: {
                        allow: { bitfield: bigint };
                        deny: { bitfield: bigint };
                        id: string;
                        type: number;
                      }) => { allow: bigint; deny: bigint; id: string; type: number }
                    ) => Array<{ allow: bigint; deny: bigint; id: string; type: number }>;
                  };
                };
              };
            }
          ).permissionOverwrites.cache
            .filter((overwrite) => overwrite.id !== newState.member!.id)
            .map((overwrite) => ({
              allow: overwrite.allow.bitfield,
              deny: overwrite.deny.bitfield,
              id: overwrite.id,
              type: overwrite.type
            }))
        : [];

    const created = await newState.guild.channels.create({
      name: channelName,
      parent: parentId,
      permissionOverwrites: [
        ...inheritedOverwrites,
        {
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.Stream
          ],
          id: newState.member.id
        }
      ],
      type: ChannelType.GuildVoice,
      userLimit
    });

    try {
      await store.insertTempVoiceChannel({
        channelId: created.id,
        guildId,
        mode,
        ownerId: newState.member.id,
        userLimit
      });
    } catch (insertError) {
      await created.delete("Failed to persist temporary voice channel").catch(() => {});
      throw insertError;
    }

    try {
      await newState.member.voice.setChannel(created);
    } catch (moveError) {
      await created.delete("Failed to move creator into temporary voice channel").catch(() => {});
      await store.deleteTempVoiceChannel(created.id).catch(() => {});
      throw moveError;
    }

    if (created.members.size === 0) {
      await created.delete("Creator left before temp voice setup finished").catch(() => {});
      await store.deleteTempVoiceChannel(created.id).catch(() => {});
      return;
    }

    logger.info(
      { channelId: created.id, guildId, mode, ownerId: newState.member.id },
      "Created temporary voice channel"
    );
  } catch (error) {
    logger.error(
      { channelId: newState.channelId, error, guildId },
      "Failed to create temporary voice channel"
    );
  } finally {
    creatingTempVoiceUsers.delete(userKey);
  }
}

export async function cleanupEmptyTempVoiceChannelsOnReady(
  client: Client,
  guildId: string,
  store: TempVoiceStore,
  logger: BotLogger
): Promise<void> {
  try {
    const guild = await client.guilds.fetch(guildId);
    const records = await store.listTempVoiceChannels(guildId);

    for (const record of records) {
      const channel = await guild.channels.fetch(record.channel_id).catch(() => null);
      if (!channel) {
        await store.deleteTempVoiceChannel(record.channel_id);
        logger.info(
          { channelId: record.channel_id, guildId },
          "Removed stale temp voice record on startup"
        );
        continue;
      }

      if (channel.type === ChannelType.GuildVoice && channel.members.size === 0) {
        await channel.delete("Empty temporary voice channel on bot startup");
        await store.deleteTempVoiceChannel(record.channel_id);
        logger.info(
          { channelId: record.channel_id, guildId },
          "Deleted empty temp voice channel on startup"
        );
      }
    }
  } catch (error) {
    logger.error({ error, guildId }, "Startup temp voice cleanup failed");
  }
}
