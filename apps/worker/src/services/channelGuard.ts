import type { WorkerEnv } from "../env.js";
import type { DiscordInteraction, DiscordWebhookPayload } from "../discord/types.js";

export type GuardedCommand =
  | "ask"
  | "bus"
  | "calendar"
  | "campus"
  | "dorm"
  | "eat"
  | "lfg"
  | "pm25"
  | "review"
  | "sheet"
  | "split"
  | "study"
  | "vocab";

const ADMINISTRATOR_BIT = 0x8n;

function hasAdminBit(interaction: DiscordInteraction): boolean {
  const raw = interaction.member?.permissions;
  if (!raw) {
    return false;
  }
  try {
    return (BigInt(raw) & ADMINISTRATOR_BIT) === ADMINISTRATOR_BIT;
  } catch {
    return false;
  }
}

export type ChannelGuardDecision =
  | {
      allowed: false;
      message: string;
    }
  | {
      allowed: true;
      ephemeral: boolean;
      redirectHint?: string;
    };

function nonEmptyIds(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw?.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

function matchesAnyChannel(interaction: DiscordInteraction, allowedIds: string[]): boolean {
  const channelId = interaction.channel_id?.trim();
  const parentId = interaction.channel?.parent_id?.trim();
  if (channelId && allowedIds.includes(channelId)) {
    return true;
  }
  if (parentId && allowedIds.includes(parentId)) {
    return true;
  }
  return false;
}

function formatChannelMentions(ids: string[]): string {
  if (ids.length === 0) {
    return "ห้องบอท";
  }
  if (ids.length === 1) {
    return `<#${ids[0]}>`;
  }
  return `${ids
    .slice(0, -1)
    .map((id) => `<#${id}>`)
    .join(", ")} หรือ <#${ids[ids.length - 1]}>`;
}

/**
 * Evaluates whether a slash command should be:
 * - Hard-blocked with a redirect message (`/vocab` outside allowed channels),
 * - Allowed publicly (inside the command's designated channel(s)), or
 * - Auto-ephemeral (only visible to the caller) with a gentle hint pointing to the public bot channel.
 *
 * When no channel env vars are configured (e.g. unit tests), commands are allowed publicly by default.
 */
export function evaluateChannelGuard(
  command: GuardedCommand,
  interaction: DiscordInteraction,
  env: Pick<
    WorkerEnv,
    | "BOT_GENERAL_CHANNEL_ID"
    | "PM25_CHANNEL_ID"
    | "SALAPAO_DORM_FORUM_ID"
    | "SALAPAO_SHEET_FORUM_ID"
    | "VOCAB_CHANNEL_ID"
  >
): ChannelGuardDecision {
  const botGeneral = env.BOT_GENERAL_CHANNEL_ID?.trim() || undefined;
  const vocabChannel = env.VOCAB_CHANNEL_ID?.trim() || undefined;
  const pm25Channel = env.PM25_CHANNEL_ID?.trim() || undefined;
  const sheetForum = env.SALAPAO_SHEET_FORUM_ID?.trim() || undefined;
  const dormForum = env.SALAPAO_DORM_FORUM_ID?.trim() || undefined;

  // Allow administrators to test any command freely (e.g. inside #🧪-เทสระบบ)
  if (hasAdminBit(interaction)) {
    return { allowed: true, ephemeral: false };
  }

  // Allow /study publicly inside any voice channel text chat (type 2 = GuildVoice)
  if (command === "study" && interaction.channel?.type === 2) {
    return { allowed: true, ephemeral: false };
  }

  if (command === "vocab") {
    const allowed = nonEmptyIds([vocabChannel, botGeneral]);
    if (allowed.length === 0 || matchesAnyChannel(interaction, allowed)) {
      return { allowed: true, ephemeral: false };
    }
    const primary = vocabChannel ? `<#${vocabChannel}>` : formatChannelMentions(allowed);
    const secondary =
      vocabChannel && botGeneral && vocabChannel !== botGeneral
        ? ` (หรือ <#${botGeneral}>)`
        : "";
    return {
      allowed: false,
      message: `🎮 มินิเกมคำศัพท์เล่นได้ที่ห้อง ${primary}${secondary} นะครับ กดแท็กห้องเพื่อไปเล่นได้เลย!`
    };
  }

  let publicAllowed: string[];
  switch (command) {
    case "pm25":
      publicAllowed = nonEmptyIds([pm25Channel, botGeneral]);
      break;
    case "sheet":
      publicAllowed = nonEmptyIds([sheetForum, botGeneral]);
      break;
    case "dorm":
      publicAllowed = nonEmptyIds([dormForum, botGeneral]);
      break;
    default:
      publicAllowed = nonEmptyIds([botGeneral]);
      break;
  }

  if (publicAllowed.length === 0 || matchesAnyChannel(interaction, publicAllowed)) {
    return { allowed: true, ephemeral: false };
  }

  const hintTargets =
    command === "pm25" ? nonEmptyIds([pm25Channel, botGeneral]) : nonEmptyIds([botGeneral, ...publicAllowed]);

  return {
    allowed: true,
    ephemeral: true,
    redirectHint: `💡 ตอบแบบเห็นคนเดียวเพื่อไม่ให้รกห้องแชท — อยากแชร์ให้เพื่อนเห็นด้วย ใช้ใน ${formatChannelMentions(hintTargets)} ได้เลยครับ`
  };
}

export function attachEphemeralHint(
  payload: DiscordWebhookPayload,
  hint?: string
): DiscordWebhookPayload {
  if (!hint) {
    return payload;
  }
  const existing = payload.content?.trim();
  return {
    ...payload,
    content: existing ? `${existing}\n\n${hint}` : hint
  };
}
