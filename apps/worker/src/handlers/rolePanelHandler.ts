import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse } from "../discord/respond.js";
import type { DiscordInteraction } from "../discord/types.js";
import { addGuildMemberRole, removeGuildMemberRole } from "../services/discordRest.js";
import {
  buildRolePanelPayload,
  computeRoleDiff,
  getRolePanelById,
  getRolePanelBySlug
} from "../services/rolePanelService.js";
import { createSupabaseClient } from "../services/supabaseClient.js";

const ADMINISTRATOR_BIT = 0x8n;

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

export async function handleRolePanelCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  if (!hasAdministratorPermission(interaction)) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ" },
      token: interaction.token
    });
    return;
  }

  const guildId = interaction.guild_id;
  const slug = String(
    interaction.data?.options?.find((opt) => opt.name === "slug")?.value ?? ""
  ).trim();

  if (!guildId || !slug) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "กรุณาระบุ `slug` ของแผงยศ (ดูได้ในหน้า Admin Web `/role-panels`)"
      },
      token: interaction.token
    });
    return;
  }

  try {
    const supabase = createSupabaseClient(env);
    const panel = await getRolePanelBySlug(supabase, guildId, slug);
    if (!panel) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content: `❌ ไม่พบแผงยศ \`${slug}\` กรุณาสร้างก่อนที่หน้า Admin Web \`/role-panels\``
        },
        token: interaction.token
      });
      return;
    }

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: buildRolePanelPayload(panel),
      token: interaction.token
    });
  } catch (error) {
    console.error("role-panel command error", {
      error: error instanceof Error ? error.message : String(error),
      slug
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างโหลดแผงยศ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export async function handleRolePanelSelectAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const guildId = interaction.guild_id;
  const userId = interaction.member?.user?.id ?? interaction.user?.id ?? null;
  const customId = interaction.data?.custom_id ?? "";
  const panelId = customId.replace("rolepanel:select:", "").trim();
  const selectedRoleIds = interaction.data?.values ?? [];

  if (!guildId || !userId || !panelId || !env.DISCORD_BOT_TOKEN) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถอัปเดตยศได้ในขณะนี้ครับ" },
      token: interaction.token
    });
    return;
  }

  try {
    const supabase = createSupabaseClient(env);
    const panel = await getRolePanelById(supabase, panelId);
    if (!panel) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "❌ ไม่พบแผงยศนี้ในระบบแล้ว (อาจถูกลบโดยแอดมิน)" },
        token: interaction.token
      });
      return;
    }

    const panelRoleIds = panel.options.map((opt) => opt.role_id).filter(Boolean);
    const currentRoles = interaction.member?.roles ?? [];
    const { toAdd, toRemove } = computeRoleDiff({
      currentRoles,
      panelRoleIds,
      selectedRoleIds
    });

    for (const roleId of toAdd) {
      await addGuildMemberRole({
        botToken: env.DISCORD_BOT_TOKEN,
        guildId,
        roleId,
        userId
      });
    }
    for (const roleId of toRemove) {
      await removeGuildMemberRole({
        botToken: env.DISCORD_BOT_TOKEN,
        guildId,
        roleId,
        userId
      });
    }

    if (toAdd.length === 0 && toRemove.length === 0) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "ℹ️ ยศของคุณตรงตามที่เลือกไว้อยู่แล้วครับ" },
        token: interaction.token
      });
      return;
    }

    const lines: string[] = ["✅ อัปเดตยศเรียบร้อยแล้วครับ:"];
    if (toAdd.length > 0) {
      lines.push(`• เพิ่ม: ${toAdd.map((id) => `<@&${id}>`).join(", ")}`);
    }
    if (toRemove.length > 0) {
      lines.push(`• ถอดออก: ${toRemove.map((id) => `<@&${id}>`).join(", ")}`);
    }

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: lines.join("\n") },
      token: interaction.token
    });
  } catch (error) {
    console.error("rolepanel select error", {
      error: error instanceof Error ? error.message : String(error),
      panelId
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างอัปเดตยศ กรุณาแจ้งแอดมินตรวจสอบลำดับยศครับ" },
      token: interaction.token
    });
  }
}
