import { Client, Events, GatewayIntentBits, Options, Partials } from "discord.js";

import { handleInteractionCreate } from "../events/interactionCreate.js";
import { handleMessageCreate } from "../events/messageCreate.js";
import { handleReady } from "../events/ready.js";
import type { NaturalQaRuntimeConfig } from "../config.js";
import type { BotContext } from "./commandRegistry.js";
import {
  type GuildOpsChannelConfig,
  type GuildOpsStore,
  handleGuildMemberAdd,
  handleGuildMemberRemove,
  handleMessageDeleteLog,
  handleMessageUpdateLog,
  handleVoiceLog
} from "./guildOps.js";
import {
  cleanupEmptyTempVoiceChannelsOnReady,
  handleVoiceStateUpdate,
  type TempVoiceDeps
} from "./tempVoiceManager.js";
import {
  startStudyTimerPoller,
  type StudyTimerStore
} from "./studyTimerPoller.js";

export function createDiscordClient(
  context: BotContext,
  naturalQaConfig: NaturalQaRuntimeConfig,
  tempVoice?: { deps: TempVoiceDeps; guildId: string },
  guildOps?: { config: GuildOpsChannelConfig; store: GuildOpsStore },
  studyTimer?: { store: StudyTimerStore }
): Client {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
    makeCache: Options.cacheWithLimits({
      ...Options.DefaultMakeCacheSettings,
      AutoModerationRuleManager: 0,
      GuildBanManager: 0,
      GuildEmojiManager: 0,
      GuildInviteManager: 0,
      GuildMemberManager: {
        keepOverLimit: (member) => member.id === member.client.user?.id,
        maxSize: 200
      },
      GuildScheduledEventManager: 0,
      GuildStickerManager: 0,
      MessageManager: 50,
      PresenceManager: 0,
      ReactionManager: 0,
      ReactionUserManager: 0,
      StageInstanceManager: 0,
      ThreadManager: 0,
      ThreadMemberManager: 0,
      UserManager: {
        keepOverLimit: (user) => user.id === user.client.user?.id,
        maxSize: 200
      }
    }),
    sweepers: {
      ...Options.DefaultSweeperSettings,
      messages: {
        interval: 600,
        lifetime: 1800
      }
    }
  });

  client.once(Events.ClientReady, () => {
    handleReady(client, context.logger);
    if (tempVoice?.deps.fallbackConfig.enabled) {
      void cleanupEmptyTempVoiceChannelsOnReady(
        client,
        tempVoice.guildId,
        tempVoice.deps.store,
        context.logger
      );
    }
    if (studyTimer) {
      startStudyTimerPoller({
        client,
        logger: context.logger,
        store: studyTimer.store
      });
    }
  });

  client.on("interactionCreate", (interaction) => {
    void handleInteractionCreate(interaction, context);
  });

  client.on("messageCreate", (message) => {
    void handleMessageCreate(message, context, naturalQaConfig);
  });

  if (guildOps) {
    client.on("guildMemberAdd", (member) => {
      void handleGuildMemberAdd(member, guildOps.config, guildOps.store, context.logger);
    });
    client.on("guildMemberRemove", (member) => {
      void handleGuildMemberRemove(member, guildOps.config, context.logger);
    });
    client.on("messageDelete", (message) => {
      void handleMessageDeleteLog(message, guildOps.config, context.logger);
    });
    client.on("messageUpdate", (oldMsg, newMsg) => {
      void handleMessageUpdateLog(oldMsg, newMsg, guildOps.config, context.logger);
    });
  }

  client.on("voiceStateUpdate", (oldState, newState) => {
    if (tempVoice?.deps.fallbackConfig.enabled) {
      void handleVoiceStateUpdate(oldState, newState, tempVoice.deps);
    }
    if (guildOps) {
      void handleVoiceLog(oldState, newState, guildOps.config, context.logger);
    }
  });

  return client;
}
