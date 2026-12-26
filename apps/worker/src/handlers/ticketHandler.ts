import type { WorkerEnv } from "../env.js";
import {
  editOriginalInteractionResponse,
  ephemeralDiscordResponse,
  jsonResponse,
  modalDiscordResponse
} from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordInteraction } from "../discord/types.js";
import {
  createGuildTextChannel,
  deleteChannel,
  type DiscordPermissionOverwrite,
  fetchAllChannelMessages,
  sendChannelMessage
} from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import {
  buildTranscriptMarkdown,
  claimTicketRecord,
  closeTicketRecord,
  createTicketRecord,
  findOpenTicketByOpener,
  getTicketByChannelId,
  sanitizeTicketChannelName,
  type TicketCategory
} from "../services/ticketService.js";
import { getGuildSettings } from "../services/verificationService.js";

const ADMINISTRATOR_BIT = 0x8n;
const VIEW_CHANNEL_BIT = "1024";
const TICKET_MEMBER_ALLOW_BITS = "68608"; // VIEW_CHANNEL | SEND_MESSAGES | READ_MESSAGE_HISTORY

const categoryLabels: Record<TicketCategory, string> = {
  general: "ติดต่อแอดมิน / สอบถามทั่วไป",
  partner: "ติดต่อพาร์ทเนอร์ / โฆษณา",
  report: "รายงานพฤติกรรม / แจ้งปัญหา",
  verify: "แจ้งปัญหายืนยันตัวตน"
};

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

function isStaffMember(interaction: DiscordInteraction, staffRoleId: string | null | undefined): boolean {
  if (hasAdministratorPermission(interaction)) {
    return true;
  }
  if (!staffRoleId) {
    return false;
  }
  return Boolean(interaction.member?.roles?.includes(staffRoleId));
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

export function buildTicketPanelPayload(): {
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
            custom_id: "ticket:open:general",
            label: "🎫 ติดต่อแอดมิน / สอบถามทั่วไป",
            style: 1,
            type: 2
          },
          {
            custom_id: "ticket:open:report",
            label: "🚨 รายงานปัญหา / พฤติกรรม",
            style: 4,
            type: 2
          },
          {
            custom_id: "ticket:open:verify",
            label: "🔐 ปัญหายืนยันตัวตน",
            style: 2,
            type: 2
          },
          {
            custom_id: "ticket:open:partner",
            label: "🤝 ติดต่อพาร์ทเนอร์ / โฆษณา",
            style: 1,
            type: 2
          },
          {
            custom_id: "community_feedback:open",
            label: "💡 ส่งฟีดแบค / เสนอแนะ",
            style: 3,
            type: 2
          }
        ],
        type: 1
      }
    ],
    embeds: [
      {
        color: 0x2563eb,
        description:
          "หากต้องการติดต่อทีมงานแบบส่วนตัว กดเลือกหมวดหมู่ด้านล่างเพื่อเปิดห้อง Ticket ได้เลยครับ ระบบจะสร้างห้องส่วนตัวให้ทันที และเก็บ Transcript ไว้เมื่อปิดเรื่อง",
        fields: [
          {
            name: "🎫 ติดต่อแอดมิน / สอบถามทั่วไป",
            value: "เสนอแนะกิจกรรม, สมัครทีมงาน (`OFOA` / `Creator`), หรือสอบถามเรื่องทั่วไป"
          },
          {
            name: "🚨 รายงานปัญหา / พฤติกรรม",
            value: "รายงานสมาชิกที่ทำผิดกฎ สแปม หรือปัญหาการใช้งานเซิร์ฟเวอร์"
          },
          {
            name: "🔐 ปัญหายืนยันตัวตน",
            value: "ไม่ได้รับอีเมล OTP `@cmu.ac.th` หรือต้องการเปลี่ยนบัญชี Discord"
          },
          {
            name: "🤝 ติดต่อพาร์ทเนอร์ / โฆษณา",
            value:
              "แลกโปรโมตคอมมูนิตี้/มหาลัยอื่น, ขอพื้นที่ชมรม/ค่าย มช., หรือร่วมงานกับ SALAPAO STUDIO"
          },
          {
            name: "💡 ส่งฟีดแบค / เสนอแนะ",
            value:
              "เสนอฟีเจอร์ใหม่ แจ้งบัค/ข้อมูลผิด หรือติชมบอทและเซิร์ฟเวอร์แบบเร็ว ๆ โดยไม่ต้องเปิดห้อง (เลือกไม่ระบุตัวตนได้)"
          }
        ],
        title: "🛠️ ศูนย์ช่วยเหลือและเปิดตั๋ว (Hello CMU Support)"
      }
    ]
  };
}

