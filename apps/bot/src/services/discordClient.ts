import { Client, Events, GatewayIntentBits } from "discord.js";

import { handleInteractionCreate } from "../events/interactionCreate.js";
import { handleMessageCreate } from "../events/messageCreate.js";
import { handleReady } from "../events/ready.js";
import type { NaturalQaRuntimeConfig } from "../config.js";
import type { BotContext } from "./commandRegistry.js";
import {
  cleanupEmptyTempVoiceChannelsOnReady,
  handleVoiceStateUpdate,
  type TempVoiceDeps
} from "./tempVoiceManager.js";

export function createDiscordClient(
  context: BotContext,
  naturalQaConfig: NaturalQaRuntimeConfig,
  tempVoice?: { deps: TempVoiceDeps; guildId: string }
): Client {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.MessageContent
    ]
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
  });

  client.on("interactionCreate", (interaction) => {
    void handleInteractionCreate(interaction, context);
  });

  client.on("messageCreate", (message) => {
    void handleMessageCreate(message, context, naturalQaConfig);
  });

  if (tempVoice?.deps.fallbackConfig.enabled) {
    client.on("voiceStateUpdate", (oldState, newState) => {
      void handleVoiceStateUpdate(oldState, newState, tempVoice.deps);
    });
  }

  return client;
}
