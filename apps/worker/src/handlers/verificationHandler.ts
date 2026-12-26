import type { WorkerEnv } from "../env.js";
import {
  editOriginalInteractionResponse,
  ephemeralDiscordResponse,
  jsonResponse,
  modalDiscordResponse
} from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordInteraction } from "../discord/types.js";
import {
  addGuildMemberRole,
  editChannelMessage,
  removeGuildMemberRole,
  sendChannelMessage
} from "../services/discordRest.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import {
  consumeOtpRecord,
  countRecentUserOtps,
  createOtpRecord,
  type FacultyCluster,
  findApprovedVerificationByEmailHash,
  generateOtpCode,
  getEffectiveEmailDomainRules,
  getFacultyByCode,
  getGuildSettings,
  getLatestActiveOtp,
  getOtpCooldownRemainingSeconds,
  getVerificationByUser,
  incrementOtpAttempts,
  listFacultiesByCluster,
  logVerificationEvent,
  matchEmailDomainRule,
  MAX_OTP_ATTEMPTS,
  normalizeAndValidateEmail,
  OTP_EXPIRY_MINUTES,
  sendVerificationOtpEmail,
  sha256Hex,
  updateVerificationFaculty,
  updateVerificationYearLevel,
  upsertVerification
} from "../services/verificationService.js";
import {
  extractCmuPrefixFromEmail,
  getYearLevelLabel,
  isValidYearLevel,
  parseCmuStudentPrefix,
  YEAR_LEVEL_OPTIONS
} from "../services/yearLevelService.js";

const ADMINISTRATOR_BIT = 0x8n;

async function sendVerificationLogEmbed(input: {
  botToken: string | undefined;
  channelId: string | null | undefined;
  color: number;
  fields: Array<{ inline?: boolean; name: string; value: string }>;
  title: string;
}): Promise<void> {
  if (!input.botToken || !input.channelId) {
    return;
  }
  try {
    await sendChannelMessage({
      botToken: input.botToken,
      channelId: input.channelId,
      payload: {
        embeds: [
          {
            color: input.color,
            fields: input.fields,
            timestamp: new Date().toISOString(),
            title: input.title
          }
        ]
      }
    });
  } catch (error) {
    console.warn("Verification log embed skipped", {
      channelId: input.channelId,
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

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

export function buildVerificationPanelPayload(): {
  components: DiscordActionRowComponent[];
  embeds: Array<{
    color: number;
    description: string;
    fields: Array<{ name: string; value: string }>;
    footer?: { text: string };
    title: string;
  }>;
} {
  return {
    components: [
      {
        components: [
          {
            custom_id: "verify:start_cmu",
            label: "🎓 นักศึกษา มช. (@cmu.ac.th)",
            style: 1,
            type: 2
          },
          {
            custom_id: "verify:start_outsider",
            label: "👋 บุคคลภายนอก / เฟรชชี่ยังไม่มีเมล",
            style: 2,
            type: 2
          },
          {
            custom_id: "verify:start_special",
            label: "🛠️ เคสพิเศษ / อีเมลมีปัญหา",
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
          "ยินดีต้อนรับสู่ **Hello CMU (Unofficial)** 💜\nคอมมูนิตี้ที่จัดทำโดยนักศึกษา (**ไม่ใช่ช่องทางทางการของมหาวิทยาลัยเชียงใหม่**)\n\nเลือกปุ่มด้านล่างเพื่อยืนยันตัวตนและปลดล็อกห้องต่าง ๆ ได้เลยครับ (ใช้เวลาไม่ถึง 1 นาที):",
        fields: [
          {
            name: "1️⃣ นักศึกษา มช. (Dek CMU)",
            value:
              "ใช้อีเมล `@cmu.ac.th` รับรหัส OTP 6 หลักเพื่อรับยศคณะและชั้นปีได้ทันที (เช่น `username@cmu.ac.th` หรือ `69xxxxxxx@cmu.ac.th`)"
          },
          {
            name: "2️⃣ บุคคลภายนอก / น้องใหม่ที่ยังไม่มีเมล มช.",
            value:
              "กดยืนยันเข้าห้องพูดคุยได้ทันที — หากยังไม่สะดวกใช้อีเมล มช. สามารถเลือกวิธีนี้ก่อน แล้วกลับมาอัปเกรดเป็น `Dek CMU` ได้ทุกเมื่อ"
          },
          {
            name: "3️⃣ ศิษย์เก่า / ติดปัญหาอีเมล",
            value: "ส่งข้อมูลให้ทีมงานช่วยตรวจสอบได้เลยครับ"
          },
          {
            name: "🔒 ความเป็นส่วนตัว (PDPA) & ความปลอดภัย",
            value: [
              "• **ไม่ขอและไม่เก็บรหัสผ่าน มช. เด็ดขาด**",
              "• **ไม่เก็บอีเมลจริง** — ระบบใช้ส่ง OTP ครั้งเดียวแล้วแปลงเป็นค่าเข้ารหัส (`SHA-256`) เพื่อกันบัญชีซ้ำ แอดมินไม่สามารถเปิดดูอีเมลของคุณได้",
              "• รหัสนักศึกษา 5 หลักแรกเป็นแบบไม่บังคับ (ระบบไม่เก็บรหัสนักศึกษาลงฐานข้อมูล)",
              "• ขอลบข้อมูลหรือถอนการยืนยันได้ตลอดเวลาผ่านตั๋วติดต่อแอดมิน (อ่านเพิ่มเติมที่ห้องนโยบาย)"
            ].join("\n")
          }
        ],
        footer: {
          text: "Hello CMU (Unofficial) • คอมมูนิตี้โดยนักศึกษา ไม่ใช่ระบบทางการของ มช."
        },
        title: "💜 ยืนยันตัวตนเข้าใช้งาน Hello CMU (Unofficial)"
      }
    ]
  };
}

export function buildClusterSelectRow(): DiscordActionRowComponent {
  return {
    components: [
      {
        custom_id: "verify:select_cluster",
        options: [
          {
            description: "แพทย์, ทันตะ, พยาบาล, เภสัช, เทคนิคฯ, สัตวแพทย์, สาธารณสุข",
            label: "🩺 กลุ่มวิทยาศาสตร์สุขภาพ",
            value: "health"
          },
          {
            description: "วิทยา, วิศวะ, เกษตร, อุตฯเกษตร, สถาปัตย์, CAMT, ICDI, BMEI",
            label: "🔬 กลุ่มวิทยาศาสตร์-เทคโนโลยีและเกษตร",
            value: "sci_tech"
          },
          {
            description: "มนุษย์, สังคม, ศึกษา, วิจิตร, เศรษฐ, บริหาร, สื่อสาร, นิติ, รัฐศาสตร์, MIdS",
            label: "📚 กลุ่มมนุษย์-สังคมศาสตร์และสหวิทยาการ",
            value: "hum_soc"
          }
        ],
        placeholder: "เลือกกลุ่มสายวิชาเพื่อรับยศคณะของคุณ...",
        type: 3
      }
    ],
    type: 1
  };
}

export function buildYearSelectRow(): DiscordActionRowComponent {
  return {
    components: [
      {
        custom_id: "verify:select_year",
        options: YEAR_LEVEL_OPTIONS.map((option) => ({
          description: option.description,
          label: option.label,
          value: option.code
        })),
        placeholder: "เลือกชั้นปีของคุณ (เปลี่ยนเองได้ทุกเมื่อด้วย /year)...",
        type: 3
      }
    ],
    type: 1
  };
}

export function handleVerifyPanelCommand(interaction: DiscordInteraction): Response {
  if (!hasAdministratorPermission(interaction)) {
    return ephemeralDiscordResponse("คำสั่งนี้ใช้ได้เฉพาะผู้ดูแลระบบ (Administrator) เท่านั้นครับ");
  }

  return jsonResponse({
    data: buildVerificationPanelPayload(),
    type: 4
  });
}

export async function postVerifyPanelDirectAsync(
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
      payload: buildVerificationPanelPayload()
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "✅ โพสต์แผงยืนยันตัวตนในนาม **ช้างน้อย CMU** เรียบร้อยแล้วครับ" },
      token: interaction.token
    });
  } catch (error) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: `❌ โพสต์แผงยืนยันตัวตนไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`
      },
      token: interaction.token
    });
  }
}