export function handleTicketPanelCommand(interaction: DiscordInteraction): Response {
  if (!hasAdministratorPermission(interaction)) {
    return ephemeralDiscordResponse("คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ");
  }

  return jsonResponse({
    data: buildTicketPanelPayload(),
    type: 4
  });
}

export async function postTicketPanelDirectAsync(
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
      payload: buildTicketPanelPayload()
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "✅ โพสต์แผงเปิดตั๋วในนาม **ช้างน้อย CMU** เรียบร้อยแล้วครับ" },
      token: interaction.token
    });
  } catch (error) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: `❌ โพสต์แผงเปิดตั๋วไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`
      },
      token: interaction.token
    });
  }
}

export function handleTicketComponentSync(interaction: DiscordInteraction): Response | null {
  const customId = interaction.data?.custom_id ?? "";
  if (customId === "ticket:close") {
    return jsonResponse({
      data: {
        components: [
          {
            components: [
              {
                custom_id: "ticket:close_confirm",
                label: "✅ ยืนยันปิดตั๋วและลบห้อง",
                style: 4,
                type: 2
              },
              {
                custom_id: "ticket:close_cancel",
                label: "ยกเลิก",
                style: 2,
                type: 2
              }
            ],
            type: 1
          }
        ],
        content:
          "⚠️ คุณแน่ใจหรือไม่ว่าต้องการปิดตั๋วนี้? ระบบจะบันทึก Transcript (สูงสุด 500 ข้อความ) และลบห้องส่วนตัวทันทีครับ",
        flags: 64
      },
      type: 4
    });
  }

  if (customId === "ticket:close_cancel") {
    return ephemeralDiscordResponse("ยกเลิกการปิดตั๋วแล้วครับ");
  }

  if (!customId.startsWith("ticket:open:")) {
    return null;
  }

  const rawCategory = customId.replace("ticket:open:", "");
  const category: TicketCategory =
    rawCategory === "report" || rawCategory === "verify" || rawCategory === "partner"
      ? rawCategory
      : "general";

  return modalDiscordResponse({
    components: [
      {
        components: [
          {
            custom_id: "subject",
            label: category === "partner" ? "ชื่อคอมมูนิตี้ / ชมรม / แบรนด์" : "หัวข้อที่ต้องการติดต่อ",
            max_length: 100,
            min_length: 3,
            placeholder:
              category === "partner"
                ? "เช่น คอมมู Dek KU / ชมรมถ่ายภาพ มช. / หอพักหลังมอ"
                : "สรุปเรื่องสั้น ๆ เช่น ขอเปลี่ยนคณะ / แจ้งสแปม",
            required: true,
            style: 1,
            type: 4
          }
        ],
        type: 1
      },
      {
        components: [
          {
            custom_id: "details",
            label: "รายละเอียดเพิ่มเติม",
            max_length: 800,
            min_length: 5,
            placeholder:
              category === "partner"
                ? "ระบุจำนวนสมาชิก, ลิงก์/เพจ และรูปแบบความร่วมมือที่สนใจได้เลยครับ"
                : "ระบุรายละเอียดเพื่อให้ทีมงานช่วยได้เร็วที่สุด",
            required: true,
            style: 2,
            type: 4
          }
        ],
        type: 1
      }
    ],
    customId: `ticket:modal:${category}`,
    title: `เปิดตั๋ว: ${categoryLabels[category]}`.slice(0, 45)
  });
}

