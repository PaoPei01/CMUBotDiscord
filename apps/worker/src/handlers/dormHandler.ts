import type { WorkerEnv } from "../env.js";
import { editOriginalInteractionResponse, modalDiscordResponse } from "../discord/respond.js";
import type { DiscordActionRowComponent, DiscordEmbed, DiscordInteraction } from "../discord/types.js";
import { createForumThread } from "../services/discordRest.js";
import { attachEphemeralHint } from "../services/channelGuard.js";
import { createSupabaseClient } from "../services/supabaseClient.js";
import { getGuildSettings, getVerificationByUser } from "../services/verificationService.js";

const DEFAULT_DORM_FORUM_ID = "1586231126907822261";
const PAOTOWN_URL = "https://paotown.salapaostudio.com?ref=hellocmu_dorm";

type PartnerListingRow = {
  category: string;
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

export const DORM_ZONE_LABELS: Record<string, string> = {
  all: "ทุกโซนรอบ มช.",
  langmor: "หลังมอ (สุเทพ/วัดอุโมงค์)",
  maehia: "แม่เหียะ",
  namor: "หน้ามอ / เจ็ดยอด",
  nimman: "นิมมาน / ศิริมังฯ",
  other: "โซนอื่น ๆ",
  suandok: "สวนดอก / หายยา"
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

function getOption(interaction: DiscordInteraction, name: string) {
  return interaction.data?.options?.find((opt) => opt.name === name)?.value;
}

export function normalizeDormZone(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower.includes("หลัง") || lower === "langmor" || lower.includes("อุโมงค์")) return "langmor";
  if (lower.includes("หน้า") || lower === "namor" || lower.includes("เจ็ดยอด")) return "namor";
  if (lower.includes("สวนดอก") || lower === "suandok") return "suandok";
  if (lower.includes("แม่เหียะ") || lower === "maehia") return "maehia";
  if (lower.includes("นิมมาน") || lower === "nimman") return "nimman";
  return "other";
}

export function normalizeDormSubType(raw: string): {
  label: string;
  subType: "find_dorm" | "find_mate" | "transfer" | "vacant";
  tagName: string;
} {
  const lower = raw.trim().toLowerCase();
  if (lower.includes("เมท") || lower.includes("mate")) {
    return { label: "🤝 หารูมเมท", subType: "find_mate", tagName: "หารูมเมท" };
  }
  if (lower.includes("ปล่อย") || lower.includes("สัญญา") || lower.includes("transfer")) {
    return { label: "🔑 ปล่อยสัญญาหอ", subType: "transfer", tagName: "ปล่อยสัญญาหอ" };
  }
  if (lower.includes("vacant") || lower.includes("ว่าง")) {
    return { label: "🏢 ห้องว่างแนะนำ", subType: "vacant", tagName: "หาหอพัก" };
  }
  return { label: "🏠 หาหอพัก", subType: "find_dorm", tagName: "หาหอพัก" };
}

export function buildDormModalResponse(): Response {
  return modalDiscordResponse({
    components: [
      {
        components: [
          {
            custom_id: "title",
            label: "หัวข้อประกาศ",
            max_length: 90,
            placeholder: "เช่น หารูมเมทหญิง หลังมอ งบ 4,000/เดือน",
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
            label: "ประเภท (หาหอพัก/หารูมเมท/ปล่อยสัญญา)",
            max_length: 30,
            placeholder: "หารูมเมท",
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
            custom_id: "zone",
            label: "โซน (หลังมอ/หน้ามอ/สวนดอก/แม่เหียะ/นิมมาน)",
            max_length: 40,
            placeholder: "หลังมอ",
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
            custom_id: "budget",
            label: "งบประมาณ / ค่าเช่าต่อเดือน (บาท)",
            max_length: 12,
            placeholder: "เช่น 4500",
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
            label: "สไตล์การอยู่ & รายละเอียดติดต่อ",
            max_length: 600,
            placeholder: "เวลานอน, แอร์/พัดลม, สัตว์เลี้ยง, รวมค่าน้ำไฟไหม...",
            required: true,
            style: 2,
            type: 4
          }
        ],
        type: 1
      }
    ],
    customId: "dorm:submit_modal",
    title: "🏠 โพสต์หาหอ / รูมเมท (PaoTown)"
  });
}

export function buildDormSearchPayload(
  listings: PartnerListingRow[],
  zone: string,
  maxBudget: number | null
): { components: DiscordActionRowComponent[]; embeds: DiscordEmbed[] } {
  const fields = listings.slice(0, 6).map((item) => {
    const typeInfo = normalizeDormSubType(item.sub_type);
    const zoneLabel = DORM_ZONE_LABELS[item.category] ?? DORM_ZONE_LABELS.other;
    const budgetText = item.price_thb && item.price_thb > 0 ? `${item.price_thb} ฿/เดือน` : "ไม่ระบุงบ";
    const verifiedBadge = item.is_verified_cmu ? " • ✅ Dek CMU" : "";
    const threadLink = item.forum_thread_id
      ? ` • [ดูโพสต์](https://discord.com/channels/1347892298624794727/${item.forum_thread_id})`
      : "";
    return {
      name: `${typeInfo.label} • ${item.title}`.slice(0, 250),
      value: `📍 ${zoneLabel} • 💸 ${budgetText}${verifiedBadge}${threadLink}\n${item.description.slice(0, 140)}`.slice(0, 1024)
    };
  });

  const embed: DiscordEmbed = {
    color: 0x0ea5e9,
    description:
      fields.length > 0
        ? `พบ **${listings.length}** โพสต์ที่ตรงเงื่อนไข (โซน: **${DORM_ZONE_LABELS[zone] ?? "ทุกโซน"}**` +
          (maxBudget ? ` • งบไม่เกิน **${maxBudget} ฿**)` : ")")
        : "ยังไม่มีโพสต์หาหอ/หารูมเมทที่ตรงกับตัวกรองนี้ครับ — กดปุ่มด้านล่างเพื่อโพสต์ประกาศแรกได้เลย!",
    fields,
    footer: { text: "PaoTown × Hello CMU • ตรวจสอบสถานะ Dek CMU ก่อนโอนมัดจำทุกครั้ง" },
    title: "🏠 ค้นหาหอพัก & รูมเมทรอบ มช. (PaoTown)"
  };

  return {
    components: [
      {
        components: [
          {
            custom_id: "dorm:open_modal",
            label: "📝 โพสต์หาหอ / หารูมเมท",
            style: 1,
            type: 2
          },
          {
            label: "🏠 เปิดดู PaoTown",
            style: 5,
            type: 2,
            url: PAOTOWN_URL
          }
        ],
        type: 1
      }
    ],
    embeds: [embed]
  };
}

export async function handleDormSearchAsync(
  interaction: DiscordInteraction,
  env: WorkerEnv,
  ephemeralHint?: string
): Promise<void> {
  const guildId = interaction.guild_id ?? "";
  const rawZone = getOption(interaction, "zone");
  const zone = typeof rawZone === "string" && rawZone ? rawZone.toLowerCase() : "all";
  const rawMax = getOption(interaction, "max_budget");
  const maxBudget =
    rawMax !== undefined && Number.isFinite(Number(rawMax)) && Number(rawMax) > 0
      ? Number(rawMax)
      : null;

  let listings: PartnerListingRow[] = [];
  if (guildId) {
    try {
      const supabase = createSupabaseClient(env);
      const rows = await supabase.request<PartnerListingRow[]>(
        `partner_listings?guild_id=eq.${encodeURIComponent(guildId)}&listing_type=eq.dorm&status=eq.active&order=created_at.desc&limit=40`
      );
      listings = rows.filter((item) => {
        if (zone !== "all" && item.category !== zone) {
          return false;
        }
        if (maxBudget !== null && item.price_thb !== null && item.price_thb > maxBudget) {
          return false;
        }
        return true;
      });
    } catch {
      listings = [];
    }
  }

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: attachEphemeralHint(buildDormSearchPayload(listings, zone, maxBudget), ephemeralHint),
    token: interaction.token
  });
}