export async function handleFacultyCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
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

  const supabase = createSupabaseClient(env);

  try {
    const verification = await getVerificationByUser(supabase, guildId, userId);
    if (!verification || verification.status !== "approved" || verification.user_type !== "dek_cmu") {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content:
            "❌ คำสั่งนี้ใช้ได้เฉพาะนักศึกษา มช. (Dek CMU) ที่ยืนยันตัวตนแล้วเท่านั้นครับ กรุณายืนยันตัวตนที่ห้อง #✔-ยืนยันตัวตน ก่อน"
        },
        token: interaction.token
      });
      return;
    }

    const currentLabel = verification.faculty_code
      ? ` (สังกัดปัจจุบัน: **${verification.faculty_code}**)`
      : "";

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        components: [buildClusterSelectRow()],
        content: `🎓 เลือกกลุ่มสายวิชาด้านล่างเพื่อเปลี่ยนคณะ/สังกัดของคุณ${currentLabel} ระบบจะถอดยศคณะเดิมและมอบยศคณะใหม่ให้อัตโนมัติครับ:`
      },
      token: interaction.token
    });
  } catch (error) {
    console.error("Faculty command error", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างโหลดข้อมูลสังกัด กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export async function handleYearCommandAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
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

  const supabase = createSupabaseClient(env);

  try {
    const verification = await getVerificationByUser(supabase, guildId, userId);
    if (!verification || verification.status !== "approved" || verification.user_type !== "dek_cmu") {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content:
            "❌ คำสั่งนี้ใช้ได้เฉพาะนักศึกษา มช. (Dek CMU) ที่ยืนยันตัวตนแล้วเท่านั้นครับ กรุณายืนยันตัวตนที่ห้อง #✔-ยืนยันตัวตน ก่อน"
        },
        token: interaction.token
      });
      return;
    }

    const currentLabel = verification.year_level
      ? ` (ชั้นปีปัจจุบัน: **${getYearLevelLabel(verification.year_level)}**)`
      : "";

    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        components: [buildYearSelectRow()],
        content: `🗓️ เลือกชั้นปีของคุณด้านล่าง${currentLabel} ระบบจะสลับยศชั้นปีให้อัตโนมัติ และจะเลื่อนชั้นปีให้อัตโนมัติเมื่อขึ้นปีการศึกษาใหม่ครับ:`
      },
      token: interaction.token
    });
  } catch (error) {
    console.error("Year command error", {
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "เกิดข้อผิดพลาดระหว่างโหลดข้อมูลชั้นปี กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
  }
}

export function handleVerificationComponentSync(interaction: DiscordInteraction): Response | null {
  const customId = interaction.data?.custom_id ?? "";

  if (customId === "verify:start_cmu") {
    return modalDiscordResponse({
      components: [
        {
          components: [
            {
              custom_id: "email",
              label: "อีเมลมหาวิทยาลัย (@cmu.ac.th)",
              max_length: 120,
              min_length: 10,
              placeholder: "username@cmu.ac.th หรือ 69xxxxxxx@cmu.ac.th",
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
              custom_id: "nickname",
              label: "ชื่อเล่นของคุณ",
              max_length: 50,
              min_length: 1,
              placeholder: "เช่น ปั้น, มิ้นท์",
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
              custom_id: "student_prefix",
              label: "รหัส นศ. 5 หลักแรก (ไม่บังคับ)",
              max_length: 12,
              placeholder: "เช่น 67061 หรือเว้นว่าง (ระบบไม่เก็บรหัส นศ.)",
              required: false,
              style: 1,
              type: 4
            }
          ],
          type: 1
        }
      ],
      customId: "verify:modal_cmu_email",
      title: "ยืนยันตัวตนนักศึกษา มช. (@cmu.ac.th)"
    });
  }

  if (customId === "verify:open_otp_modal" || customId.startsWith("verify:open_otp_modal:")) {
    const suffix = customId.startsWith("verify:open_otp_modal:")
      ? customId.slice("verify:open_otp_modal".length)
      : "";
    return modalDiscordResponse({
      components: [
        {
          components: [
            {
              custom_id: "otp",
              label: "รหัส OTP 6 หลักจากอีเมล @cmu.ac.th",
              max_length: 6,
              min_length: 6,
              placeholder: "กรอกตัวเลข 6 หลัก เช่น 482910",
              required: true,
              style: 1,
              type: 4
            }
          ],
          type: 1
        }
      ],
      customId: `verify:modal_cmu_otp${suffix}`,
      title: "กรอกรหัส OTP ยืนยันตัวตน มช."
    });
  }

  if (customId === "verify:start_outsider") {
    return modalDiscordResponse({
      components: [
        {
          components: [
            {
              custom_id: "nickname",
              label: "ชื่อเล่นของคุณ",
              max_length: 50,
              min_length: 1,
              placeholder: "เช่น ต้นกล้า",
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
              custom_id: "source_note",
              label: "รู้จักเซิร์ฟเวอร์จากไหน (เช่น เฟรชชี่รอเมล)",
              max_length: 200,
              min_length: 2,
              placeholder: "เช่น เพื่อนชวน / เป็นว่าที่เฟรชชี่ มช.",
              required: true,
              style: 2,
              type: 4
            }
          ],
          type: 1
        },
        {
          components: [
            {
              custom_id: "rule_confirm",
              label: "พิมพ์คำว่า ยอมรับ เพื่อยืนยันการทำตามกฎ",
              max_length: 30,
              min_length: 2,
              placeholder: "ยอมรับ",
              required: true,
              style: 1,
              type: 4
            }
          ],
          type: 1
        }
      ],
      customId: "verify:modal_outsider",
      title: "ยืนยันตัวตนบุคคลภายนอก (Outsider)"
    });
  }

  if (customId === "verify:start_special") {
    return modalDiscordResponse({
      components: [
        {
          components: [
            {
              custom_id: "nickname",
              label: "ชื่อเล่นของคุณ",
              max_length: 50,
              min_length: 1,
              placeholder: "เช่น บอส",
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
              custom_id: "profile_hint",
              label: "สถานะ คณะ และปีที่เข้า",
              max_length: 100,
              min_length: 2,
              placeholder: "เช่น ศิษย์เก่า วิศวะ 62 / นักศึกษาใหม่ ยังไม่ได้รับเมล",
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
              custom_id: "reason",
              label: "เหตุผล (ห้ามส่งเลขบัตร/รหัส 9 หลัก)",
              max_length: 400,
              min_length: 5,
              placeholder: "เช่น อีเมล มช. หมดอายุหลังจบการศึกษา / ไม่ได้รับรหัส OTP",
              required: true,
              style: 2,
              type: 4
            }
          ],
          type: 1
        }
      ],
      customId: "verify:modal_special",
      title: "แจ้งเคสพิเศษให้แอดมินช่วยตรวจสอบ"
    });
  }

  return null;
}

export async function handleVerificationSelectAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const customId = interaction.data?.custom_id ?? "";
  const guildId = interaction.guild_id;
  const userId = getInteractionUserId(interaction);
  const selectedValue = interaction.data?.values?.[0] ?? "";

  const supabase = createSupabaseClient(env);

  if (
    guildId &&
    userId &&
    (customId.startsWith("verify:admin_approve:") || customId.startsWith("verify:admin_reject:"))
  ) {
    const isApprove = customId.startsWith("verify:admin_approve:");
    const targetUserId = customId
      .replace("verify:admin_approve:", "")
      .replace("verify:admin_reject:", "")
      .trim();

    if (!/^\d{10,25}$/u.test(targetUserId)) {
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "❌ Discord User ID ไม่ถูกต้องครับ" },
        token: interaction.token
      });
      return;
    }

    try {
      const settings = await getGuildSettings(supabase, guildId);
      const isStaffRole =
        Boolean(settings?.staff_role_id) &&
        (interaction.member?.roles ?? []).includes(settings!.staff_role_id!);
      if (!hasAdministratorPermission(interaction) && !isStaffRole) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "⛔ ปุ่มนี้ใช้ได้เฉพาะผู้ดูแลระบบหรือทีมงานเท่านั้นครับ" },
          token: interaction.token
        });
        return;
      }

      const existing = await getVerificationByUser(supabase, guildId, targetUserId);
      const nickname = existing?.nickname?.trim() || `User ${targetUserId.slice(-4)}`;

      if (isApprove) {
        await upsertVerification(supabase, {
          discordUserId: targetUserId,
          facultyCode: existing?.faculty_code ?? null,
          guildId,
          method: "manual_admin",
          nickname,
          status: "approved",
          userType: "dek_cmu",
          verifiedAt: new Date().toISOString(),
          yearLevel: existing?.year_level ?? null
        });

        let roleSyncNote = "ไม่ได้ตั้งค่า Role ID";
        if (env.DISCORD_BOT_TOKEN && settings?.dek_cmu_role_id) {
          await addGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: settings.dek_cmu_role_id,
            userId: targetUserId
          });
          if (settings.unverified_role_id) {
            await removeGuildMemberRole({
              botToken: env.DISCORD_BOT_TOKEN,
              guildId,
              roleId: settings.unverified_role_id,
              userId: targetUserId
            });
          }
          roleSyncNote = "แจกยศ Dek CMU และถอดยศรอการยืนยันแล้ว";
        }

        await logVerificationEvent(supabase, {
          actorId: userId,
          discordUserId: targetUserId,
          eventType: "admin_approved",
          facultyCode: existing?.faculty_code ?? null,
          guildId,
          method: "manual_admin",
          nickname,
          note: "อนุมัติผ่านปุ่มในห้อง #ตรวจสอบการยืนยันตัวตน",
          userType: "dek_cmu",
          yearLevel: existing?.year_level ?? null
        });

        await sendVerificationLogEmbed({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: settings?.verify_log_channel_id,
          color: 0x22c55e,
          fields: [
            { inline: true, name: "สมาชิก", value: `<@${targetUserId}> (\`${targetUserId}\`)` },
            { inline: true, name: "ชื่อเล่น", value: nickname },
            { inline: true, name: "ผู้อนุมัติ", value: `<@${userId}>` },
            { name: "ผลการดำเนินการ", value: `✅ อนุมัติเคสพิเศษ (Dek CMU) — ${roleSyncNote}` }
          ],
          title: "✅ อนุมัติเคสพิเศษโดยแอดมิน (Discord)"
        });

        if (env.DISCORD_BOT_TOKEN && interaction.channel_id && interaction.message?.id) {
          await editChannelMessage({
            botToken: env.DISCORD_BOT_TOKEN,
            channelId: interaction.channel_id,
            messageId: interaction.message.id,
            payload: {
              components: [
                {
                  components: [
                    {
                      label: "🌐 ดูประวัติใน Admin Web",
                      style: 5,
                      type: 2,
                      url: "https://cmu-bot-discord-admin.vercel.app/verifications"
                    }
                  ],
                  type: 1
                }
              ],
              embeds: [
                {
                  color: 0x22c55e,
                  fields: [
                    { inline: true, name: "ผู้ใช้", value: `<@${targetUserId}> (\`${targetUserId}\`)` },
                    { inline: true, name: "ชื่อเล่น", value: nickname },
                    { name: "สถานะ", value: `✅ **อนุมัติแล้ว** โดย <@${userId}> (${roleSyncNote})` }
                  ],
                  timestamp: new Date().toISOString(),
                  title: "✅ เคสพิเศษได้รับการอนุมัติแล้ว (Dek CMU)"
                }
              ]
            }
          }).catch(() => undefined);
        }

        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: `✅ อนุมัติ <@${targetUserId}> เป็น **Dek CMU** เรียบร้อยแล้ว (${roleSyncNote})`
          },
          token: interaction.token
        });
        return;
      }

      // Reject branch
      await upsertVerification(supabase, {
        discordUserId: targetUserId,
        facultyCode: existing?.faculty_code ?? null,
        guildId,
        method: "manual_admin",
        nickname,
        status: "rejected",
        userType: existing?.user_type ?? "dek_cmu",
        verifiedAt: null,
        yearLevel: existing?.year_level ?? null
      });

      await logVerificationEvent(supabase, {
        actorId: userId,
        discordUserId: targetUserId,
        eventType: "admin_rejected",
        guildId,
        method: "manual_admin",
        nickname,
        note: "ปฏิเสธผ่านปุ่มในห้อง #ตรวจสอบการยืนยันตัวตน",
        userType: existing?.user_type ?? "dek_cmu"
      });

      await sendVerificationLogEmbed({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: settings?.verify_log_channel_id,
        color: 0xef4444,
        fields: [
          { inline: true, name: "สมาชิก", value: `<@${targetUserId}> (\`${targetUserId}\`)` },
          { inline: true, name: "ชื่อเล่น", value: nickname },
          { inline: true, name: "ผู้ดำเนินการ", value: `<@${userId}>` },
          { name: "ผลการดำเนินการ", value: "❌ ปฏิเสธคำขอเคสพิเศษ" }
        ],
        title: "❌ ปฏิเสธเคสพิเศษโดยแอดมิน (Discord)"
      });

      if (env.DISCORD_BOT_TOKEN && interaction.channel_id && interaction.message?.id) {
        await editChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: interaction.channel_id,
          messageId: interaction.message.id,
          payload: {
            components: [
              {
                components: [
                  {
                    label: "🌐 ดูประวัติใน Admin Web",
                    style: 5,
                    type: 2,
                    url: "https://cmu-bot-discord-admin.vercel.app/verifications"
                  }
                ],
                type: 1
              }
            ],
            embeds: [
              {
                color: 0xef4444,
                fields: [
                  { inline: true, name: "ผู้ใช้", value: `<@${targetUserId}> (\`${targetUserId}\`)` },
                  { inline: true, name: "ชื่อเล่น", value: nickname },
                  { name: "สถานะ", value: `❌ **ปฏิเสธแล้ว** โดย <@${userId}>` }
                ],
                timestamp: new Date().toISOString(),
                title: "❌ คำขอเคสพิเศษถูกปฏิเสธ"
              }
            ]
          }
        }).catch(() => undefined);
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content: `❌ ปฏิเสธคำขอของ <@${targetUserId}> เรียบร้อยแล้ว`
        },
        token: interaction.token
      });
    } catch (error) {
      console.error("Verification admin button error", {
        customId,
        error: error instanceof Error ? error.message : String(error)
      });
      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: { content: "เกิดข้อผิดพลาดระหว่างดำเนินการ กรุณาลองผ่านหน้า Admin Web ครับ" },
        token: interaction.token
      });
    }
    return;
  }

  if (!guildId || !userId || !selectedValue) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถอ่านข้อมูลที่เลือกได้ กรุณาลองใหม่อีกครั้งครับ" },
      token: interaction.token
    });
    return;
  }

  try {
    if (customId === "verify:select_cluster") {
      const cluster = selectedValue as FacultyCluster;
      const faculties = await listFacultiesByCluster(supabase, cluster);

      if (faculties.length === 0) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "ยังไม่พบข้อมูลคณะในกลุ่มนี้ในฐานข้อมูล กรุณาแจ้งแอดมินครับ" },
          token: interaction.token
        });
        return;
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          components: [
            {
              components: [
                {
                  custom_id: "verify:select_faculty",
                  options: faculties.slice(0, 25).map((faculty) => ({
                    description: faculty.name_en.slice(0, 100),
                    label: `${faculty.name_th} (${faculty.code})`.slice(0, 100),
                    value: faculty.code
                  })),
                  placeholder: "เลือกคณะ / วิทยาลัย / สถาบันของคุณ...",
                  type: 3
                }
              ],
              type: 1
            }
          ],
          content: "เลือกคณะ / วิทยาลัย / สถาบันของคุณจากรายการด้านล่างได้เลยครับ:"
        },
        token: interaction.token
      });
      return;
    }

    if (customId === "verify:select_faculty") {
      const faculty = await getFacultyByCode(supabase, selectedValue);
      if (!faculty) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "ไม่พบข้อมูลคณะที่เลือก กรุณาลองใหม่อีกครั้งครับ" },
          token: interaction.token
        });
        return;
      }

      const previous = await getVerificationByUser(supabase, guildId, userId);
      if (!previous || previous.status !== "approved" || previous.user_type !== "dek_cmu") {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "❌ กรุณายืนยันตัวตนเป็นนักศึกษา มช. (Dek CMU) ที่ห้อง #✔-ยืนยันตัวตน ก่อนเลือกหรือเปลี่ยนคณะครับ"
          },
          token: interaction.token
        });
        return;
      }
      let swappedNote = "";
      if (
        previous?.faculty_code &&
        previous.faculty_code !== faculty.code &&
        env.DISCORD_BOT_TOKEN
      ) {
        const oldFaculty = await getFacultyByCode(supabase, previous.faculty_code);
        if (oldFaculty?.discord_role_id) {
          await removeGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: oldFaculty.discord_role_id,
            userId
          });
          swappedNote = ` (ถอดยศเดิม ${oldFaculty.code} แล้ว)`;
        }
      }

      await updateVerificationFaculty(supabase, guildId, userId, faculty.code);

      const guildSettings = await getGuildSettings(supabase, guildId);
      await logVerificationEvent(supabase, {
        actorId: userId,
        discordUserId: userId,
        emailDomain: previous?.email_domain ?? null,
        eventType: "faculty_updated",
        facultyCode: faculty.code,
        guildId,
        method: previous?.method ?? "cmu_otp",
        nickname: previous?.nickname ?? null,
        note: previous?.faculty_code ? `${previous.faculty_code} → ${faculty.code}` : faculty.code,
        userType: previous?.user_type ?? "dek_cmu",
        yearLevel: previous?.year_level ?? null
      });
      await sendVerificationLogEmbed({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: guildSettings?.verify_log_channel_id,
        color: 0x7c3aed,
        fields: [
          { inline: true, name: "สมาชิก", value: `<@${userId}> (\`${userId}\`)` },
          { inline: true, name: "ชื่อเล่น", value: previous?.nickname ?? "-" },
          { inline: true, name: "คณะใหม่", value: `${faculty.name_th} (${faculty.code})` },
          ...(previous?.faculty_code
            ? [{ inline: true, name: "คณะเดิม", value: previous.faculty_code }]
            : [])
        ],
        title: "🏛️ บันทึก/เปลี่ยนคณะสำเร็จ"
      });

      let roleNote = "";
      if (faculty.discord_role_id && env.DISCORD_BOT_TOKEN) {
        await addGuildMemberRole({
          botToken: env.DISCORD_BOT_TOKEN,
          guildId,
          roleId: faculty.discord_role_id,
          userId
        });
        roleNote = ` และระบบมอบยศคณะให้เรียบร้อยแล้ว${swappedNote}`;
      }

      const siteLine = faculty.official_url ? `\n🔗 เว็บไซต์ทางการ: ${faculty.official_url}` : "";

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          components: [buildYearSelectRow()],
          content: `✅ บันทึกสังกัด **${faculty.name_th} (${faculty.code})** เรียบร้อย${roleNote}!${siteLine}\n\n🗓️ เลือกชั้นปีของคุณด้านล่างได้เลยครับ (สามารถเปลี่ยนเองได้ภายหลังด้วย \`/year\` และระบบจะเลื่อนชั้นปีให้อัตโนมัติทุกปีการศึกษาใหม่)`
        },
        token: interaction.token
      });
      return;
    }

    if (customId === "verify:select_year") {
      if (!isValidYearLevel(selectedValue)) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: "ไม่พบชั้นปีที่เลือก กรุณาลองใหม่อีกครั้งครับ" },
          token: interaction.token
        });
        return;
      }

      const previous = await getVerificationByUser(supabase, guildId, userId);
      if (!previous || previous.status !== "approved" || previous.user_type !== "dek_cmu") {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "❌ กรุณายืนยันตัวตนเป็นนักศึกษา มช. (Dek CMU) ที่ห้อง #✔-ยืนยันตัวตน ก่อนเลือกชั้นปีครับ"
          },
          token: interaction.token
        });
        return;
      }

      const settings = await getGuildSettings(supabase, guildId);
      const yearRoleIds = settings?.year_role_ids ?? {};
      const oldRoleId = previous.year_level ? yearRoleIds[previous.year_level] : undefined;
      const newRoleId = yearRoleIds[selectedValue];
      let roleNote = "";

      if (env.DISCORD_BOT_TOKEN) {
        if (oldRoleId && oldRoleId !== newRoleId) {
          await removeGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: oldRoleId,
            userId
          });
        }
        if (newRoleId) {
          await addGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: newRoleId,
            userId
          });
          roleNote = oldRoleId && oldRoleId !== newRoleId
            ? " และสลับยศชั้นปีให้เรียบร้อยแล้ว"
            : " และมอบยศชั้นปีให้เรียบร้อยแล้ว";
        }
      }

      await updateVerificationYearLevel(supabase, guildId, userId, selectedValue);

      await logVerificationEvent(supabase, {
        actorId: userId,
        discordUserId: userId,
        emailDomain: previous.email_domain ?? null,
        eventType: "year_updated",
        facultyCode: previous.faculty_code ?? null,
        guildId,
        method: previous.method,
        nickname: previous.nickname,
        note: previous.year_level
          ? `${getYearLevelLabel(previous.year_level)} → ${getYearLevelLabel(selectedValue)}`
          : getYearLevelLabel(selectedValue),
        userType: previous.user_type,
        yearLevel: selectedValue
      });
      await sendVerificationLogEmbed({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: settings?.verify_log_channel_id,
        color: 0x6366f1,
        fields: [
          { inline: true, name: "สมาชิก", value: `<@${userId}> (\`${userId}\`)` },
          { inline: true, name: "ชื่อเล่น", value: previous.nickname },
          { inline: true, name: "ชั้นปีใหม่", value: getYearLevelLabel(selectedValue) },
          ...(previous.year_level
            ? [{ inline: true, name: "ชั้นปีเดิม", value: getYearLevelLabel(previous.year_level) }]
            : [])
        ],
        title: "🗓️ บันทึก/เปลี่ยนชั้นปีสำเร็จ"
      });

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          components: [],
          content: `✅ บันทึกชั้นปี **${getYearLevelLabel(selectedValue)}** เรียบร้อย${roleNote}!\n💡 คุณสามารถเปลี่ยนชั้นปีเองได้ทุกเมื่อด้วยคำสั่ง \`/year\` และระบบจะเลื่อนชั้นปีให้อัตโนมัติเมื่อขึ้นปีการศึกษาใหม่ครับ 💜🐘`
        },
        token: interaction.token
      });
    }
  } catch (error) {
    console.error("Verification select handler error", {
      customId,
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลคณะ กรุณาลองใหม่อีกครั้งหรือแจ้งแอดมินครับ"
      },
      token: interaction.token
    });
  }
}