export async function handleTicketModalAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const guildId = interaction.guild_id;
  const userId = getInteractionUserId(interaction);

  if (!guildId || !userId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "คำสั่งนี้ต้องใช้งานภายในเซิร์ฟเวอร์เท่านั้นครับ" },
      token: interaction.token
    });
    return;
  }

  if (!env.DISCORD_BOT_TOKEN) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "⚠️ ยังไม่ได้ตั้งค่า `DISCORD_BOT_TOKEN` สำหรับสร้างห้อง Ticket ครับ" },
      token: interaction.token
    });
    return;
  }

  const rawCategory = customId.replace("ticket:modal:", "");
  const category: TicketCategory =
    rawCategory === "report" || rawCategory === "verify" || rawCategory === "partner"
      ? rawCategory
      : "general";
  const subject = getModalValue(interaction, "subject");
  const details = getModalValue(interaction, "details");

  const supabase = createSupabaseClient(env);

  try {
    const existingOpen = await findOpenTicketByOpener(supabase, guildId, userId);
    if (existingOpen) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content: `⚠️ คุณมี Ticket ที่ยังเปิดอยู่แล้วที่ <#${existingOpen.channel_id}> (Ticket #${existingOpen.ticket_number}) กรุณาใช้งานหรือปิดตั๋วเดิมก่อนเปิดห้องใหม่ครับ`
        },
        token: interaction.token
      });
      return;
    }

    const settings = await getGuildSettings(supabase, guildId);
    const channelName = sanitizeTicketChannelName(category, userId);

    const permissionOverwrites: DiscordPermissionOverwrite[] = [
      { deny: VIEW_CHANNEL_BIT, id: guildId, type: 0 }, // @everyone cannot view
      { allow: TICKET_MEMBER_ALLOW_BITS, id: userId, type: 1 } // opener can view & chat
    ];

    if (settings?.staff_role_id) {
      permissionOverwrites.push({
        allow: TICKET_MEMBER_ALLOW_BITS,
        id: settings.staff_role_id,
        type: 0
      });
    }

    const createdChannel = await createGuildTextChannel({
      botToken: env.DISCORD_BOT_TOKEN,
      guildId,
      name: channelName,
      parentId: settings?.ticket_category_id ?? null,
      permissionOverwrites,
      topic: `Ticket by ${userId} | ${categoryLabels[category]} | ${subject}`
    });

    const ticket = await createTicketRecord(supabase, {
      category,
      channelId: createdChannel.id,
      guildId,
      openerId: userId,
      subject
    });

    await sendChannelMessage({
      botToken: env.DISCORD_BOT_TOKEN,
      channelId: createdChannel.id,
      payload: {
        components: [
          {
            components: [
              {
                custom_id: "ticket:claim",
                label: "✋ รับเรื่อง (Claim)",
                style: 1,
                type: 2
              },
              {
                custom_id: "ticket:close",
                label: "🔒 ปิดตั๋ว & เก็บ Transcript",
                style: 4,
                type: 2
              }
            ],
            type: 1
          }
        ],
        content: settings?.staff_role_id
          ? `<@${userId}> <@&${settings.staff_role_id}>`
          : `<@${userId}>`,
        embeds: [
          {
            color: 0x2563eb,
            fields: [
              { inline: true, name: "หมายเลขตั๋ว", value: `#${ticket.ticket_number}` },
              { inline: true, name: "หมวดหมู่", value: categoryLabels[category] },
              { name: "หัวข้อ", value: subject },
              { name: "รายละเอียด", value: details }
            ],
            title: `🎫 Ticket #${ticket.ticket_number}`
          }
        ]
      }
    });

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: `✅ เปิดห้อง Ticket เรียบร้อยแล้วครับ เข้าไปคุยกับทีมงานได้ที่ <#${createdChannel.id}>`
      },
      token: interaction.token
    });
  } catch (error) {
    console.error("Ticket modal handler error", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "เกิดข้อผิดพลาดระหว่างสร้างห้อง Ticket กรุณาแจ้งแอดมินครับ"
      },
      token: interaction.token
    });
  }
}

