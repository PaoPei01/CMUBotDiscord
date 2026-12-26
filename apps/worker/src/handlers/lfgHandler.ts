import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse } from "../discord/respond.js";
import type {
  DiscordActionRowComponent,
  DiscordEmbed,
  DiscordInteraction,
  DiscordWebhookPayload
} from "../discord/types.js";
import { editChannelMessage } from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

export type LfgCategory = "study" | "game" | "ride" | "activity";
export type LfgStatus = "open" | "full" | "closed" | "expired";

export type LfgPostRow = {
  category: LfgCategory;
  channel_id: string;
  created_at?: string;
  expires_at: string;
  guild_id: string;
  host_user_id: string;
  id: string;
  max_slots: number;
  member_ids: string[];
  message_id: string | null;
  note: string | null;
  status: LfgStatus;
  title: string;
};

export const LFG_MAX_ACTIVE_POSTS_PER_USER = 2;

const ADMINISTRATOR_BIT = 0x8n;

const LFG_META: Record<LfgCategory, { color: number; label: string }> = {
  activity: { color: 0xec4899, label: "✨ ทำกิจกรรม / กินข้าว" },
  game: { color: 0x10b981, label: "🎮 หาตี้เล่นเกม" },
  ride: { color: 0xf59e0b, label: "🚐 แชร์รถแดง / เดินทาง" },
  study: { color: 0x7c3aed, label: "📚 หาเพื่อนติว / อ่านหนังสือ" }
};

const LFG_STATUS_LABEL: Record<LfgStatus, string> = {
  closed: "🔒 ปิดรับแล้ว",
  expired: "⏰ หมดเวลารับสมัครแล้ว",
  full: "🟡 เต็มแล้ว",
  open: "🟢 เปิดรับอยู่"
};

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

function getUserId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

function getOption(interaction: DiscordInteraction, name: string): string | number | boolean | undefined {
  return interaction.data?.options?.find((opt) => opt.name === name)?.value;
}

function normalizeCategory(raw: unknown): LfgCategory {
  if (raw === "study" || raw === "game" || raw === "ride" || raw === "activity") {
    return raw;
  }
  return "study";
}

function clampSlots(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) {
    return 4;
  }
  return Math.min(20, Math.max(2, Math.floor(n)));
}

function clampDurationHours(raw: unknown): number {
  const n = typeof raw === "string" || typeof raw === "number" ? Number(raw) : 4;
  if ([1, 2, 4, 12, 24].includes(n)) {
    return n;
  }
  return 4;
}

export function buildLfgMessagePayload(post: LfgPostRow): DiscordWebhookPayload {
  const meta = LFG_META[post.category] ?? LFG_META.study;
  const members = post.member_ids.length > 0 ? post.member_ids : [post.host_user_id];
  const isClosed = post.status === "closed" || post.status === "expired";
  const expiresUnix = Math.floor(Date.parse(post.expires_at) / 1000);
  const memberMentions = members.map((id) => `<@${id}>`).join(", ");

  const embed: DiscordEmbed = {
    color: isClosed ? 0x64748b : meta.color,
    description: post.note?.trim() || "กดปุ่ม **เข้าร่วม / ออก** ด้านล่างเพื่อลงชื่อได้เลยครับ!",
    fields: [
      { inline: true, name: "หมวดหมู่", value: meta.label },
      { inline: true, name: "สถานะ", value: LFG_STATUS_LABEL[post.status] },
      {
        inline: true,
        name: "หมดเวลารับสมัคร",
        value: Number.isFinite(expiresUnix) ? `<t:${expiresUnix}:R>` : "-"
      },
      {
        inline: false,
        name: `สมาชิก (${members.length}/${post.max_slots} คน)`,
        value: memberMentions
      },
      { inline: true, name: "ผู้สร้างโพสต์", value: `<@${post.host_user_id}>` }
    ],
    footer: { text: "Hello CMU • ใช้ /lfg เพื่อเปิดหาเพื่อนติว/หาตี้/แชร์รถแดง" },
    title: `${meta.label.split(" ")[0] ?? "📣"} ${post.title}`
  };

  const components: DiscordActionRowComponent[] = [
    {
      components: [
        {
          custom_id: `lfg:toggle:${post.id}`,
          disabled: isClosed,
          label: "เข้าร่วม / ออก",
          style: isClosed ? 2 : 1,
          type: 2
        },
        {
          custom_id: `lfg:close:${post.id}`,
          disabled: isClosed,
          label: "ปิดรับคน",
          style: 4,
          type: 2
        }
      ],
      type: 1
    }
  ];

  return { components, embeds: [embed] };
}

