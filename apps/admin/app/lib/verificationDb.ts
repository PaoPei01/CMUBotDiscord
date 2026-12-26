export type AdminEmailDomainRule = {
  allow_faculty_selection: boolean;
  domain: string;
  enabled: boolean;
  label: string;
  role_id: string | null;
};

export type AdminVerificationRow = {
  created_at: string;
  discord_user_id: string;
  email_domain?: string | null;
  faculty_code: string | null;
  guild_id: string;
  id: string;
  method: "cmu_otp" | "outsider_auto" | "manual_admin";
  nickname: string;
  review_note: string | null;
  source_note: string | null;
  status: "pending" | "approved" | "rejected";
  user_type: "dek_cmu" | "outsider";
  verified_at: string | null;
  year_level: string | null;
};

export type AdminFacultyRow = {
  cluster: "health" | "sci_tech" | "hum_soc";
  code: string;
  discord_channel_id: string | null;
  discord_role_id: string | null;
  display_order: number;
  is_active: boolean;
  name_en: string;
  name_th: string;
  official_url: string | null;
  unit_type: "faculty" | "college" | "institute";
};

export type AdminGuildSettingsRow = {
  allowed_email_domains: string[];
  calendar_channel_id?: string | null;
  dek_cmu_role_id: string | null;
  email_domain_rules?: AdminEmailDomainRule[] | null;
  guild_id: string;
  last_weekly_digest_week?: string | null;
  last_year_promoted_academic_year?: number | null;
  outsider_auto_approve: boolean;
  outsider_role_id: string | null;
  pm25_alert_threshold: number;
  pm25_channel_id: string | null;
  staff_role_id: string | null;
  temp_voice_category_id: string | null;
  temp_voice_creator_channel_id: string | null;
  temp_voice_study_channel_id: string | null;
  ticket_category_id: string | null;
  ticket_log_channel_id: string | null;
  unverified_role_id: string | null;
  verify_channel_id: string | null;
  verify_log_channel_id?: string | null;
  verify_review_channel_id: string | null;
  weekly_digest_channel_id?: string | null;
  year_auto_promote_enabled?: boolean;
  year_auto_promote_month?: number;
  year_role_ids?: Record<string, string> | null;
};

export type AdminVerificationEventRow = {
  actor_id: string | null;
  created_at: string;
  discord_user_id: string;
  email_domain: string | null;
  event_type: string;
  faculty_code: string | null;
  guild_id: string;
  id: string;
  method: string | null;
  nickname: string | null;
  note: string | null;
  user_type: string | null;
  year_level: string | null;
};

export type AdminTicketRow = {
  category: string;
  channel_id: string;
  claimed_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  created_at: string;
  guild_id: string;
  id: string;
  opener_id: string;
  status: "open" | "closed";
  subject: string;
  ticket_number: number;
  transcript_markdown: string | null;
};

export type AdminCommunityFeedbackRow = {
  category: "feature" | "bug" | "data" | "praise" | "other";
  created_at: string;
  discord_user_id: string | null;
  guild_id: string;
  id: string;
  is_anonymous: boolean;
  message: string;
  rating: number | null;
  reviewed_by: string | null;
  status: "new" | "reviewed" | "done" | "archived";
  updated_at: string;
};

