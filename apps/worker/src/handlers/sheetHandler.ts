import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse, modalDiscordResponse } from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordEmbed, DiscordInteraction } from "../discord/types.js";
import { createForumThread } from "../services/discordRest.js";
import { attachEphemeralHint } from "../services/channelGuard.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import { getGuildSettings, getVerificationByUser } from "../services/verificationService.js";

const DEFAULT_SHEET_FORUM_ID = "1586231112047530115";
const PAOLEARN_BASE = "https://paolearn.salapaostudio.com";

type PartnerListingRow = {
  category: string;
  course_code: string | null;
  created_at: string;
  description: string;
  discord_user_id: string | null;
  forum_thread_id: string | null;
  id: string;
  is_verified_cmu: boolean;
  price_thb: number | null;
  source: string;
  sub_type: string;
  title: string;
  url: string | null;
};

export const PAOLEARN_SUBJECT_LABELS: Record<string, string> = {
  "business-finance": "บริหาร / การเงิน",
  computer: "คอมพิวเตอร์ / ไอที",
  engineering: "วิศวกรรมศาสตร์",
  "general-exam-prep": "เตรียมสอบทั่วไป / GE",
  "health-science": "วิทยาศาสตร์สุขภาพ",
  "humanities-arts": "มนุษยศาสตร์ / ศิลปะ",
  languages: "ภาษาต่างประเทศ",
  "law-social": "นิติศาสตร์ / สังคมศาสตร์",
  mathematics: "คณิตศาสตร์",
  other: "อื่น ๆ",
  science: "วิทยาศาสตร์"
};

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

function getStringOption(interaction: DiscordInteraction, name: string): string {
  const val = interaction.data?.options?.find((opt) => opt.name === name)?.value;
  return typeof val === "string" ? val.trim() : "";
}

export function normalizeSheetSubType(raw: string): {
  label: string;
  subType: "sell" | "request" | "free";
  tagName: string;
} {
  const lower = raw.trim().toLowerCase();
  if (lower.includes("แจก") || lower.includes("ฟรี") || lower.includes("free")) {
    return { label: "🎁 แจกฟรี", subType: "free", tagName: "แจกฟรี" };
  }
  if (lower.includes("ตามหา") || lower.includes("หา") || lower.includes("request") || lower.includes("ซื้อ")) {
    return { label: "🔎 ตามหาชีท", subType: "request", tagName: "ตามหาชีท" };
  }
  return { label: "💸 ขายชีท", subType: "sell", tagName: "ขายชีท" };
}

export function extractCourseCode(text: string): string | null {
  const match = text.match(/\b(\d{6})\b/u);
  return match ? match[1]! : null;
}

export function buildSheetModalResponse(): Response {
  return modalDiscordResponse({
    components: [
      {
        components: [
          {
            custom_id: "course_title",
            label: "รหัสวิชา & ชื่อชีทสรุป",
            max_length: 90,
            placeholder: "เช่น 001101 สรุป Eng I มิดเทอม",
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
            custom_id: "sub_type",
            label: "ประเภท (ขายชีท / ตามหาชีท / แจกฟรี)",
            max_length: 30,
            placeholder: "ขายชีท",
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
            custom_id: "price",
            label: "ราคา (บาท — ใส่ 0 ถ้าแจกฟรี/ตามหา)",
            max_length: 12,
            placeholder: "เช่น 59",
            required: false,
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
            label: "รายละเอียด + ช่องทางติดต่อ",
            max_length: 600,
            placeholder: "จำนวนหน้า, ภาคเรียน, สรุปเนื้อหา, วิธีติดต่อ...",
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
            custom_id: "url",
            label: "ลิงก์ชีทบน PaoLearn (ถ้ามี)",
            max_length: 250,
            placeholder: "https://paolearn.salapaostudio.com/sheets/...",
            required: false,
            style: 1,
            type: 4
          }
        ],
        type: 1
      }
    ],
    customId: "sheet:submit_modal",
    title: "📚 ลงประกาศชีทสรุป (PaoLearn × Hello CMU)"
  });
}

function inferSheetCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(001\d{3}|eng|toeic|epro|ภาษา|อังกฤษ|ญี่ปุ่น|จีน|เกาหลี)/u.test(lower)) {
    return "languages";
  }
  if (/(206\d{3}|calc|แคล|stat|สถิติ|math|คณิต)/u.test(lower)) {
    return "mathematics";
  }
  if (/(204\d{3}|95\d{4}|com|cs|cpe|เขียนโปรแกรม|โค้ด|python|java|sql|data)/u.test(lower)) {
    return "computer";
  }
  if (/(25\d{4}|eng|วิศว|circuit|กลศาสตร์|thermo)/u.test(lower)) {
    return "engineering";
  }
  if (/(202\d{3}|203\d{3}|207\d{3}|ฟิสิกส์|เคมี|ชีวะ|bio|chem|phys)/u.test(lower)) {
    return "science";
  }
  if (/(70\d{4}|75\d{4}|acc|บัญชี|econ|เศรษฐ|fin|การเงิน|mkt|การตลาด|บริหาร)/u.test(lower)) {
    return "business-finance";
  }
  if (/(177\d{3}|127\d{3}|law|นิติ|รัฐ|pol|สังคม)/u.test(lower)) {
    return "law-social";
  }
  if (/(med|dent|pharm|nurse|ams|แพทย์|ทันตะ|เภสัช|พยาบาล|เทคนิคการแพทย์)/u.test(lower)) {
    return "health-science";
  }
  return "general-exam-prep";
}

