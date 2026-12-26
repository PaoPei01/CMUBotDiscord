"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "../lib/auth";

const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

export type PartnerListingAdminRow = {
  category: string;
  course_code: string | null;
  created_at: string;
  description: string;
  discord_user_id: string | null;
  forum_thread_id: string | null;
  id: string;
  is_verified_cmu: boolean;
  listing_type: "sheet" | "dorm";
  price_thb: number | null;
  source: string;
  status: string;
  sub_type: string;
  title: string;
  url: string | null;
};

export type CourseReviewAdminRow = {
  course_code: string;
  course_name: string;
  created_at: string;
  discord_user_id: string;
  grade_ease: string;
  id: string;
  rating: number;
  review_text: string;
  status: string;
};

async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/u, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase env vars missing");
  }
  const headers = new Headers(init.headers);
  headers.set("apikey", serviceRoleKey);
  headers.set("Authorization", `Bearer ${serviceRoleKey}`);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, { ...init, headers });
  if (!response.ok) {
    throw new Error(`Supabase REST failed (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return text.trim() ? (JSON.parse(text) as T) : (undefined as T);
}

export async function listPartnerData(): Promise<{
  dorms: PartnerListingAdminRow[];
  migrationRequired: boolean;
  reviews: CourseReviewAdminRow[];
  sheets: PartnerListingAdminRow[];
}> {
  try {
    const [listings, reviews] = await Promise.all([
      supabaseRest<PartnerListingAdminRow[]>(
        `partner_listings?guild_id=eq.${DEFAULT_GUILD_ID}&status=eq.active&order=created_at.desc&limit=100`
      ),
      supabaseRest<CourseReviewAdminRow[]>(
        `course_reviews?guild_id=eq.${DEFAULT_GUILD_ID}&status=eq.active&order=created_at.desc&limit=100`
      )
    ]);
    return {
      dorms: listings.filter((item) => item.listing_type === "dorm"),
      migrationRequired: false,
      reviews,
      sheets: listings.filter((item) => item.listing_type === "sheet")
    };
  } catch {
    return { dorms: [], migrationRequired: true, reviews: [], sheets: [] };
  }
}

function readFormString(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val.trim() : "";
}

export async function removePartnerListingAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id");
  if (!id) {
    redirect("/partners?error=invalid");
  }
  await supabaseRest(`partner_listings?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({ status: "removed" }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
  revalidatePath("/partners");
  redirect("/partners?success=removed");
}

export async function removeCourseReviewAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id");
  if (!id) {
    redirect("/partners?tab=reviews&error=invalid");
  }
  await supabaseRest(`course_reviews?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({ status: "removed" }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
  revalidatePath("/partners");
  redirect("/partners?tab=reviews&success=removed");
}
