import {
  EmbedBuilder,
  type GuildMember,
  type Message,
  type PartialGuildMember,
  type PartialMessage,
  type TextBasedChannel,
  type VoiceState
} from "discord.js";
import type { BotLogger } from "./commandRegistry.js";

export type GuildOpsChannelConfig = {
  memberLogChannelId: string | null;
  messageLogChannelId: string | null;
  unverifiedRoleId: string | null;
  voiceLogChannelId: string | null;
  welcomeChannelId: string | null;
};

export type GuildOpsStore = {
  getUnverifiedRoleId(guildId: string): Promise<string | null>;
};

export function createSupabaseGuildOpsStore({
  serviceRoleKey,
  supabaseUrl
}: {
  serviceRoleKey: string;
  supabaseUrl: string;
}): GuildOpsStore {
  const baseUrl = supabaseUrl.replace(/\/$/u, "");
  const cache = new Map<string, { expiresAt: number; roleId: string | null }>();

  return {
    async getUnverifiedRoleId(guildId: string): Promise<string | null> {
      const cached = cache.get(guildId);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.roleId;
      }
      try {
        const res = await fetch(
          `${baseUrl}/rest/v1/guild_settings?guild_id=eq.${encodeURIComponent(guildId)}&select=unverified_role_id&limit=1`,
          {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`
            }
          }
        );
        if (!res.ok) {
          return null;
        }
        const rows = (await res.json()) as Array<{ unverified_role_id: string | null }>;
        const roleId = rows[0]?.unverified_role_id ?? null;
        cache.set(guildId, { expiresAt: Date.now() + 60_000, roleId });
        return roleId;
      } catch {
        return null;
      }
    }
  };
}

export function buildWelcomeEmbed(member: Pick<GuildMember, "displayName" | "id" | "guild">): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x7c3aed)
    .setTitle("🐘 ยินดีต้อนฮับจ้าว! สู่ Hello CMU")
    .setDescription(
      `สวัสดี <@${member.id}> (**${member.displayName}**) ยินดีต้อนรับสู่ **Hello CMU** 💜\nเริ่มต้นง่าย ๆ ไม่ถึง 1 นาที:\n• ยืนยันตัวตนรับยศคณะและเปิดห้องที่ <#1372464410605523105>\n• ดูคู่มือและคำสั่งบอทได้ที่ <#1367824105239482388>`
    )
    .setFooter({ text: `สมาชิกคนที่ ${member.guild.memberCount}` })
    .setTimestamp();
}

export function buildLeaveEmbed(member: Pick<GuildMember | PartialGuildMember, "id" | "user">): EmbedBuilder {
  const tag = member.user?.username ? `@${member.user.username}` : member.id;
  return new EmbedBuilder()
    .setColor(0x64748b)
    .setTitle("👋 สมาชิกออกจากเซิร์ฟเวอร์")
    .setDescription(`<@${member.id}> (${tag}) ออกจากเซิร์ฟเวอร์แล้ว`)
    .setTimestamp();
}

export function buildMessageDeleteEmbed(
  message: Pick<Message | PartialMessage, "author" | "channelId" | "content" | "id">
): EmbedBuilder {
  const content = message.content?.trim() || "(ไม่มีข้อความ / รูปภาพหรือ Embed)";
  return new EmbedBuilder()
    .setColor(0xef4444)
    .setTitle("🗑️ ข้อความถูกลบ")
    .addFields(
      { inline: true, name: "ผู้ส่ง", value: message.author ? `<@${message.author.id}>` : "ไม่ทราบ" },
      { inline: true, name: "ห้อง", value: `<#${message.channelId}>` },
      { name: "เนื้อหาเดิม", value: content.slice(0, 1000) }
    )
    .setFooter({ text: `Message ID: ${message.id}` })
    .setTimestamp();
}

export function buildMessageUpdateEmbed(
  oldMsg: Pick<Message | PartialMessage, "author" | "channelId" | "content" | "id">,
  newMsg: Pick<Message | PartialMessage, "content">
): EmbedBuilder | null {
  const before = oldMsg.content?.trim() ?? "";
  const after = newMsg.content?.trim() ?? "";
  if (!before && !after) {
    return null;
  }
  if (before === after) {
    return null;
  }
  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("✏️ ข้อความถูกแก้ไข")
    .addFields(
      { inline: true, name: "ผู้ส่ง", value: oldMsg.author ? `<@${oldMsg.author.id}>` : "ไม่ทราบ" },
      { inline: true, name: "ห้อง", value: `<#${oldMsg.channelId}>` },
      { name: "ก่อนแก้ไข", value: (before || "-").slice(0, 500) },
      { name: "หลังแก้ไข", value: (after || "-").slice(0, 500) }
    )
    .setFooter({ text: `Message ID: ${oldMsg.id}` })
    .setTimestamp();
}

async function sendLogEmbed(
  guild: GuildMember["guild"],
  channelId: string | null,
  embed: EmbedBuilder,
  logger: BotLogger
): Promise<void> {
  if (!channelId) {
    return;
  }
  try {
    const channel = await guild.channels.fetch(channelId);
    if (channel && channel.isTextBased()) {
      await (channel as TextBasedChannel & { send: (opts: { embeds: EmbedBuilder[] }) => Promise<unknown> }).send({
        embeds: [embed]
      });
    }
  } catch (error) {
    logger.warn({ channelId, error }, "Failed to send guild ops log embed");
  }
}

export async function handleGuildMemberAdd(
  member: GuildMember,
  config: GuildOpsChannelConfig,
  _store: GuildOpsStore,
  logger: BotLogger
): Promise<void> {
  if (member.user.bot) {
    return;
  }
  // Only assign AutoRole when explicitly configured via env (avoids duplicating Carl-bot AutoRole)
  if (config.unverifiedRoleId) {
    try {
      await member.roles.add(config.unverifiedRoleId, "AutoRole for new member");
    } catch (error) {
      logger.warn({ error, roleId: config.unverifiedRoleId, userId: member.id }, "AutoRole failed");
    }
  }
  await sendLogEmbed(member.guild, config.welcomeChannelId, buildWelcomeEmbed(member), logger);
  if (config.welcomeChannelId) {
    logger.info(
      { channelId: config.welcomeChannelId, userId: member.id },
      "Sent welcome embed for new member"
    );
  }
}

export async function handleGuildMemberRemove(
  member: GuildMember | PartialGuildMember,
  config: GuildOpsChannelConfig,
  logger: BotLogger
): Promise<void> {
  if (member.user?.bot) {
    return;
  }
  await sendLogEmbed(member.guild, config.memberLogChannelId, buildLeaveEmbed(member), logger);
}

export async function handleMessageDeleteLog(
  message: Message | PartialMessage,
  config: GuildOpsChannelConfig,
  logger: BotLogger
): Promise<void> {
  if (!message.guild || message.author?.bot) {
    return;
  }
  await sendLogEmbed(
    message.guild,
    config.messageLogChannelId,
    buildMessageDeleteEmbed(message),
    logger
  );
}

export async function handleMessageUpdateLog(
  oldMsg: Message | PartialMessage,
  newMsg: Message | PartialMessage,
  config: GuildOpsChannelConfig,
  logger: BotLogger
): Promise<void> {
  if (!newMsg.guild || newMsg.author?.bot) {
    return;
  }
  const embed = buildMessageUpdateEmbed(oldMsg, newMsg);
  if (!embed) {
    return;
  }
  await sendLogEmbed(newMsg.guild, config.messageLogChannelId, embed, logger);
}

export async function handleVoiceLog(
  oldState: VoiceState,
  newState: VoiceState,
  config: GuildOpsChannelConfig,
  logger: BotLogger
): Promise<void> {
  if (!config.voiceLogChannelId) {
    return;
  }
  const member = newState.member ?? oldState.member;
  if (!member || member.user.bot) {
    return;
  }
  if (oldState.channelId === newState.channelId) {
    return;
  }

  let title = "🔊 กิจกรรมห้องเสียง";
  let color = 0x3b82f6;
  let description = "";

  if (!oldState.channelId && newState.channelId) {
    title = "🔊 เข้าห้องเสียง";
    color = 0x22c55e;
    description = `<@${member.id}> เข้าห้อง <#${newState.channelId}>`;
  } else if (oldState.channelId && !newState.channelId) {
    title = "🔇 ออกจากห้องเสียง";
    color = 0x64748b;
    description = `<@${member.id}> ออกจากห้อง <#${oldState.channelId}>`;
  } else if (oldState.channelId && newState.channelId) {
    title = "🔀 ย้ายห้องเสียง";
    color = 0xf59e0b;
    description = `<@${member.id}> ย้ายจาก <#${oldState.channelId}> → <#${newState.channelId}>`;
  }

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();

  await sendLogEmbed(member.guild, config.voiceLogChannelId, embed, logger);
}
