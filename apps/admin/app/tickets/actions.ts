"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "../lib/auth";
import { updateCommunityFeedbackStatus } from "../lib/verificationDb";

const VALID_STATUSES = new Set(["new", "reviewed", "done", "archived"]);

export async function updateCommunityFeedbackStatusAction(formData: FormData) {
  const session = await requireAdminSession();
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!id || !VALID_STATUSES.has(status)) {
    redirect("/tickets?tab=feedback&error=invalid");
  }

  await updateCommunityFeedbackStatus({
    id,
    reviewedBy: session.name,
    status: status as "new" | "reviewed" | "done" | "archived"
  });

  revalidatePath("/tickets");
  redirect("/tickets?tab=feedback&updated=1");
}
