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

export type LfgPostAdminRow = {
  category: string;
  channel_id: string;
  created_at: string;
  expires_at: string;
  host_user_id: string;
  id: string;
  max_slots: number;
  note: string | null;
  participant_ids: string[];
  status: string;
  title: string;
};

export type StudyStatAdminRow = {
  completed_rounds: number;
  discord_user_id: string;
  guild_id: string;
  last_studied_at: string | null;
  total_minutes: number;
};

export type VocabScoreAdminRow = {
  best_streak: number;
  correct_count: number;
  discord_user_id: string;
  display_name: string | null;
  streak: number;
  total_count: number;
};

export async function listPartnerData(): Promise<{
  dorms: PartnerListingAdminRow[];
  lfgPosts: LfgPostAdminRow[];
  migrationRequired: boolean;
  reviews: CourseReviewAdminRow[];
  sheets: PartnerListingAdminRow[];
  studyStats: StudyStatAdminRow[];
  vocabScores: VocabScoreAdminRow[];
}> {
  try {
    const [listings, reviews, lfgPosts, studyStats, vocabScores] = await Promise.all([
      supabaseRest<PartnerListingAdminRow[]>(
        `partner_listings?guild_id=eq.${DEFAULT_GUILD_ID}&status=eq.active&order=created_at.desc&limit=100`
      ),
      supabaseRest<CourseReviewAdminRow[]>(
        `course_reviews?guild_id=eq.${DEFAULT_GUILD_ID}&status=eq.active&order=created_at.desc&limit=100`
      ),
      supabaseRest<LfgPostAdminRow[]>(
        `lfg_posts?guild_id=eq.${DEFAULT_GUILD_ID}&status=in.(open,full)&order=created_at.desc&limit=50`
      ).catch(() => []),
      supabaseRest<StudyStatAdminRow[]>(
        `study_stats?guild_id=eq.${DEFAULT_GUILD_ID}&order=total_minutes.desc,completed_rounds.desc&limit=20`
      ).catch(() => []),
      supabaseRest<VocabScoreAdminRow[]>(
        `vocab_scores?guild_id=eq.${DEFAULT_GUILD_ID}&order=correct_count.desc,best_streak.desc&limit=20`
      ).catch(() => [])
    ]);
    return {
      dorms: listings.filter((item) => item.listing_type === "dorm"),
      lfgPosts,
      migrationRequired: false,
      reviews,
      sheets: listings.filter((item) => item.listing_type === "sheet"),
      studyStats,
      vocabScores
    };
  } catch {
    return {
      dorms: [],
      lfgPosts: [],
      migrationRequired: true,
      reviews: [],
      sheets: [],
      studyStats: [],
      vocabScores: []
    };
  }
}

function readFormString(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val.trim() : "";
}

function safePartnersTab(raw: string): string {
  if (raw === "dorm" || raw === "reviews" || raw === "lfg" || raw === "leaderboard") {
    return raw;
  }
  return "sheet";
}

export async function removePartnerListingAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id");
  const tab = safePartnersTab(readFormString(formData, "tab"));
  if (!id) {
    redirect(`/partners?tab=${tab}&error=invalid`);
  }
  await supabaseRest(`partner_listings?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({ status: "removed" }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
  revalidatePath("/partners");
  redirect(`/partners?tab=${tab}&success=removed`);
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

export async function closeLfgPostAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id");
  if (!id) {
    redirect("/partners?tab=lfg&error=invalid");
  }
  await supabaseRest(`lfg_posts?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({ status: "closed" }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
  revalidatePath("/partners");
  redirect("/partners?tab=lfg&success=removed");
}

export async function resetStudyStatAction(formData: FormData) {
  await requireAdminSession();
  const userId = readFormString(formData, "user_id");
  if (!userId) {
    redirect("/partners?tab=leaderboard&error=invalid");
  }
  await supabaseRest(
    `study_stats?guild_id=eq.${DEFAULT_GUILD_ID}&discord_user_id=eq.${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
  revalidatePath("/partners");
  redirect("/partners?tab=leaderboard&success=removed");
}