export function buildSheetSearchPayload(
  listings: PartnerListingRow[],
  query: string,
  subject: string
): { components: DiscordActionRowComponent[]; embeds: DiscordEmbed[] } {
  const catalogUrl = subject && PAOLEARN_SUBJECT_LABELS[subject]
    ? `${PAOLEARN_BASE}/subjects/${encodeURIComponent(subject)}?ref=hellocmu_sheet`
    : `${PAOLEARN_BASE}/sheets?ref=hellocmu_sheet`;

  const fields = listings.slice(0, 6).map((item) => {
    const typeInfo = normalizeSheetSubType(item.sub_type);
    const priceText =
      item.price_thb !== null && item.price_thb > 0 ? `${item.price_thb} ฿` : "ฟรี / ตามหา";
    const verifiedBadge = item.is_verified_cmu ? " • ✅ Dek CMU" : "";
    const threadLink = item.forum_thread_id
      ? ` • [ดูโพสต์](https://discord.com/channels/1347892298624794727/${item.forum_thread_id})`
      : "";
    const webLink = item.url ? ` • [PaoLearn](${item.url})` : "";
    return {
      name: `${typeInfo.label} • ${item.title}`.slice(0, 250),
      value: `💰 ${priceText}${verifiedBadge}${threadLink}${webLink}\n${item.description.slice(0, 140)}`.slice(0, 1024)
    };
  });

  const embed: DiscordEmbed = {
    color: 0x7c3aed,
    description:
      fields.length > 0
        ? `พบ **${listings.length}** รายการในตลาดชีทสรุป Hello CMU` +
          (query ? ` (ค้นหา: \`${query}\`)` : "")
        : `ยังไม่มีโพสต์ชีทที่ตรงกับเงื่อนไข${query ? ` \`${query}\`` : ""} ในเซิร์ฟเวอร์ตอนนี้ — กดปุ่มด้านล่างเพื่อตามหา/ลงขายชีท หรือดูคลังชีทบน **PaoLearn** ได้เลยครับ!`,
    fields,
    footer: { text: "PaoLearn × Hello CMU • ลงขายชีทอย่างปลอดภัยผ่าน PromptPay QR" },
    title: "📚 ตลาดชีทสรุปเด็ก มช. (PaoLearn)"
  };

  return {
    components: [
      {
        components: [
          {
            custom_id: "sheet:open_modal",
            label: "📝 ลงประกาศขาย / ตามหาชีท",
            style: 1,
            type: 2
          },
          {
            label: subject && PAOLEARN_SUBJECT_LABELS[subject]
              ? `📚 ดูหมวด${PAOLEARN_SUBJECT_LABELS[subject]} บน PaoLearn`
              : "📚 ดูคลังชีททั้งหมดบน PaoLearn",
            style: 5,
            type: 2,
            url: catalogUrl
          }
        ],
        type: 1
      }
    ],
    embeds: [embed]
  };
}

export async function handleSheetSearchAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  ephemeralHint?: string
): Promise<void> {
  const guildId = interaction.guild_id ?? "";
  const query = getStringOption(interaction, "query").toLowerCase();
  const subject = getStringOption(interaction, "subject").toLowerCase();

  let listings: PartnerListingRow[] = [];
  if (guildId) {
    try {
      const supabase = createSupabaseClient(env);
      const rows = await supabase.request<PartnerListingRow[]>(
        `partner_listings?guild_id=eq.${encodeURIComponent(guildId)}&listing_type=eq.sheet&status=eq.active&order=created_at.desc&limit=40`
      );
      listings = rows.filter((item) => {
        if (subject && item.category !== subject) {
          return false;
        }
        if (!query) {
          return true;
        }
        return (
          item.title.toLowerCase().includes(query) ||
          (item.course_code ?? "").toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query)
        );
      });
    } catch {
      listings = [];
    }
  }

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: attachEphemeralHint(buildSheetSearchPayload(listings, query, subject), ephemeralHint),
    token: interaction.token
  });
}

export async function handleSheetModalSubmitAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv
): Promise<void> {
  const guildId = interaction.guild_id;
  const userId = interaction.member?.user?.id ?? interaction.user?.id ?? null;
  if (!guildId || !userId) {
    await editOriginalInteractionResponse({
      applicationId: interaction.application_id,
      payload: { content: "ไม่สามารถระบุตัวตนผู้โพสต์ได้ กรุณาลองใหม่ครับ" },
      token: interaction.token
    });
    return;
  }

  const courseTitle = getModalValue(interaction, "course_title");
  const subTypeRaw = getModalValue(interaction, "sub_type");
  const priceRaw = getModalValue(interaction, "price").replace(/,/gu, "");
  const details = getModalValue(interaction, "details");
  const rawUrl = getModalValue(interaction, "url");
  const safeUrl = /^https?:\/\//iu.test(rawUrl) ? rawUrl : null;

  const { label: typeLabel, subType, tagName } = normalizeSheetSubType(subTypeRaw);
  const parsedPrice = priceRaw ? Number(priceRaw) : 0;
  const priceThb = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
  const courseCode = extractCourseCode(courseTitle);

  let isVerifiedCmu = false;
  const supabase = createSupabaseClient(env);
  try {
    const [settings, ver] = await Promise.all([
      getGuildSettings(supabase, guildId),
      getVerificationByUser(supabase, guildId, userId)
    ]);
    isVerifiedCmu =
      (ver?.status === "approved" && ver.user_type === "dek_cmu") ||
      (Boolean(settings?.dek_cmu_role_id) &&
        (interaction.member?.roles ?? []).includes(settings!.dek_cmu_role_id!));
  } catch {
    isVerifiedCmu = false;
  }

  const forumId = env.SALAPAO_SHEET_FORUM_ID?.trim() || DEFAULT_SHEET_FORUM_ID;
  let threadId: string | null = null;

  if (env.DISCORD_BOT_TOKEN) {
    try {
      const embed: DiscordEmbed = {
        color: subType === "free" ? 0x10b981 : subType === "request" ? 0x0ea5e9 : 0x7c3aed,
        description: details.slice(0, 1800),
        fields: [
          { inline: true, name: "ประเภท", value: typeLabel },
          { inline: true, name: "ราคา", value: priceThb > 0 ? `**${priceThb} ฿**` : "ฟรี / ตามหา" },
          {
            inline: true,
            name: "ผู้โพสต์",
            value: `<@${userId}>${isVerifiedCmu ? "\n✅ ยืนยันตัวตน Dek CMU" : ""}`
          }
        ],
        footer: { text: "PaoLearn × Hello CMU • ระวังมิจฉาชีพ แนะนำชำระผ่าน PaoLearn" },
        title: courseTitle
      };
      const components: DiscordActionRowComponent[] = safeUrl
        ? [
            {
              components: [
                {
                  label: "📚 ดู / ซื้อชีทบน PaoLearn",
                  style: 5,
                  type: 2,
                  url: safeUrl
                }
              ],
              type: 1
            }
          ]
        : [
            {
              components: [
                {
                  label: "📚 เปิดขาย / ดูชีทเพิ่มที่ PaoLearn",
                  style: 5,
                  type: 2,
                  url: `${PAOLEARN_BASE}/sheets?ref=hellocmu_forum`
                }
              ],
              type: 1
            }
          ];
      const thread = await createForumThread({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: forumId,
        name: `${typeLabel.split(" ")[0]} ${courseTitle}`.slice(0, 95),
        payload: { components, embeds: [embed] },
        tagName
      });
      threadId = thread.id;
    } catch (error) {
      console.error("Failed to create sheet forum thread", error);
    }
  }

  try {
    await supabase.request("partner_listings", {
      body: JSON.stringify({
        category: inferSheetCategory(`${courseCode ?? ""} ${courseTitle} ${details}`),
        course_code: courseCode,
        description: details,
        discord_user_id: userId,
        forum_thread_id: threadId,
        guild_id: guildId,
        is_verified_cmu: isVerifiedCmu,
        listing_type: "sheet",
        price_thb: priceThb,
        source: "discord",
        status: "active",
        sub_type: subType,
        title: courseTitle,
        url: safeUrl
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });
  } catch {
    // Graceful fallback if migration is pending
  }

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: {
      content: threadId
        ? `✅ ลงประกาศชีท **${courseTitle}** เรียบร้อยแล้วครับ! ดูโพสต์ได้ที่ <#${threadId}>`
        : `✅ บันทึกประกาศ **${courseTitle}** เรียบร้อยแล้วครับ (ไม่พบการสร้างกระทู้ในห้องฟอรั่มชั่วคราว)`
    },
    token: interaction.token
  });
}
