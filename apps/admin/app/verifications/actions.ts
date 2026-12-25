"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "../lib/auth";
import { grantVerificationRoles, revokeVerificationRoles } from "../lib/discordAdmin";
import {
  getFacultyByCode,
  getGuildSettingsById,
  getVerificationById,
  listApprovedVerifications,
  revokeVerification,
  updateVerificationDecision
} from "../lib/verificationDb";

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function decideVerificationAction(formData: FormData) {
  requireAdmin();

  const id = readField(formData, "id");
  const decision = readField(formData, "decision");
  const reviewNote = readField(formData, "reviewNote") || null;
  const facultyCode = readField(formData, "facultyCode") || null;
  const yearLevel = readField(formData, "yearLevel") || null;

  if (!id || (decision !== "approved" && decision !== "rejected")) {
    redirect("/verifications?error=invalid");
  }

  await updateVerificationDecision({
    facultyCode: decision === "approved" ? facultyCode : null,
    id,
    reviewNote,
    status: decision,
    yearLevel: decision === "approved" ? yearLevel : null
  });

  let roleSyncParam = "";
  if (decision === "approved") {
    const verification = await getVerificationById(id);
    if (verification) {
      const resolvedFacultyCode = facultyCode ?? verification.faculty_code;
      const resolvedYearLevel = yearLevel ?? verification.year_level;
      const [settings, faculty] = await Promise.all([
        getGuildSettingsById(verification.guild_id),
        resolvedFacultyCode ? getFacultyByCode(resolvedFacultyCode) : Promise.resolve(null)
      ]);
      const yearRoleId = resolvedYearLevel
        ? settings?.year_role_ids?.[resolvedYearLevel] ?? null
        : null;
      const syncResult = await grantVerificationRoles({
        facultyRoleId: faculty?.discord_role_id ?? null,
        guildId: verification.guild_id,
        settings,
        userId: verification.discord_user_id,
        userType: verification.user_type,
        yearRoleId
      });
      roleSyncParam = `&roleSync=${syncResult.status}`;
    }
  }

  revalidatePath("/verifications");
  redirect(`/verifications?success=${decision}${roleSyncParam}`);
}

export async function revokeVerificationAction(formData: FormData) {
  requireAdmin();

  const id = readField(formData, "id");
  if (!id) {
    redirect("/verifications?error=invalid");
  }

  const verification = await getVerificationById(id);
  if (!verification) {
    redirect("/verifications?error=not-found");
  }

  const [settings, faculty] = await Promise.all([
    getGuildSettingsById(verification.guild_id),
    verification.faculty_code ? getFacultyByCode(verification.faculty_code) : Promise.resolve(null)
  ]);

  const yearRoleId = verification.year_level
    ? settings?.year_role_ids?.[verification.year_level] ?? null
    : null;
  const extraRoleIds = (settings?.email_domain_rules ?? [])
    .map((rule) => rule.role_id)
    .filter((roleId): roleId is string => Boolean(roleId));

  const syncResult = await revokeVerificationRoles({
    extraRoleIds,
    facultyRoleId: faculty?.discord_role_id ?? null,
    guildId: verification.guild_id,
    settings,
    userId: verification.discord_user_id,
    yearRoleId
  });

  await revokeVerification(id);
  revalidatePath("/verifications");
  redirect(`/verifications?success=revoked&roleSync=${syncResult.status}`);
}

export async function bulkRevokeApprovedAction(formData: FormData) {
  requireAdmin();

  if (readField(formData, "confirm_bulk_revoke") !== "on") {
    redirect("/verifications?error=confirm-required");
  }

  const approvedRows = await listApprovedVerifications();
  const settingsCache = new Map<string, Awaited<ReturnType<typeof getGuildSettingsById>>>();
  const facultyCache = new Map<string, Awaited<ReturnType<typeof getFacultyByCode>>>();

  let revokedCount = 0;
  let failedSync = 0;

  for (const row of approvedRows) {
    if (!settingsCache.has(row.guild_id)) {
      settingsCache.set(row.guild_id, await getGuildSettingsById(row.guild_id));
    }
    const settings = settingsCache.get(row.guild_id) ?? null;

    let faculty: Awaited<ReturnType<typeof getFacultyByCode>> = null;
    if (row.faculty_code) {
      if (!facultyCache.has(row.faculty_code)) {
        facultyCache.set(row.faculty_code, await getFacultyByCode(row.faculty_code));
      }
      faculty = facultyCache.get(row.faculty_code) ?? null;
    }

    const yearRoleId = row.year_level ? settings?.year_role_ids?.[row.year_level] ?? null : null;
    const extraRoleIds = (settings?.email_domain_rules ?? [])
      .map((rule) => rule.role_id)
      .filter((roleId): roleId is string => Boolean(roleId));
    const syncResult = await revokeVerificationRoles({
      extraRoleIds,
      facultyRoleId: faculty?.discord_role_id ?? null,
      guildId: row.guild_id,
      settings,
      userId: row.discord_user_id,
      yearRoleId
    });
    if (syncResult.status === "failed") {
      failedSync += 1;
    }

    await revokeVerification(row.id, "Bulk reset by admin");
    revokedCount += 1;
  }

  revalidatePath("/verifications");
  const roleSyncStatus = failedSync > 0 ? "failed" : "synced";
  redirect(`/verifications?success=bulk-revoked&count=${revokedCount}&roleSync=${roleSyncStatus}`);
}
