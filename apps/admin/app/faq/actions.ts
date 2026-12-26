"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { parseFaqForm } from "../lib/forms";

export async function createFaqAction(formData: FormData): Promise<void> {
  await requireAdminSession();

  const database = getAdminDatabase();
  const input = parseFaqForm(formData);
  const faqId = await database.createFaq(input);

  revalidatePath("/faq");
  redirect(`/faq/${faqId}/edit?success=created`);
}

export async function updateFaqAction(
  id: string,
  formData: FormData
): Promise<void> {
  await requireAdminSession();

  const database = getAdminDatabase();
  const input = parseFaqForm(formData);
  await database.updateFaq(id, input);

  revalidatePath("/faq");
  revalidatePath(`/faq/${id}/edit`);
  redirect(`/faq/${id}/edit?success=updated`);
}

export async function deactivateFaqAction(id: string): Promise<void> {
  await requireAdminSession();

  const database = getAdminDatabase();
  const existing = await database.getFaq(id);
  if (!existing) {
    redirect("/faq");
  }

  await database.updateFaq(id, {
    aliases: existing.aliases.map((alias) => alias.alias),
    answer: existing.answer_short ?? existing.answer ?? "",
    category: existing.category,
    keywords: existing.keywords.map((keyword) => keyword.keyword),
    lastVerifiedAt: existing.source?.last_verified_at?.slice(0, 10) ?? null,
    question: existing.question,
    sourceName: existing.source?.name ?? "Admin archive",
    sourceUrl: existing.source?.url ?? null,
    status: "inactive"
  });

  revalidatePath("/faq");
  revalidatePath(`/faq/${id}/edit`);
  redirect("/faq");
}
