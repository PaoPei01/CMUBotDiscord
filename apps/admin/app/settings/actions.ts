"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "../lib/auth";
import { swapYearRoleInDiscord } from "../lib/discordAdmin";
import {
  getGuildSettingsById,
  listApprovedVerifications,
  setLastYearPromotedAcademicYear,
  updateFacultyMapping,
  updateGuildYearSettings,
  updateVerificationYearLevelAdmin,
  upsertGuildSettings
} from "../lib/verificationDb";
import { getCurrentAcademicYearBE, getNextYearLevel, YEAR_LEVEL_OPTIONS } from "../lib/yearLevels";

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalField(formData: FormData, key: string): string | null {
  const value = readField(formData, key);
  return value.length > 0 ? value : null;
}

export async function saveGuildSettingsAction(formData: FormData) {
  requireAdmin();

  const guildId = readField(formData, "guild_id");
  if (!guildId) {
    redirect("/settings?error=missing-guild");
  }

  const rawDomains = readField(formData, "allowed_email_domains") || "cmu.ac.th";
  const allowedEmailDomains = rawDomains
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const rawThreshold = Number.parseInt(readField(formData, "pm25_alert_threshold") || "38", 10);
  const pm25AlertThreshold = Number.isFinite(rawThreshold) && rawThreshold > 0 ? rawThreshold : 38;

  await upsertGuildSettings({
    allowed_email_domains: allowedEmailDomains.length > 0 ? allowedEmailDomains : ["cmu.ac.th"],
    dek_cmu_role_id: optionalField(formData, "dek_cmu_role_id"),
    guild_id: guildId,
    outsider_auto_approve: readField(formData, "outsider_auto_approve") === "on",
    outsider_role_id: optionalField(formData, "outsider_role_id"),
    pm25_alert_threshold: pm25AlertThreshold,
    pm25_channel_id: optionalField(formData, "pm25_channel_id"),
    staff_role_id: optionalField(formData, "staff_role_id"),
    temp_voice_category_id: optionalField(formData, "temp_voice_category_id"),
    temp_voice_creator_channel_id: optionalField(formData, "temp_voice_creator_channel_id"),
    temp_voice_study_channel_id: optionalField(formData, "temp_voice_study_channel_id"),
    ticket_category_id: optionalField(formData, "ticket_category_id"),
    ticket_log_channel_id: optionalField(formData, "ticket_log_channel_id"),
    unverified_role_id: optionalField(formData, "unverified_role_id"),
    verify_channel_id: optionalField(formData, "verify_channel_id"),
    verify_review_channel_id: optionalField(formData, "verify_review_channel_id")
  });

  revalidatePath("/settings");
  redirect("/settings?success=guild-saved");
}

export async function saveFacultyMappingAction(formData: FormData) {
  requireAdmin();

  const code = readField(formData, "code");
  if (!code) {
    redirect("/settings?error=missing-faculty");
  }

  await updateFacultyMapping({
    code,
    discordChannelId: optionalField(formData, "discord_channel_id"),
    discordRoleId: optionalField(formData, "discord_role_id"),
    officialUrl: optionalField(formData, "official_url")
  });

  revalidatePath("/settings");
  redirect("/settings?success=faculty-saved");
}

export async function saveYearSettingsAction(formData: FormData) {
  requireAdmin();

  const guildId = readField(formData, "guild_id");
  if (!guildId) {
    redirect("/settings?error=missing-guild");
  }

  const yearRoleIds: Record<string, string> = {};
  for (const option of YEAR_LEVEL_OPTIONS) {
    const roleId = readField(formData, `year_role_${option.code}`);
    if (roleId) {
      yearRoleIds[option.code] = roleId;
    }
  }

  const rawMonth = Number.parseInt(readField(formData, "year_auto_promote_month") || "6", 10);
  const promoteMonth = Number.isFinite(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : 6;

  await updateGuildYearSettings({
    guild_id: guildId,
    year_auto_promote_enabled: readField(formData, "year_auto_promote_enabled") === "on",
    year_auto_promote_month: promoteMonth,
    year_role_ids: yearRoleIds
  });

  revalidatePath("/settings");
  redirect("/settings?success=year-saved");
}

export async function runYearPromotionNowAction(formData: FormData) {
  requireAdmin();

  if (readField(formData, "confirm_promote") !== "on") {
    redirect("/settings?error=confirm-promote-required");
  }

  const guildId = readField(formData, "guild_id");
  if (!guildId) {
    redirect("/settings?error=missing-guild");
  }

  const settings = await getGuildSettingsById(guildId);
  if (!settings) {
    redirect("/settings?error=missing-settings");
  }

  const approvedRows = await listApprovedVerifications(guildId);
  const yearRoleIds = settings.year_role_ids ?? {};
  let promotedCount = 0;

  for (const row of approvedRows) {
    if (row.user_type !== "dek_cmu") {
      continue;
    }
    const nextYear = getNextYearLevel(row.year_level, row.faculty_code);
    if (!nextYear) {
      continue;
    }

    const oldRoleId = row.year_level ? yearRoleIds[row.year_level] ?? null : null;
    const newRoleId = yearRoleIds[nextYear] ?? null;

    await swapYearRoleInDiscord({
      guildId,
      newRoleId,
      oldRoleId,
      userId: row.discord_user_id
    });
    await updateVerificationYearLevelAdmin(row.id, nextYear);
    promotedCount += 1;
  }

  const academicYear = getCurrentAcademicYearBE(
    new Date(),
    settings.year_auto_promote_month ?? 6
  );
  await setLastYearPromotedAcademicYear(guildId, academicYear);

  revalidatePath("/settings");
  revalidatePath("/verifications");
  redirect(`/settings?success=years-promoted&count=${promotedCount}`);
}