export async function handleVerificationModalAsync(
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

  const supabase = createSupabaseClient(env);

  try {
    const settings = await getGuildSettings(supabase, guildId);

    if (customId === "verify:modal_cmu_email") {
      const rawEmail = getModalValue(interaction, "email");
      const nickname = getModalValue(interaction, "nickname");
      const rawPrefix = getModalValue(interaction, "student_prefix");

      const promoteMonth = settings?.year_auto_promote_month ?? 6;
      const now = new Date();
      const parsedPrefix = parseCmuStudentPrefix(rawPrefix, now, promoteMonth);
      if (!parsedPrefix.ok) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: `❌ ${parsedPrefix.reason}` },
          token: interaction.token
        });
        return;
      }

      const effectiveRules = getEffectiveEmailDomainRules(settings);
      const enabledDomains = effectiveRules
        .filter((rule) => rule.enabled)
        .map((rule) => rule.domain);

      const validated = normalizeAndValidateEmail(
        rawEmail,
        enabledDomains.length > 0 ? enabledDomains : (settings?.allowed_email_domains ?? ["cmu.ac.th"])
      );

      if (!validated.ok) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: { content: `❌ ${validated.reason}` },
          token: interaction.token
        });
        return;
      }

      const matchedRule = matchEmailDomainRule(validated.email, effectiveRules, true);
      const allowFacultySelection = matchedRule ? matchedRule.allow_faculty_selection : true;
      const matchedDomain = matchedRule?.domain ?? "cmu.ac.th";

      const effectivePrefix = !allowFacultySelection
        ? ({ empty: true, ok: true } as const)
        : parsedPrefix.empty
          ? extractCmuPrefixFromEmail(validated.email, now, promoteMonth)
          : parsedPrefix;

      const salt = env.VERIFICATION_HASH_SALT ?? guildId;
      const emailHash = await sha256Hex(validated.email, salt);
      const existing = await findApprovedVerificationByEmailHash(supabase, guildId, emailHash);

      if (existing && existing.discord_user_id !== userId) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "❌ อีเมลนี้ถูกใช้ยืนยันตัวตนกับบัญชี Discord อื่นไปแล้ว หากคุณเปลี่ยนบัญชีกรุณากดปุ่ม **เคสพิเศษ / ศิษย์เก่าที่ไม่มีเมล มช.** เพื่อให้แอดมินช่วยตรวจสอบครับ"
          },
          token: interaction.token
        });
        return;
      }

      const hintFaculty = effectivePrefix.empty ? "-" : (effectivePrefix.facultyCode ?? "-");
      const hintYear = effectivePrefix.empty ? "-" : effectivePrefix.yearLevel;
      const safeDomainHint = matchedDomain.slice(0, 50);
      const hintSuffix = `:${hintFaculty}:${hintYear}:${safeDomainHint}`;
      const otpButtonCustomId = `verify:open_otp_modal${hintSuffix}`;

      const activeOtp = await getLatestActiveOtp(supabase, guildId, userId);
      if (activeOtp && new Date(activeOtp.expires_at).getTime() > Date.now()) {
        const remainingSeconds = getOtpCooldownRemainingSeconds(activeOtp.created_at);
        if (remainingSeconds > 0) {
          await editOriginalInteractionResponse({
            applicationId: interaction.application_id,
            payload: {
              components: [
                {
                  components: [
                    {
                      custom_id: otpButtonCustomId,
                      label: "🔐 กรอกรหัส OTP 6 หลัก",
                      style: 3,
                      type: 2
                    }
                  ],
                  type: 1
                }
              ],
              content: `⏳ คุณเพิ่งขอรหัส OTP ไป กรุณารออีก **${remainingSeconds} วินาที** ก่อนขอรหัสใหม่ (หรือกดปุ่มด้านล่างเพื่อกรอกรหัสที่ส่งไปในอีเมลแล้วครับ)`
            },
            token: interaction.token
          });
          return;
        }
      }

      if (!env.RESEND_API_KEY || !env.VERIFICATION_FROM_EMAIL) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "⚠️ ระบบส่งอีเมล OTP ยังไม่ได้ตั้งค่า (`RESEND_API_KEY` / `VERIFICATION_FROM_EMAIL`) กรุณาแจ้งเจ้าของเซิร์ฟเวอร์ครับ"
          },
          token: interaction.token
        });
        return;
      }

      const dailyCount = await countRecentUserOtps(supabase, guildId, userId, 24).catch(() => 0);
      if (dailyCount >= 5) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "⏳ คุณขอรหัส OTP ครบโควต้า 5 ครั้งใน 24 ชั่วโมงแล้วครับ กรุณารอสักครู่หรือกดปุ่ม **เคสพิเศษ / อีเมลมีปัญหา** เพื่อให้แอดมินช่วยดูแลนะครับ"
          },
          token: interaction.token
        });
        return;
      }

      const otpCode = generateOtpCode();
      const otpHash = await sha256Hex(otpCode, salt);
      const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();

      await createOtpRecord(supabase, {
        discordUserId: userId,
        emailHash,
        expiresAt,
        guildId,
        nickname,
        otpHash
      });

      await sendVerificationOtpEmail({
        apiKey: env.RESEND_API_KEY,
        from: env.VERIFICATION_FROM_EMAIL,
        nickname,
        otpCode,
        to: validated.email
      });

      const autoHintLine = effectivePrefix.empty
        ? ""
        : `\n✨ *หลังยืนยัน OTP ระบบจะตั้งค่า${effectivePrefix.facultyCode ? `คณะ **${effectivePrefix.facultyCode}** + ` : ""}ชั้นปี **${getYearLevelLabel(effectivePrefix.yearLevel)}** ให้อัตโนมัติ (แก้เองได้ภายหลังด้วย \`/faculty\` และ \`/year\`)*`;

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          components: [
            {
              components: [
                {
                  custom_id: otpButtonCustomId,
                  label: "🔐 กรอกรหัส OTP 6 หลัก",
                  style: 3,
                  type: 2
                }
              ],
              type: 1
            }
          ],
          content: `📧 ส่งรหัส OTP 6 หลักไปที่ **${validated.email}** เรียบร้อยแล้ว! (หมดอายุใน ${OTP_EXPIRY_MINUTES} นาที)${autoHintLine}\nเช็กกล่องจดหมาย (หรือ Junk/Spam) แล้วกดปุ่มสีเขียวด้านล่างเพื่อกรอกรหัสได้เลยครับ`
        },
        token: interaction.token
      });
      return;
    }

    if (customId === "verify:modal_cmu_otp" || customId.startsWith("verify:modal_cmu_otp:")) {
      const otpInput = getModalValue(interaction, "otp").replace(/\s+/gu, "");
      const latestOtp = await getLatestActiveOtp(supabase, guildId, userId);

      const parts = customId.split(":");
      const rawHintFaculty = parts[2] && parts[2] !== "-" ? parts[2] : null;
      const rawHintYear = parts[3] && parts[3] !== "-" ? parts[3] : null;
      const rawHintDomain = parts[4] && parts[4] !== "-" ? parts[4].toLowerCase() : null;

      if (!latestOtp) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "❌ ไม่พบรหัส OTP ที่ใช้งานได้ กรุณากดปุ่ม **นักศึกษา มช.** เพื่อขอรหัสใหม่อีกครั้งครับ"
          },
          token: interaction.token
        });
        return;
      }

      if (new Date(latestOtp.expires_at).getTime() < Date.now()) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "⏰ รหัส OTP หมดอายุแล้ว กรุณากดปุ่ม **นักศึกษา มช.** เพื่อขอรหัสใหม่อีกครั้งครับ"
          },
          token: interaction.token
        });
        return;
      }

      if (latestOtp.attempts >= MAX_OTP_ATTEMPTS) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "🚫 กรอกรหัส OTP ผิดเกินจำนวนครั้งที่กำหนด กรุณาขอรหัส OTP ใหม่ครับ"
          },
          token: interaction.token
        });
        return;
      }

      const salt = env.VERIFICATION_HASH_SALT ?? guildId;
      const submittedHash = await sha256Hex(otpInput, salt);

      if (submittedHash !== latestOtp.otp_hash) {
        const nextAttempts = latestOtp.attempts + 1;
        await incrementOtpAttempts(supabase, latestOtp.id, nextAttempts);
        const otpSuffix = customId.startsWith("verify:modal_cmu_otp:")
          ? customId.slice("verify:modal_cmu_otp".length)
          : "";
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            components:
              nextAttempts < MAX_OTP_ATTEMPTS
                ? [
                    {
                      components: [
                        {
                          custom_id: `verify:open_otp_modal${otpSuffix}`,
                          label: "🔐 ลองกรอก OTP อีกครั้ง",
                          style: 3,
                          type: 2
                        }
                      ],
                      type: 1
                    }
                  ]
                : [],
            content:
              nextAttempts < MAX_OTP_ATTEMPTS
                ? `❌ รหัส OTP ไม่ถูกต้อง (ลองไปแล้ว ${nextAttempts}/${MAX_OTP_ATTEMPTS} ครั้ง) กรุณาตรวจสอบอีเมลและกดปุ่มด้านล่างเพื่อลองใหม่ครับ`
                : `🚫 รหัส OTP ไม่ถูกต้องครบ ${MAX_OTP_ATTEMPTS} ครั้งแล้ว กรุณากดปุ่ม **นักศึกษา มช.** เพื่อขอรหัสใหม่ครับ`
          },
          token: interaction.token
        });
        return;
      }

      const consumed = await consumeOtpRecord(supabase, latestOtp.id);
      if (!consumed) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "รหัส OTP นี้ถูกใช้งานไปแล้วหรือหมดอายุครับ กรุณาขอรหัส OTP ใหม่อีกครั้ง"
          },
          token: interaction.token
        });
        return;
      }

      const effectiveRules = getEffectiveEmailDomainRules(settings);
      const matchedRule = rawHintDomain
        ? effectiveRules.find((rule) => rule.domain === rawHintDomain) ?? null
        : effectiveRules.find((rule) => rule.domain === "cmu.ac.th") ?? null;
      const isFacultyEligible = matchedRule ? matchedRule.allow_faculty_selection : true;
      const roleLabel = matchedRule?.label ?? "Dek CMU";
      const resolvedDomain = matchedRule?.domain ?? rawHintDomain ?? "cmu.ac.th";
      const supportsEmailDomainColumn = Array.isArray(settings?.email_domain_rules);

      const validFaculty =
        isFacultyEligible && rawHintFaculty ? await getFacultyByCode(supabase, rawHintFaculty) : null;
      const validYearLevel =
        isFacultyEligible && rawHintYear && isValidYearLevel(rawHintYear) ? rawHintYear : null;

      await upsertVerification(supabase, {
        discordUserId: userId,
        emailDomain: supportsEmailDomainColumn ? resolvedDomain : undefined,
        emailHash: latestOtp.email_hash,
        facultyCode: validFaculty?.code ?? undefined,
        guildId,
        method: "cmu_otp",
        nickname: latestOtp.nickname,
        status: "approved",
        userType: isFacultyEligible ? "dek_cmu" : "outsider",
        verifiedAt: new Date().toISOString(),
        yearLevel: validYearLevel ?? undefined
      });

      await logVerificationEvent(supabase, {
        actorId: "system",
        discordUserId: userId,
        emailDomain: resolvedDomain,
        eventType: "otp_approved",
        facultyCode: validFaculty?.code ?? null,
        guildId,
        method: "cmu_otp",
        nickname: latestOtp.nickname,
        note: `${roleLabel} (@${resolvedDomain})`,
        userType: isFacultyEligible ? "dek_cmu" : "outsider",
        yearLevel: validYearLevel ?? null
      });
      await sendVerificationLogEmbed({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: settings?.verify_log_channel_id,
        color: 0x22c55e,
        fields: [
          { inline: true, name: "สมาชิก", value: `<@${userId}> (\`${userId}\`)` },
          { inline: true, name: "ชื่อเล่น", value: latestOtp.nickname },
          { inline: true, name: "สถานะ / โดเมน", value: `${roleLabel} (\`@${resolvedDomain}\`)` },
          ...(validFaculty
            ? [{ inline: true, name: "คณะ", value: `${validFaculty.name_th} (${validFaculty.code})` }]
            : []),
          ...(validYearLevel
            ? [{ inline: true, name: "ชั้นปี", value: getYearLevelLabel(validYearLevel) }]
            : [])
        ],
        title: "✅ ยืนยันตัวตนอัตโนมัติสำเร็จ (Email OTP)"
      });

      if (env.DISCORD_BOT_TOKEN && settings) {
        const primaryRoleId =
          matchedRule?.role_id ??
          (isFacultyEligible ? settings.dek_cmu_role_id : settings.outsider_role_id);

        if (primaryRoleId) {
          await addGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: primaryRoleId,
            userId
          });
        }
        if (settings.unverified_role_id) {
          await removeGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: settings.unverified_role_id,
            userId
          });
        }
        if (settings.outsider_role_id && settings.outsider_role_id !== primaryRoleId) {
          await removeGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: settings.outsider_role_id,
            userId
          });
        }
        if (isFacultyEligible && validFaculty?.discord_role_id) {
          await addGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: validFaculty.discord_role_id,
            userId
          });
        }
        const yearRoleId =
          isFacultyEligible && validYearLevel ? settings.year_role_ids?.[validYearLevel] : undefined;
        if (yearRoleId) {
          await addGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: yearRoleId,
            userId
          });
        }
      }

      if (!isFacultyEligible) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            components: [],
            content: `🎉 **ยืนยันตัวตน ${roleLabel} (@${resolvedDomain}) สำเร็จแล้ว!**\nระบบมอบยศให้เรียบร้อย ยินดีต้อนรับสู่ Hello CMU ครับ 💜🐘`
          },
          token: interaction.token
        });
        return;
      }

      if (validFaculty && validYearLevel) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            components: [],
            content: `🎉 **ยืนยันตัวตน ${roleLabel} สำเร็จแล้ว!**\nระบบมอบยศให้ครบอัตโนมัติเรียบร้อย:\n• คณะ: **${validFaculty.name_th} (${validFaculty.code})**\n• ชั้นปี: **${getYearLevelLabel(validYearLevel)}**\n\n💡 หากข้อมูลไม่ตรง (เช่น ย้ายคณะ/ซิ่ว) สามารถเปลี่ยนเองได้ทุกเมื่อด้วย \`/faculty\` และ \`/year\` ครับ 💜🐘`
          },
          token: interaction.token
        });
        return;
      }

      if (validFaculty) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            components: [buildYearSelectRow()],
            content: `🎉 **ยืนยันตัวตน ${roleLabel} สำเร็จแล้ว!**\nระบบบันทึกคณะ **${validFaculty.name_th} (${validFaculty.code})** ให้เรียบร้อย\nขั้นตอนสุดท้าย: เลือกชั้นปีของคุณด้านล่างได้เลยครับ 👇`
          },
          token: interaction.token
        });
        return;
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          components: [buildClusterSelectRow()],
          content: `🎉 **ยืนยันตัวตน ${roleLabel} สำเร็จแล้ว!** ระบบมอบยศให้เรียบร้อย\nขั้นตอนสุดท้าย: เลือกกลุ่มสายวิชาด้านล่างเพื่อรับยศคณะของคุณได้เลยครับ 👇`
        },
        token: interaction.token
      });
      return;
    }

    if (customId === "verify:modal_outsider") {
      const nickname = getModalValue(interaction, "nickname");
      const sourceNote = getModalValue(interaction, "source_note");
      const ruleConfirm = getModalValue(interaction, "rule_confirm");

      if (!ruleConfirm.includes("ยอมรับ") && !ruleConfirm.toLowerCase().includes("accept")) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content: "❌ กรุณาพิมพ์คำว่า **ยอมรับ** ในช่องยืนยันการทำตามกฎก่อนเข้าใช้งานครับ"
          },
          token: interaction.token
        });
        return;
      }

      const existingVerification = await getVerificationByUser(supabase, guildId, userId);
      if (
        existingVerification?.status === "approved" &&
        existingVerification.user_type === "dek_cmu"
      ) {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "✅ คุณยืนยันตัวตนเป็น **Dek CMU** เรียบร้อยแล้ว ไม่จำเป็นต้องยืนยันเป็นบุคคลภายนอกครับ (หากต้องการเปลี่ยนคณะหรือชั้นปี ใช้คำสั่ง `/faculty` หรือ `/year`)"
          },
          token: interaction.token
        });
        return;
      }

      const autoApprove = settings?.outsider_auto_approve ?? true;

      await upsertVerification(supabase, {
        discordUserId: userId,
        guildId,
        method: autoApprove ? "outsider_auto" : "manual_admin",
        nickname,
        sourceNote: `${sourceNote} [ยอมรับกฎ]`,
        status: autoApprove ? "approved" : "pending",
        userType: "outsider",
        verifiedAt: autoApprove ? new Date().toISOString() : null
      });

      await logVerificationEvent(supabase, {
        actorId: "system",
        discordUserId: userId,
        eventType: autoApprove ? "outsider_approved" : "special_requested",
        guildId,
        method: autoApprove ? "outsider_auto" : "manual_admin",
        nickname,
        note: `${sourceNote} [ยอมรับกฎ]`,
        userType: "outsider"
      });
      if (autoApprove) {
        await sendVerificationLogEmbed({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: settings?.verify_log_channel_id,
          color: 0x3b82f6,
          fields: [
            { inline: true, name: "สมาชิก", value: `<@${userId}> (\`${userId}\`)` },
            { inline: true, name: "ชื่อเล่น", value: nickname },
            { inline: true, name: "สถานะ", value: "Outsider (อัตโนมัติ)" },
            { name: "ที่มา / เหตุผล", value: sourceNote.slice(0, 200) }
          ],
          title: "👋 ยืนยันตัวตนบุคคลภายนอกอัตโนมัติ (Outsider)"
        });
      }

      if (autoApprove && env.DISCORD_BOT_TOKEN && settings) {
        if (settings.outsider_role_id) {
          await addGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: settings.outsider_role_id,
            userId
          });
        }
        if (settings.unverified_role_id) {
          await removeGuildMemberRole({
            botToken: env.DISCORD_BOT_TOKEN,
            guildId,
            roleId: settings.unverified_role_id,
            userId
          });
        }
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content: autoApprove
            ? `✅ ยินดีต้อนรับคุณ **${nickname}** เข้าสู่ Hello CMU (สถานะ \`Outsider\`) เรียบร้อยแล้วครับ!\n💡 *หากคุณเป็นเฟรชชี่ มช. เมื่อได้รับอีเมล \`@cmu.ac.th\` แล้ว สามารถกลับมากดปุ่ม 1 เพื่ออัปเกรดเป็น \`Dek CMU\` อัตโนมัติได้ทันทีครับ*`
            : `📋 ส่งคำขอยืนยันตัวตนของคุณ **${nickname}** เรียบร้อยแล้ว กรุณารอทีมงานตรวจสอบครับ`
        },
        token: interaction.token
      });
      return;
    }

    if (customId === "verify:modal_special") {
      const nickname = getModalValue(interaction, "nickname");
      const profileHint = getModalValue(interaction, "profile_hint");
      const reason = getModalValue(interaction, "reason");
      const combinedNote = `${profileHint} | ${reason}`;

      const existingSpecial = await getVerificationByUser(supabase, guildId, userId);
      if (existingSpecial?.status === "pending") {
        await editOriginalInteractionResponse({
          applicationId: interaction.application_id,
          payload: {
            content:
              "⏳ คุณมีคำขอเคสพิเศษที่รอแอดมินตรวจสอบอยู่แล้ว กรุณารอทีมงานติดต่อกลับหรือเปิดตั๋วสอบถามเพิ่มเติมที่ห้อง `#🎫-เปิดตั๋วติดต่อแอดมิน` ครับ"
          },
          token: interaction.token
        });
        return;
      }

      await upsertVerification(supabase, {
        discordUserId: userId,
        guildId,
        method: "manual_admin",
        nickname,
        sourceNote: combinedNote,
        status: "pending",
        userType: "dek_cmu",
        verifiedAt: null
      });

      await logVerificationEvent(supabase, {
        actorId: userId,
        discordUserId: userId,
        eventType: "special_requested",
        guildId,
        method: "manual_admin",
        nickname,
        note: combinedNote,
        userType: "dek_cmu"
      });

      if (env.DISCORD_BOT_TOKEN && settings?.verify_review_channel_id) {
        await sendChannelMessage({
          botToken: env.DISCORD_BOT_TOKEN,
          channelId: settings.verify_review_channel_id,
          payload: {
            components: [
              {
                components: [
                  {
                    custom_id: `verify:admin_approve:${userId}`,
                    label: "✅ อนุมัติ (Dek CMU)",
                    style: 3,
                    type: 2
                  },
                  {
                    custom_id: `verify:admin_reject:${userId}`,
                    label: "❌ ปฏิเสธ",
                    style: 4,
                    type: 2
                  },
                  {
                    label: "🌐 เปิดหน้าอนุมัติ (Admin Web)",
                    style: 5,
                    type: 2,
                    url: "https://cmu-bot-discord-admin.vercel.app/verifications?status=pending"
                  }
                ],
                type: 1
              }
            ],
            embeds: [
              {
                color: 0xf59e0b,
                fields: [
                  { inline: true, name: "ผู้ใช้", value: `<@${userId}> (\`${userId}\`)` },
                  { inline: true, name: "ชื่อเล่น", value: nickname },
                  { name: "สถานะ / คณะ / ปีที่เข้า", value: profileHint },
                  { name: "รายละเอียด / เหตุผล", value: reason }
                ],
                title: "🛠️ คำขอยืนยันตัวตนเคสพิเศษ / ศิษย์เก่า (รอแอดมินตรวจ)"
              }
            ]
          }
        });
      }

      await editOriginalInteractionResponse({
        applicationId: interaction.application_id,
        payload: {
          content:
            "📩 ส่งคำขอเคสพิเศษให้ทีมงานเรียบร้อยแล้วครับ แอดมินจะตรวจสอบผ่านห้อง `#ตรวจสอบการยืนยันตัวตน` และหน้าเว็บ Admin ให้เร็วที่สุดครับ"
        },
        token: interaction.token
      });
    }
  } catch (error) {
    console.error("Verification modal handler error", {
      customId,
      error: error instanceof Error ? error.message : String(error)
    });
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: {
        content: "เกิดข้อผิดพลาดในระบบยืนยันตัวตน กรุณาลองใหม่อีกครั้งหรือแจ้งแอดมินครับ"
      },
      token: interaction.token
    });
  }
}