export async function handleTicketActionAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const channelId = interaction.channel_id;
  const guildId = interaction.guild_id;
  const userId = getInteractionUserId(interaction);

  if (!channelId || !guildId || !userId || !env.DISCORD_BOT_TOKEN) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถดำเนินการกับห้อง Ticket นี้ได้ครับ" },
      token: interaction.token
    });
    return;
  }

  const supabase = createSupabaseClient(env);

  try {
    const ticket = await getTicketByChannelId(supabase, channelId);
    if (!ticket) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "ไม่พบข้อมูลตั๋วนี้ในฐานข้อมูลครับ" },
        token: interaction.token
      });
      return;
    }

    const settings = await getGuildSettings(supabase, guildId);
    const isStaff = isStaffMember(interaction, settings?.staff_role_id);

    if (customId === "ticket:claim") {
      if (!isStaff) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "❌ เฉพาะทีมงาน (Staff / Admin) เท่านั้นที่กดรับเรื่องได้ครับ"
          },
          token: interaction.token
        });
        return;
      }

      await claimTicketRecord(supabase, ticket.id, userId);
      await sendChannelMessage({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId,
        payload: { content: `✋ <@${userId}> รับเรื่อง Ticket #${ticket.ticket_number} แล้วครับ` }
      });
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: `✅ บันทึกการรับเรื่อง Ticket #${ticket.ticket_number} เรียบร้อย` },
        token: interaction.token
      });
      return;
    }

    if (customId === "ticket:close_confirm") {
      if (!isStaff && ticket.opener_id !== userId) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "❌ เฉพาะเจ้าของตั๋วหรือทีมงาน (Staff / Admin) เท่านั้นที่ปิดตั๋วนี้ได้ครับ"
          },
          token: interaction.token
        });
        return;
      }

      const messages = await fetchAllChannelMessages({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId,
        maxMessages: 500
      });

      const transcript = buildTranscriptMarkdown({
        channelName: channelId,
        messages,
        ticket
      });

      await closeTicketRecord(supabase, {
        closedBy: userId,
        ticketId: ticket.id,
        transcriptMarkdown: transcript
      });

      if (settings?.ticket_log_channel_id) {
        await sendChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: settings.ticket_log_channel_id,
          payload: {
            embeds: [
              {
                color: 0x16a34a,
                fields: [
                  { inline: true, name: "Ticket", value: `#${ticket.ticket_number}` },
                  { inline: true, name: "หมวดหมู่", value: ticket.category },
                  { inline: true, name: "ผู้เปิด", value: `<@${ticket.opener_id}>` },
                  { inline: true, name: "ผู้ปิด", value: `<@${userId}>` },
                  { name: "หัวข้อ", value: ticket.subject },
                  {
                    name: "Transcript",
                    value: `บันทึกข้อความจำนวน ${messages.length} ข้อความลงฐานข้อมูล Admin Web (/tickets) เรียบร้อยแล้ว`
                  }
                ],
                title: `📁 ปิด Ticket #${ticket.ticket_number}`
              }
            ]
          }
        });
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "✅ บันทึก Transcript เรียบร้อย กำลังลบห้อง Ticket..." },
        token: interaction.token
      });

      await deleteChannel({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId
      });
    }
  } catch (error) {
    console.error("Ticket action handler error", {
      customId,
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างจัดการ Ticket กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}
