import type { WorkerEnv } from "../env.js";
import {
  editOriginalInteractionResponse,
  ephemeralDiscordResponse,
  jsonResponse,
  modalDiscordResponse
} from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordInteraction } from "../discord/types.js";
import { putChannelPermission, sendChannelMessage, updateChannel } from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import {
  getOwnedTempVoiceChannel,
  updateTempVoiceState
} from "../services/tempVoiceService.js";
import { getGuildSettings } from "../services/verificationService.js";

const ADMINISTRATOR_BIT = 0x8n;
const VIEW_CHANNEL_BIT = "1024"; // 1 << 10
const CONNECT_BIT = "1048576"; // 1 << 20
const VIEW_AND_CONNECT_BITS = "1049600"; // VIEW_CHANNEL | CONNECT

function getInteractionUserId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

function hasAdministratorPermission(interaction: DiscordInteraction): boolean {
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

function getModalValue(interaction: DiscordInteraction, fieldId: string): string {
  for (const row of interaction.data?.components ?? []) {
    for (const component of row.components) {
      if (component.custom_id === fieldId) {
        return component.value?.trim() ?? "";
      }
    }
  }
  return "";
}

export function buildVoicePanelPayload(): {
  components: DiscordActionRowComponent[];
  embeds: Array<{
    color: number;
    description: string;
    fields: Array<{ name: string; value: string }>;
    title: string;
  }>;
} {
  return {
    components: [
      {
        components: [
          {
            custom_id: "voice:lock",
            label: "🔒 ล็อกห้อง",
            style: 4,
            type: 2
          },
          {
            custom_id: "voice:unlock",
            label: "🔓 ปลดล็อกห้อง",
            style: 3,
            type: 2
          },
          {
            custom_id: "voice:limit",
            label: "👥 จำกัดจำนวนคน",
            style: 1,
            type: 2
          },
          {
            custom_id: "voice:rename",
            label: "✏️ เปลี่ยนชื่อห้อง",
            style: 2,
            type: 2
          }
        ],
        type: 1
      }
    ],
    embeds: [
      {
        color: 0x7c3aed,
        description:
          "เข้าห้อง **`➕ สร้างห้องคุยทั่วไป`** หรือ **`➕ สร้างห้องอ่านหนังสือ (Study)`** เพื่อสร้างห้องเสียงส่วนตัวอัตโนมัติ (ห้องจะถูกลบเองเมื่อไม่มีคนอยู่) และใช้ปุ่มด้านล่างเพื่อควบคุมห้องของคุณ:",
        fields: [
          { name: "🔒 ล็อกห้อง / 🔓 ปลดล็อกห้อง", value: "ปิดหรือเปิดให้สมาชิกคนอื่นกดเข้าห้องได้" },
          { name: "👥 จำกัดจำนวนคน", value: "ตั้งจำนวนสมาชิกสูงสุด (0 = ไม่จำกัด, สูงสุด 99)" },
          { name: "✏️ เปลี่ยนชื่อห้อง", value: "ตั้งชื่อห้องเสียงของคุณเอง" }
        ],
        title: "🔐 แผงควบคุมห้องเสียงอัตโนมัติ (Voice Creator)"
      }
    ]
  };
}

export function handleVoicePanelCommand(interaction: DiscordInteraction): Response {
  if (!hasAdministratorPermission(interaction)) {
    return ephemeralDiscordResponse("คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ");
  }

  return jsonResponse({
    data: buildVoicePanelPayload(),
    type: 4
  });
}

export async function postVoicePanelDirectAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  if (!env.DISCORD_BOT_TOKEN || !interaction.channel_id) {
    return;
  }
  try {
    await sendChannelMessage({
      botToken: env.DISCORD_BOT_TOKEN,
      channelId: interaction.channel_id,
      payload: buildVoicePanelPayload()
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "✅ โพสต์แผงควบคุมห้องเสียงในนาม **ช้างน้อย CMU** เรียบร้อยแล้วครับ" },
      token: interaction.token
    });
  } catch (error) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: `❌ โพสต์แผงควบคุมห้องเสียงไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`
      },
      token: interaction.token
    });
  }
}

export function handleVoiceComponentSync(interaction: DiscordInteraction): Response | null {
  const customId = interaction.data?.custom_id ?? "";

  if (customId === "voice:limit") {
    return modalDiscordResponse({
      components: [
        {
          components: [
            {
              custom_id: "limit",
              label: "จำนวนสมาชิกสูงสุด (0 = ไม่จำกัด, 1–99)",
              max_length: 2,
              min_length: 1,
              placeholder: "เช่น 4 หรือ 0",
              required: true,
              style: 1,
              type: 4
            }
          ],
          type: 1
        }
      ],
      customId: "voice:modal_limit",
      title: "จำกัดจำนวนคนในห้องเสียง"
    });
  }

  if (customId === "voice:rename") {
    return modalDiscordResponse({
      components: [
        {
          components: [
            {
              custom_id: "name",
              label: "ชื่อห้องเสียงใหม่",
              max_length: 80,
              min_length: 1,
              placeholder: "เช่น อ่านหนังสือฟิสิกส์ / เล่น Valorant",
              required: true,
              style: 1,
              type: 4
            }
          ],
          type: 1
        }
      ],
      customId: "voice:modal_rename",
      title: "เปลี่ยนชื่อห้องเสียงชั่วคราว"
    });
  }

  return null;
}

const NO_ROOM_MESSAGE =
  "คุณยังไม่ได้เป็นเจ้าของห้องเสียงชั่วคราว กรุณาเข้าห้อง ➕ สร้างห้องคุยทั่วไป หรือ ➕ สร้างห้องอ่านหนังสือ (Study) ก่อนครับ";