async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/u, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  }

  const headers = new Headers(init.headers);
  headers.set("apikey", serviceRoleKey);
  headers.set("Authorization", `Bearer ${serviceRoleKey}`);
  headers.set("Content-Type", "application/json");

  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers
  });

  if (!response.ok) {
    throw new Error(`Supabase REST request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return text.trim() ? (JSON.parse(text) as T) : (undefined as T);
}

export async function listVerifications(limit = 100): Promise<AdminVerificationRow[]> {
  return supabaseRest<AdminVerificationRow[]>(
    `verifications?order=created_at.desc&limit=${limit}`
  );
}

export async function getVerificationById(id: string): Promise<AdminVerificationRow | null> {
  const rows = await supabaseRest<AdminVerificationRow[]>(
    `verifications?id=eq.${encodeURIComponent(id)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function getFacultyByCode(code: string): Promise<AdminFacultyRow | null> {
  const rows = await supabaseRest<AdminFacultyRow[]>(
    `faculties?code=eq.${encodeURIComponent(code)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function updateVerificationDecision(input: {
  facultyCode?: string | null;
  id: string;
  reviewNote?: string | null;
  reviewedBy?: string;
  status: "approved" | "rejected";
  yearLevel?: string | null;
}): Promise<void> {
  const payload: Record<string, unknown> = {
    review_note: input.reviewNote ?? null,
    reviewed_by: input.reviewedBy ?? "admin-web",
    status: input.status,
    updated_at: new Date().toISOString(),
    verified_at: input.status === "approved" ? new Date().toISOString() : null
  };
  if (input.facultyCode !== undefined && input.facultyCode !== null && input.facultyCode !== "") {
    payload.faculty_code = input.facultyCode;
  }
  if (input.yearLevel !== undefined && input.yearLevel !== null && input.yearLevel !== "") {
    payload.year_level = input.yearLevel;
  }

  await supabaseRest(`verifications?id=eq.${encodeURIComponent(input.id)}`, {
    body: JSON.stringify(payload),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function revokeVerification(
  id: string,
  note = "Revoked by admin",
  reviewedBy = "admin-web"
): Promise<void> {
  await supabaseRest(`verifications?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({
      email_hash: null,
      review_note: note,
      reviewed_by: reviewedBy,
      status: "rejected",
      updated_at: new Date().toISOString(),
      verified_at: null,
      year_level: null
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function listApprovedVerifications(guildId?: string): Promise<AdminVerificationRow[]> {
  const guildFilter = guildId ? `&guild_id=eq.${encodeURIComponent(guildId)}` : "";
  return supabaseRest<AdminVerificationRow[]>(
    `verifications?status=eq.approved${guildFilter}&order=created_at.desc&limit=1000`
  );
}

export async function updateVerificationYearLevelAdmin(
  id: string,
  yearLevel: string | null
): Promise<void> {
  await supabaseRest(`verifications?id=eq.${encodeURIComponent(id)}`, {
    body: JSON.stringify({
      updated_at: new Date().toISOString(),
      year_level: yearLevel
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function listFaculties(): Promise<AdminFacultyRow[]> {
  return supabaseRest<AdminFacultyRow[]>("faculties?order=display_order.asc");
}

export async function updateFacultyMapping(input: {
  code: string;
  discordChannelId: string | null;
  discordRoleId: string | null;
  officialUrl: string | null;
}): Promise<void> {
  await supabaseRest(`faculties?code=eq.${encodeURIComponent(input.code)}`, {
    body: JSON.stringify({
      discord_channel_id: input.discordChannelId,
      discord_role_id: input.discordRoleId,
      official_url: input.officialUrl,
      updated_at: new Date().toISOString()
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function getGuildSettingsById(guildId: string): Promise<AdminGuildSettingsRow | null> {
  const rows = await supabaseRest<AdminGuildSettingsRow[]>(
    `guild_settings?guild_id=eq.${encodeURIComponent(guildId)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function upsertGuildSettings(input: AdminGuildSettingsRow): Promise<void> {
  await supabaseRest("guild_settings?on_conflict=guild_id", {
    body: JSON.stringify({
      ...input,
      updated_at: new Date().toISOString()
    }),
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    method: "POST"
  });
}

export async function updateGuildYearSettings(input: {
  guild_id: string;
  year_auto_promote_enabled: boolean;
  year_auto_promote_month: number;
  year_role_ids: Record<string, string>;
}): Promise<void> {
  await supabaseRest(`guild_settings?guild_id=eq.${encodeURIComponent(input.guild_id)}`, {
    body: JSON.stringify({
      updated_at: new Date().toISOString(),
      year_auto_promote_enabled: input.year_auto_promote_enabled,
      year_auto_promote_month: input.year_auto_promote_month,
      year_role_ids: input.year_role_ids
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function updateGuildEmailDomainRules(input: {
  allowed_email_domains: string[];
  email_domain_rules: AdminEmailDomainRule[];
  guild_id: string;
}): Promise<void> {
  await supabaseRest(`guild_settings?guild_id=eq.${encodeURIComponent(input.guild_id)}`, {
    body: JSON.stringify({
      allowed_email_domains: input.allowed_email_domains,
      email_domain_rules: input.email_domain_rules,
      updated_at: new Date().toISOString()
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function setLastYearPromotedAcademicYear(
  guildId: string,
  academicYear: number
): Promise<void> {
  await supabaseRest(`guild_settings?guild_id=eq.${encodeURIComponent(guildId)}`, {
    body: JSON.stringify({
      last_year_promoted_academic_year: academicYear,
      updated_at: new Date().toISOString()
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function listVerificationEvents(
  limit = 100
): Promise<{ events: AdminVerificationEventRow[]; migrationRequired: boolean }> {
  try {
    const events = await supabaseRest<AdminVerificationEventRow[]>(
      `verification_events?order=created_at.desc&limit=${limit}`
    );
    return { events, migrationRequired: false };
  } catch {
    return { events: [], migrationRequired: true };
  }
}

export async function insertVerificationEvent(input: {
  actorId?: string | null;
  discordUserId: string;
  emailDomain?: string | null;
  eventType: string;
  facultyCode?: string | null;
  guildId: string;
  method?: string | null;
  nickname?: string | null;
  note?: string | null;
  userType?: string | null;
  yearLevel?: string | null;
}): Promise<void> {
  try {
    await supabaseRest("verification_events", {
      body: JSON.stringify({
        actor_id: input.actorId ?? "admin-web",
        discord_user_id: input.discordUserId,
        email_domain: input.emailDomain ?? null,
        event_type: input.eventType,
        faculty_code: input.facultyCode ?? null,
        guild_id: input.guildId,
        method: input.method ?? null,
        nickname: input.nickname ?? null,
        note: input.note ?? null,
        user_type: input.userType ?? null,
        year_level: input.yearLevel ?? null
      }),
      headers: { Prefer: "return=minimal" },
      method: "POST"
    });
  } catch {
    // Graceful no-op if migration not applied yet.
  }
}

export async function listTickets(limit = 100): Promise<AdminTicketRow[]> {
  return supabaseRest<AdminTicketRow[]>(`tickets?order=created_at.desc&limit=${limit}`);
}

export async function getTicketById(id: string): Promise<AdminTicketRow | null> {
  const rows = await supabaseRest<AdminTicketRow[]>(
    `tickets?id=eq.${encodeURIComponent(id)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function listCommunityFeedback(
  limit = 200
): Promise<{ items: AdminCommunityFeedbackRow[]; migrationRequired: boolean }> {
  try {
    const items = await supabaseRest<AdminCommunityFeedbackRow[]>(
      `community_feedback?order=created_at.desc&limit=${limit}`
    );
    return { items, migrationRequired: false };
  } catch {
    return { items: [], migrationRequired: true };
  }
}

export async function updateCommunityFeedbackStatus(input: {
  id: string;
  reviewedBy: string;
  status: "new" | "reviewed" | "done" | "archived";
}): Promise<void> {
  await supabaseRest(`community_feedback?id=eq.${encodeURIComponent(input.id)}`, {
    body: JSON.stringify({
      reviewed_by: input.reviewedBy,
      status: input.status
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}
