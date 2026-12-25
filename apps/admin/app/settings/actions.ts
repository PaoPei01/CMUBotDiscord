"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "../lib/auth";
import { updateFacultyMapping, upsertGuildSettings } from "../lib/verificationDb";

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