export async function handleVoiceActionAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const guildId = interaction.guild_id;
  const userId = getInteractionUserId(interaction);

  if (!guildId || !userId || !env.DISCORD_BOT_TOKEN) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถดำเนินการกับห้องเสียงได้ในขณะนี้ครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);

  try {
    const owned = await getOwnedTempVoiceChannel(supabase, guildId, userId);
    if (!owned) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: NO_ROOM_MESSAGE },
        token: interaction.token
      });
      return;
    }

    if (customId === "voice:lock") {
      const settings = await getGuildSettings(supabase, guildId).catch(() => null);
      const roleIds = Array.from(
        new Set(
          [settings?.dek_cmu_role_id, settings?.outsider_role_id].filter(
            (id): id is string => Boolean(id && id.trim())
          )
        )
      );

      // Keep @everyone denied VIEW_CHANNEL | CONNECT so unverified members never see private rooms
      await putChannelPermission({
        allow: "0",
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: owned.channel_id,
        deny: VIEW_AND_CONNECT_BITS,
        overwriteId: guildId,
        type: 0
      });
      // Deny CONNECT at the verified role level so role-allow doesn't override @everyone deny
      for (const roleId of roleIds) {
        await putChannelPermission({
          allow: VIEW_CHANNEL_BIT,
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: owned.channel_id,
          deny: CONNECT_BIT,
          overwriteId: roleId,
          type: 0
        });
      }
      // Ensure owner can still view and connect
      await putChannelPermission({
        allow: VIEW_AND_CONNECT_BITS,
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: owned.channel_id,
        deny: "0",
        overwriteId: userId,
        type: 1
      });
      await updateTempVoiceState(supabase, owned.channel_id, { is_locked: true });
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "🔒 ล็อกห้องเสียงของคุณแล้ว (สมาชิกทั่วไปไม่สามารถกดเข้าได้ แต่ยังคงซ่อนจากผู้ไม่ยืนยันตัวตน)" },
        token: interaction.token
      });
      return;
    }

    if (customId === "voice:unlock") {
      const settings = await getGuildSettings(supabase, guildId).catch(() => null);
      const roleIds = Array.from(
        new Set(
          [settings?.dek_cmu_role_id, settings?.outsider_role_id].filter(
            (id): id is string => Boolean(id && id.trim())
          )
        )
      );

      // Preserve @everyone deny VIEW_CHANNEL so unverified members stay blocked
      await putChannelPermission({
        allow: "0",
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: owned.channel_id,
        deny: VIEW_CHANNEL_BIT,
        overwriteId: guildId,
        type: 0
      });
      for (const roleId of roleIds) {
        await putChannelPermission({
          allow: VIEW_AND_CONNECT_BITS,
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: owned.channel_id,
          deny: "0",
          overwriteId: roleId,
          type: 0
        });
      }
      await updateTempVoiceState(supabase, owned.channel_id, { is_locked: false });
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "🔓 ปลดล็อกห้องเสียงของคุณแล้ว (สมาชิกที่ยืนยันตัวตนแล้วสามารถเข้าได้)" },
        token: interaction.token
      });
    }
  } catch (error) {
    console.error("Voice action handler error", {
      customId,
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างจัดการห้องเสียง กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export async function handleVoiceModalAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const guildId = interaction.guild_id;
  const userId = getInteractionUserId(interaction);

  if (!guildId || !userId || !env.DISCORD_BOT_TOKEN) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถดำเนินการกับห้องเสียงได้ในขณะนี้ครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);

  try {
    const owned = await getOwnedTempVoiceChannel(supabase, guildId, userId);
    if (!owned) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: NO_ROOM_MESSAGE },
        token: interaction.token
      });
      return;
    }

    if (customId === "voice:modal_limit") {
      const rawLimit = getModalValue(interaction, "limit");
      const parsedLimit = Number.parseInt(rawLimit, 10);
      if (!/^\d{1,2}$/u.test(rawLimit) || !Number.isFinite(parsedLimit) || parsedLimit < 0 || parsedLimit > 99) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "❌ กรุณากรอกตัวเลขระหว่าง 0 ถึง 99 เท่านั้นครับ (0 = ไม่จำกัด)" },
          token: interaction.token
        });
        return;
      }

      await updateChannel({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: owned.channel_id,
        payload: { user_limit: parsedLimit }
      });
      await updateTempVoiceState(supabase, owned.channel_id, { user_limit: parsedLimit });
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content:
            parsedLimit === 0
              ? "👥 ยกเลิกการจำกัดจำนวนคนในห้องเสียงของคุณแล้ว"
              : `👥 ตั้งค่าจำกัดจำนวนคนในห้องเสียงเป็น **${parsedLimit} คน** เรียบร้อย`
        },
        token: interaction.token
      });
      return;
    }

    if (customId === "voice:modal_rename") {
      const nextName = getModalValue(interaction, "name").replace(/\s+/gu, " ").trim().slice(0, 80);
      if (!nextName) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "❌ ชื่อห้องต้องไม่เป็นค่าว่างครับ" },
          token: interaction.token
        });
        return;
      }

      await updateChannel({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: owned.channel_id,
        payload: { name: nextName }
      });
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: `✏️ เปลี่ยนชื่อห้องเสียงเป็น **${nextName}** เรียบร้อยแล้ว` },
        token: interaction.token
      });
    }
  } catch (error) {
    console.error("Voice modal handler error", {
      customId,
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างอัปเดตห้องเสียง กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}
