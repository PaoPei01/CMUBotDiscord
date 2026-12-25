"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "../lib/auth";
import { grantVerificationRoles, revokeVerificationRoles } from "../lib/discordAdmin";
import {
  getFacultyByCode,
  getGuildSettingsById,
  getVerificationById,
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

  if (!id || (decision !== "approved" && decision !== "rejected")) {
    redirect("/verifications?error=invalid");
  }

  await updateVerificationDecision({
    id,
    reviewNote,
    status: decision
  });

  let roleSyncParam = "";
  if (decision === "approved") {
    const verification = await getVerificationById(id);
    if (verification) {
      const [settings, faculty] = await Promise.all([
        getGuildSettingsById(verification.guild_id),
        verification.faculty_code ? getFacultyByCode(verification.faculty_code) : Promise.resolve(null)
      ]);
      const syncResult = await grantVerificationRoles({
        facultyRoleId: faculty?.discord_role_id ?? null,
        guildId: verification.guild_id,
        settings,
        userId: verification.discord_user_id,
        userType: verification.user_type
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

  const syncResult = await revokeVerificationRoles({
    facultyRoleId: faculty?.discord_role_id ?? null,
    guildId: verification.guild_id,
    settings,
    userId: verification.discord_user_id
  });

  await revokeVerification(id);
  revalidatePath("/verifications");
  redirect(`/verifications?success=revoked&roleSync=${syncResult.status}`);
}
