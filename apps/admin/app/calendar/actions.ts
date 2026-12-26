"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "../lib/auth";
import { normalizeExternalUrl } from "../lib/forms";

const DEFAULT_GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1347892298624794727";

export type AcademicEventRow = {
  category: string;
  description: string | null;
  end_date: string | null;
  event_date: string;
  guild_id: string;
  id: string;
  is_active: boolean;
  last_notified_offset: number | null;
  notify_days_before: number[];
  source_url: string | null;
  title: string;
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

export async function listAcademicEvents(): Promise<{
  events: AcademicEventRow[];
  migrationRequired: boolean;
}> {
  try {
    const events = await supabaseRest<AcademicEventRow[]>(
      `academic_events?guild_id=eq.${DEFAULT_GUILD_ID}&order=event_date.asc&limit=100`
    );
    return { events, migrationRequired: false };
  } catch {
    return { events: [], migrationRequired: true };
  }
}

function readFormString(formData: FormData, key: string, fallback = ""): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : fallback;
}

export async function createAcademicEventAction(formData: FormData) {
  await requireAdminSession();

  const title = readFormString(formData, "title").trim();
  const category = readFormString(formData, "category", "academic").trim();
  const eventDate = readFormString(formData, "event_date").trim();
  const endDate = readFormString(formData, "end_date").trim() || null;
  const description = readFormString(formData, "description").trim() || null;
  const sourceUrl = normalizeExternalUrl(readFormString(formData, "source_url").trim());

  if (!title || !eventDate) {
    redirect("/calendar?error=invalid");
  }

  try {
    await supabaseRest("academic_events", {
      body: JSON.stringify({
        category,
        description,
        end_date: endDate,
        event_date: eventDate,
        guild_id: DEFAULT_GUILD_ID,
        is_active: true,
        notify_days_before: [3, 1, 0],
        source_url: sourceUrl,
        title
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });
  } catch {
    redirect("/calendar?error=migration-required");
  }

  revalidatePath("/calendar");
  redirect("/calendar?success=created");
}

export async function deleteAcademicEventAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id").trim();
  if (!id) {
    redirect("/calendar?error=invalid");
  }
  await supabaseRest(`academic_events?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  revalidatePath("/calendar");
  redirect("/calendar?success=deleted");
}

export async function toggleAcademicEventAction(formData: FormData) {
  await requireAdminSession();
  const id = readFormString(formData, "id").trim();
  const nextActive = readFormString(formData, "next_active", "true") === "true";
  if (!id) {
    redirect("/calendar?error=invalid");
  }
  await supabaseRest(`academic_events?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({ is_active: nextActive, updated_at: new Date().toISOString() }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
  revalidatePath("/calendar");
  redirect("/calendar?success=updated");
}