export async function handleLfgCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const guildId = interaction.guild_id;
  const channelId = interaction.channel_id;
  const hostUserId = getUserId(interaction);

  if (!guildId || !channelId || !hostUserId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำสั่ง `/lfg` ต้องใช้งานภายในเซิร์ฟเวอร์เท่านั้นครับ" },
      token: interaction.token
    });
    return;
  }

  const rawTitle = String(getOption(interaction, "title") ?? "").trim();
  if (!rawTitle) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "กรุณาระบุหัวข้อที่ต้องการหาเพื่อน/หาตี้ครับ" },
      token: interaction.token
    });
    return;
  }

  const category = normalizeCategory(getOption(interaction, "type"));
  const title = rawTitle.slice(0, 100);
  const maxSlots = clampSlots(getOption(interaction, "slots"));
  const durationHours = clampDurationHours(getOption(interaction, "duration"));
  const rawNote = String(getOption(interaction, "note") ?? "").trim();
  const note = rawNote ? rawNote.slice(0, 300) : null;
  const expiresAt = new Date(Date.now() + durationHours * 60 * 60 * 1000).toISOString();

  const supabase = createSupabaseClient(env);

  try {
    if (!hasAdminBit(interaction)) {
      const nowIso = new Date().toISOString();
      const activePosts = await supabase.request<Array<{ id: string }>>(
        `lfg_posts?guild_id=eq.${encodeURIComponent(guildId)}&host_user_id=eq.${encodeURIComponent(hostUserId)}&status=in.(open,full)&expires_at=gt.${encodeURIComponent(nowIso)}&select=id&limit=${LFG_MAX_ACTIVE_POSTS_PER_USER}`
      );
      if (activePosts.length >= LFG_MAX_ACTIVE_POSTS_PER_USER) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: `⚠️ คุณมีโพสต์หาเพื่อนที่กำลังเปิดอยู่ครบ **${LFG_MAX_ACTIVE_POSTS_PER_USER} โพสต์** แล้วครับ กรุณากด **ปิดรับคน** ในโพสต์เดิมก่อนสร้างโพสต์ใหม่นะครับ`
          },
          token: interaction.token
        });
        return;
      }
    }

    const inserted = await supabase.request<LfgPostRow[]>("lfg_posts", {
      body: JSON.stringify({
        category,
        channel_id: channelId,
        expires_at: expiresAt,
        guild_id: guildId,
        host_user_id: hostUserId,
        max_slots: maxSlots,
        member_ids: [hostUserId],
        note,
        status: "open",
        title
      }),
      headers: { Prefer: "return=representation" },
      method: "POST"
    });
    const post = inserted[0];
    if (!post) {
      throw new Error("Failed to insert LFG post");
    }

    const message = await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: buildLfgMessagePayload(post),
      token: interaction.token
    });

    if (message.id) {
      await supabase.request(`lfg_posts?id=eq.${encodeURIComponent(post.id)}`, {
        body: JSON.stringify({ message_id: message.id }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
    }
  } catch (error) {
    console.error("LFG command failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "❌ สร้างโพสต์หาเพื่อนไม่สำเร็จ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export async function handleLfgComponentAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  nowMs: number = Date.now()
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const userId = getUserId(interaction);
  const parts = customId.split(":");
  const action = parts[1];
  const postId = parts[2];

  if (!userId || !postId || (action !== "toggle" && action !== "close")) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำขอไม่ถูกต้องครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);

  try {
    const rows = await supabase.request<LfgPostRow[]>(
      `lfg_posts?id=eq.${encodeURIComponent(postId)}&limit=1`
    );
    const post = rows[0];
    if (!post) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "ไม่พบโพสต์นี้แล้วครับ (อาจถูกลบไปแล้ว)" },
        token: interaction.token
      });
      return;
    }

    if (post.status === "closed" || post.status === "expired") {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: `โพสต์นี้${LFG_STATUS_LABEL[post.status]}แล้วครับ` },
        token: interaction.token
      });
      return;
    }

    if (Date.parse(post.expires_at) <= nowMs) {
      const expiredPost: LfgPostRow = { ...post, status: "expired" };
      await supabase.request(`lfg_posts?id=eq.${encodeURIComponent(post.id)}`, {
        body: JSON.stringify({ status: "expired" }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && post.message_id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: post.channel_id,
          messageId: post.message_id,
          payload: buildLfgMessagePayload(expiredPost)
        });
      }
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "⏰ โพสต์นี้หมดเวลารับสมัครแล้วครับ" },
        token: interaction.token
      });
      return;
    }

    if (action === "close") {
      if (post.host_user_id !== userId && !hasAdminBit(interaction)) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "ปุ่มนี้กดได้เฉพาะผู้สร้างโพสต์หรือแอดมินเท่านั้นครับ" },
          token: interaction.token
        });
        return;
      }

      const closedPost: LfgPostRow = { ...post, status: "closed" };
      await supabase.request(`lfg_posts?id=eq.${encodeURIComponent(post.id)}`, {
        body: JSON.stringify({ status: "closed" }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && post.message_id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: post.channel_id,
          messageId: post.message_id,
          payload: buildLfgMessagePayload(closedPost)
        });
      }
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "🔒 ปิดรับสมัครเรียบร้อยแล้วครับ" },
        token: interaction.token
      });
      return;
    }

    // action === "toggle"
    const currentMembers = post.member_ids.length > 0 ? [...post.member_ids] : [post.host_user_id];
    const alreadyJoined = currentMembers.includes(userId);
    let replyText: string;

    if (alreadyJoined) {
      if (userId === post.host_user_id) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "คุณเป็นผู้สร้างโพสต์ — หากต้องการยกเลิกให้กดปุ่ม **ปิดรับคน** แทนนะครับ" },
          token: interaction.token
        });
        return;
      }
      const nextMembers = currentMembers.filter((id) => id !== userId);
      const nextStatus: LfgStatus = nextMembers.length >= post.max_slots ? "full" : "open";
      const updatedPost: LfgPostRow = { ...post, member_ids: nextMembers, status: nextStatus };

      await supabase.request(`lfg_posts?id=eq.${encodeURIComponent(post.id)}`, {
        body: JSON.stringify({ member_ids: nextMembers, status: nextStatus }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && post.message_id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: post.channel_id,
          messageId: post.message_id,
          payload: buildLfgMessagePayload(updatedPost)
        });
      }
      replyText = "👋 ถอนชื่อออกจากโพสต์นี้เรียบร้อยแล้วครับ";
    } else {
      if (currentMembers.length >= post.max_slots) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: `🟡 โพสต์นี้เต็มแล้วครับ (${currentMembers.length}/${post.max_slots} คน)` },
          token: interaction.token
        });
        return;
      }
      const nextMembers = [...currentMembers, userId];
      const nextStatus: LfgStatus = nextMembers.length >= post.max_slots ? "full" : "open";
      const updatedPost: LfgPostRow = { ...post, member_ids: nextMembers, status: nextStatus };

      await supabase.request(`lfg_posts?id=eq.${encodeURIComponent(post.id)}`, {
        body: JSON.stringify({ member_ids: nextMembers, status: nextStatus }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && post.message_id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: post.channel_id,
          messageId: post.message_id,
          payload: buildLfgMessagePayload(updatedPost)
        });
      }
      replyText =
        nextStatus === "full"
          ? `✅ เข้าร่วมแล้วครับ! ตอนนี้ครบจำนวนแล้ว (${nextMembers.length}/${post.max_slots} คน)`
          : `✅ เข้าร่วมแล้วครับ (${nextMembers.length}/${post.max_slots} คน)`;
    }

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: replyText },
      token: interaction.token
    });
  } catch (error) {
    console.error("LFG component failed", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "❌ อัปเดตสถานะโพสต์ไม่สำเร็จ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export async function runLfgExpiryCron(
  env: WorkerEnv,
  nowMs: number = Date.now()
): Promise<{ checkedCount: number; expiredCount: number }> {
  const supabase = createSupabaseClient(env);
  const nowIso = new Date(nowMs).toISOString();

  const rows = await supabase.request<LfgPostRow[]>(
    `lfg_posts?status=in.(open,full)&expires_at=lte.${encodeURIComponent(nowIso)}&order=expires_at.asc&limit=20`
  );

  let expiredCount = 0;
  for (const post of rows) {
    try {
      const expiredPost: LfgPostRow = { ...post, status: "expired" };
      await supabase.request(`lfg_posts?id=eq.${encodeURIComponent(post.id)}`, {
        body: JSON.stringify({ status: "expired" }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      if (env.DISCORD_BOT_TOKEN && post.message_id) {
        try {
          await editChannelMessage({
            botToken: env.DISCORD_BOT_TOKEN,
            channelId: post.channel_id,
            messageId: post.message_id,
            payload: buildLfgMessagePayload(expiredPost)
          });
        } catch {
          // Message or channel may have been deleted; status is already updated in DB.
        }
      }
      expiredCount += 1;
    } catch (error) {
      console.error("LFG expiry update failed for post", {
        error: error instanceof Error ? error.message : String(error),
        postId: post.id
      });
    }
  }

  return { checkedCount: rows.length, expiredCount };
}
