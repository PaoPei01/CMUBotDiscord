"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "../lib/auth";
import { swapYearRoleInDiscord } from "../lib/discordAdmin";
import {
  type AdminEmailDomainRule,
  getGuildSettingsById,
  listApprovedVerifications,
  setLastYearPromotedAcademicYear,
  updateFacultyMapping,
  updateGuildEmailDomainRules,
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

function safeSettingsTab(formData: FormData, fallback: "guild" | "domains" | "years" | "faculties" = "guild"): string {
  const tab = readField(formData, "tab");
  if (tab === "guild" || tab === "domains" || tab === "years" || tab === "faculties") {
    return tab;
  }
  return fallback;
}

export async function saveGuildSettingsAction(formData: FormData) {
  await requireAdminSession();

  const tab = safeSettingsTab(formData, "guild");
  const guildId = readField(formData, "guild_id");
  if (!guildId) {
    redirect(`/settings?tab=${tab}&error=missing-guild`);
  }

  const rawDomains = readField(formData, "allowed_email_domains") || "cmu.ac.th";
  const allowedEmailDomains = rawDomains
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const rawThreshold = Number.parseInt(readField(formData, "pm25_alert_threshold") || "38", 10);
  const pm25AlertThreshold = Number.isFinite(rawThreshold) && rawThreshold > 0 ? rawThreshold : 38;

  const existing = await getGuildSettingsById(guildId);
  const supportsLogChannel = Boolean(existing && "verify_log_channel_id" in existing);
  const supportsSuperBotChannels = Boolean(existing && "calendar_channel_id" in existing);

  await upsertGuildSettings({
    allowed_email_domains: allowedEmailDomains.length > 0 ? allowedEmailDomains : ["cmu.ac.th"],
    ...(supportsSuperBotChannels
      ? {
          calendar_channel_id: optionalField(formData, "calendar_channel_id"),
          weekly_digest_channel_id: optionalField(formData, "weekly_digest_channel_id")
        }
      : {}),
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
    ...(supportsLogChannel
      ? { verify_log_channel_id: optionalField(formData, "verify_log_channel_id") }
      : {}),
    verify_review_channel_id: optionalField(formData, "verify_review_channel_id")
  });

  revalidatePath("/settings");
  redirect(`/settings?tab=${tab}&success=guild-saved`);
}

export async function saveFacultyMappingAction(formData: FormData) {
  await requireAdminSession();

  const tab = safeSettingsTab(formData, "faculties");
  const code = readField(formData, "code");
  if (!code) {
    redirect(`/settings?tab=${tab}&error=missing-faculty`);
  }

  await updateFacultyMapping({
    code,
    discordChannelId: optionalField(formData, "discord_channel_id"),
    discordRoleId: optionalField(formData, "discord_role_id"),
    officialUrl: optionalField(formData, "official_url")
  });

  revalidatePath("/settings");
  redirect(`/settings?tab=${tab}&success=faculty-saved`);
}

export async function saveYearSettingsAction(formData: FormData) {
  await requireAdminSession();

  const tab = safeSettingsTab(formData, "years");
  const guildId = readField(formData, "guild_id");
  if (!guildId) {
    redirect(`/settings?tab=${tab}&error=missing-guild`);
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
  redirect(`/settings?tab=${tab}&success=year-saved`);
}

export async function runYearPromotionNowAction(formData: FormData) {
  await requireAdminSession();

  const tab = safeSettingsTab(formData, "years");
  if (readField(formData, "confirm_promote") !== "on") {
    redirect(`/settings?tab=${tab}&error=confirm-promote-required`);
  }

  const guildId = readField(formData, "guild_id");
  if (!guildId) {
    redirect(`/settings?tab=${tab}&error=missing-guild`);
  }

  const settings = await getGuildSettingsById(guildId);
  if (!settings) {
    redirect(`/settings?tab=${tab}&error=missing-settings`);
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
  redirect(`/settings?tab=${tab}&success=years-promoted&count=${promotedCount}`);
}

function buildDefaultDomainRules(dekCmuRoleId: string | null): AdminEmailDomainRule[] {
  return [
    {
      allow_faculty_selection: true,
      domain: "cmu.ac.th",
      enabled: true,
      label: "Dek CMU",
      role_id: dekCmuRoleId
    },
    {
      allow_faculty_selection: false,
      domain: "chula.ac.th",
      enabled: false,
      label: "Dek CU",
      role_id: null
    }
  ];
}

function normalizeDomainInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/u, "");
}

export async function saveEmailDomainRuleAction(formData: FormData) {
  await requireAdminSession();

  const tab = safeSettingsTab(formData, "domains");
  const guildId = readField(formData, "guild_id");
  const originalDomain = normalizeDomainInput(readField(formData, "original_domain"));
  const domain = normalizeDomainInput(readField(formData, "domain"));
  const label = readField(formData, "label");
  const roleId = optionalField(formData, "role_id");
  const allowFaculty = readField(formData, "allow_faculty_selection") === "on";
  const enabled = readField(formData, "enabled") === "on";

  if (!guildId || !domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/u.test(domain)) {
    redirect(`/settings?tab=${tab}&error=invalid-domain`);
  }

  const settings = await getGuildSettingsById(guildId);
  const existingRules: AdminEmailDomainRule[] =
    Array.isArray(settings?.email_domain_rules) && settings.email_domain_rules.length > 0
      ? [...settings.email_domain_rules]
      : buildDefaultDomainRules(settings?.dek_cmu_role_id ?? null);

  const nextRule: AdminEmailDomainRule = {
    allow_faculty_selection: allowFaculty,
    domain,
    enabled,
    label: label || domain,
    role_id: roleId
  };

  const targetKey = originalDomain || domain;
  const existingIndex = existingRules.findIndex(
    (rule) => normalizeDomainInput(rule.domain) === targetKey
  );

  if (existingIndex >= 0) {
    existingRules[existingIndex] = nextRule;
  } else {
    existingRules.push(nextRule);
  }

  // Deduplicate by domain preserving latest edit
  const deduped: AdminEmailDomainRule[] = [];
  const seen = new Set<string>();
  for (const rule of existingRules) {
    const key = normalizeDomainInput(rule.domain);
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push({ ...rule, domain: key });
  }

  const enabledDomains = deduped.filter((rule) => rule.enabled).map((rule) => rule.domain);

  try {
    await updateGuildEmailDomainRules({
      allowed_email_domains: enabledDomains.length > 0 ? enabledDomains : ["cmu.ac.th"],
      email_domain_rules: deduped,
      guild_id: guildId
    });
  } catch {
    redirect(`/settings?tab=${tab}&error=domain-migration-required`);
  }

  revalidatePath("/settings");
  redirect(`/settings?tab=${tab}&success=domain-saved`);
}

export async function deleteEmailDomainRuleAction(formData: FormData) {
  await requireAdminSession();

  const tab = safeSettingsTab(formData, "domains");
  const guildId = readField(formData, "guild_id");
  const domain = normalizeDomainInput(readField(formData, "domain"));

  if (!guildId || !domain) {
    redirect(`/settings?tab=${tab}&error=invalid-domain`);
  }

  const settings = await getGuildSettingsById(guildId);
  const existingRules: AdminEmailDomainRule[] =
    Array.isArray(settings?.email_domain_rules) && settings.email_domain_rules.length > 0
      ? settings.email_domain_rules
      : buildDefaultDomainRules(settings?.dek_cmu_role_id ?? null);

  const filtered = existingRules.filter((rule) => normalizeDomainInput(rule.domain) !== domain);
  const enabledDomains = filtered.filter((rule) => rule.enabled).map((rule) => rule.domain);

  try {
    await updateGuildEmailDomainRules({
      allowed_email_domains: enabledDomains.length > 0 ? enabledDomains : ["cmu.ac.th"],
      email_domain_rules: filtered,
      guild_id: guildId
    });
  } catch {
    redirect(`/settings?tab=${tab}&error=domain-migration-required`);
  }

  revalidatePath("/settings");
  redirect(`/settings?tab=${tab}&success=domain-deleted`);
}
