"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAdminSession, requireAdmin } from "../lib/auth";
import {
  grantVerificationRoles,
  revokeVerificationRoles,
  sendAdminVerificationLogEmbed
} from "../lib/discordAdmin";
import {
  getFacultyByCode,
  getGuildSettingsById,
  getVerificationById,
  insertVerificationEvent,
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
  const session = await getAdminSession();
  const actorName = session?.name ?? "admin-web";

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
    reviewedBy: actorName,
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

      await insertVerificationEvent({
        actorId: actorName,
        discordUserId: verification.discord_user_id,
        emailDomain: verification.email_domain ?? null,
        eventType: "admin_approved",
        facultyCode: resolvedFacultyCode ?? null,
        guildId: verification.guild_id,
        method: verification.method,
        nickname: verification.nickname,
        note: reviewNote ?? "Approved via Admin Web",
        userType: verification.user_type,
        yearLevel: resolvedYearLevel ?? null
      });
      await sendAdminVerificationLogEmbed({
        channelId: settings?.verify_log_channel_id,
        color: 0x22c55e,
        fields: [
          {
            inline: true,
            name: "สมาชิก",
            value: `<@${verification.discord_user_id}> (\`${verification.discord_user_id}\`)`
          },
          { inline: true, name: "ชื่อเล่น", value: verification.nickname },
          ...(resolvedFacultyCode ? [{ inline: true, name: "คณะ", value: resolvedFacultyCode }] : []),
          ...(resolvedYearLevel ? [{ inline: true, name: "ชั้นปี", value: resolvedYearLevel }] : [])
        ],
        title: "✅ แอดมินอนุมัติการยืนยันตัวตน (Admin Web)"
      });
    }
  } else {
    const verification = await getVerificationById(id);
    if (verification) {
      await insertVerificationEvent({
        actorId: actorName,
        discordUserId: verification.discord_user_id,
        emailDomain: verification.email_domain ?? null,
        eventType: "admin_rejected",
        facultyCode: verification.faculty_code ?? null,
        guildId: verification.guild_id,
        method: verification.method,
        nickname: verification.nickname,
        note: reviewNote ?? "Rejected via Admin Web",
        userType: verification.user_type,
        yearLevel: verification.year_level ?? null
      });
    }
  }

  revalidatePath("/verifications");
  redirect(`/verifications?success=${decision}${roleSyncParam}`);
}

export async function revokeVerificationAction(formData: FormData) {
  requireAdmin();
  const session = await getAdminSession();
  const actorName = session?.name ?? "admin-web";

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

  await revokeVerification(id, "Revoked by admin", actorName);
  await insertVerificationEvent({
    actorId: actorName,
    discordUserId: verification.discord_user_id,
    emailDomain: verification.email_domain ?? null,
    eventType: "admin_revoked",
    facultyCode: verification.faculty_code ?? null,
    guildId: verification.guild_id,
    method: verification.method,
    nickname: verification.nickname,
    note: "Revoked via Admin Web",
    userType: verification.user_type,
    yearLevel: verification.year_level ?? null
  });
  await sendAdminVerificationLogEmbed({
    channelId: settings?.verify_log_channel_id,
    color: 0xef4444,
    fields: [
      {
        inline: true,
        name: "สมาชิก",
        value: `<@${verification.discord_user_id}> (\`${verification.discord_user_id}\`)`
      },
      { inline: true, name: "ชื่อเล่น", value: verification.nickname }
    ],
    title: "🔄 แอดมินเพิกถอนการยืนยันตัวตน (Revoked)"
  });
  revalidatePath("/verifications");
  redirect(`/verifications?success=revoked&roleSync=${syncResult.status}`);
}

export async function bulkRevokeApprovedAction(formData: FormData) {
  requireAdmin();
  const session = await getAdminSession();
  const actorName = session?.name ?? "admin-web";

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

    await revokeVerification(row.id, "Bulk reset by admin", actorName);
    await insertVerificationEvent({
      actorId: actorName,
      discordUserId: row.discord_user_id,
      emailDomain: row.email_domain ?? null,
      eventType: "bulk_revoked",
      facultyCode: row.faculty_code ?? null,
      guildId: row.guild_id,
      method: row.method,
      nickname: row.nickname,
      note: "Bulk reset by admin",
      userType: row.user_type,
      yearLevel: row.year_level ?? null
    });
    revokedCount += 1;
  }

  revalidatePath("/verifications");
  const roleSyncStatus = failedSync > 0 ? "failed" : "synced";
  redirect(`/verifications?success=bulk-revoked&count=${revokedCount}&roleSync=${roleSyncStatus}`);
}
