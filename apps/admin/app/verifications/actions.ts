"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "../lib/auth";
import { updateVerificationDecision } from "../lib/verificationDb";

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

  revalidatePath("/verifications");
  redirect(`/verifications?success=${decision}`);
}