export async function handleDormModalSubmitAsync(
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

  const title = getModalValue(interaction, "title");
  const subTypeRaw = getModalValue(interaction, "sub_type");
  const zoneRaw = getModalValue(interaction, "zone");
  const budgetRaw = getModalValue(interaction, "budget").replace(/,/gu, "");
  const details = getModalValue(interaction, "details");

  const { label: typeLabel, subType, tagName } = normalizeDormSubType(subTypeRaw);
  const zoneCode = normalizeDormZone(zoneRaw);
  const zoneLabel = DORM_ZONE_LABELS[zoneCode] ?? zoneRaw;
  const parsedBudget = budgetRaw ? Number(budgetRaw) : null;
  const budgetThb =
    parsedBudget !== null && Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : null;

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

  const forumId = env.SALAPAO_DORM_FORUM_ID?.trim() || DEFAULT_DORM_FORUM_ID;
  let threadId: string | null = null;

  if (env.DISCORD_BOT_TOKEN) {
    try {
      const embed: DiscordEmbed = {
        color: 0x0ea5e9,
        description: details.slice(0, 1800),
        fields: [
          { inline: true, name: "ประเภท", value: typeLabel },
          { inline: true, name: "📍 โซน", value: zoneLabel },
          { inline: true, name: "💸 งบประมาณ", value: budgetThb ? `**${budgetThb} ฿/เดือน**` : "ไม่ระบุ" },
          {
            name: "ผู้โพสต์",
            value: `<@${userId}>${isVerifiedCmu ? " • ✅ ยืนยันตัวตน Dek CMU" : ""}`
          }
        ],
        footer: { text: "PaoTown × Hello CMU • ตรวจสอบก่อนโอนมัดจำทุกครั้ง" },
        title
      };
      const thread = await createForumThread({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: forumId,
        name: `${typeLabel.split(" ")[0]} ${title}`.slice(0, 95),
        payload: {
          components: [
            {
              components: [{ label: "🏠 ระบบหอพัก PaoTown", style: 5, type: 2, url: PAOTOWN_URL }],
              type: 1
            }
          ],
          embeds: [embed]
        },
        tagName
      });
      threadId = thread.id;
    } catch (error) {
      console.error("Failed to create dorm forum thread", error);
    }
  }

  try {
    await supabase.request("partner_listings", {
      body: JSON.stringify({
        category: zoneCode,
        description: details,
        discord_user_id: userId,
        forum_thread_id: threadId,
        guild_id: guildId,
        is_verified_cmu: isVerifiedCmu,
        listing_type: "dorm",
        price_thb: budgetThb,
        source: "discord",
        status: "active",
        sub_type: subType,
        title
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });
  } catch {
    // Graceful fallback if migration pending
  }

  await editOriginalInteractionResponse({
    applicationId: interaction.application_id,
    payload: {
      content: threadId
        ? `✅ โพสต์ **${title}** เรียบร้อยแล้วครับ! ดูโพสต์ได้ที่ <#${threadId}>`
        : `✅ บันทึกประกาศ **${title}** เรียบร้อยแล้วครับ`
    },
    token: interaction.token
  });
}
