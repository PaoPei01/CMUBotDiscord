import type { SupabaseFetchClient } from "./supabaseClient.js";

export type FacultyCluster = "health" | "sci_tech" | "hum_soc";

export type EmailDomainRule = {
  allow_faculty_selection: boolean;
  domain: string;
  enabled: boolean;
  label: string;
  role_id: string | null;
};

export type GuildVerificationSettings = {
  allowed_email_domains: string[];
  calendar_channel_id?: string | null;
  dek_cmu_role_id: string | null;
  email_domain_rules?: EmailDomainRule[] | null;
  guild_id: string;
  last_weekly_digest_week?: string | null;
  last_year_promoted_academic_year?: number | null;
  outsider_auto_approve: boolean;
  outsider_role_id: string | null;
  pm25_alert_threshold?: number | null;
  pm25_channel_id?: string | null;
  staff_role_id?: string | null;
  ticket_category_id?: string | null;
  ticket_log_channel_id?: string | null;
  unverified_role_id: string | null;
  verify_channel_id: string | null;
  verify_log_channel_id?: string | null;
  verify_review_channel_id: string | null;
  weekly_digest_channel_id?: string | null;
  year_auto_promote_enabled?: boolean | null;
  year_auto_promote_month?: number | null;
  year_role_ids?: Record<string, string> | null;
};

export type FacultyRecord = {
  cluster: FacultyCluster;
  code: string;
  discord_channel_id: string | null;
  discord_role_id: string | null;
  name_en: string;
  name_th: string;
  official_url: string | null;
  unit_type: "faculty" | "college" | "institute";
};

export type VerificationOtpRecord = {
  attempts: number;
  consumed_at: string | null;
  created_at: string;
  discord_user_id: string;
  email_hash: string;
  expires_at: string;
  guild_id: string;
  id: string;
  nickname: string;
  otp_hash: string;
};

export type VerificationRecord = {
  discord_user_id: string;
  email_domain?: string | null;
  email_hash: string | null;
  faculty_code: string | null;
  guild_id: string;
  id: string;
  method: "cmu_otp" | "outsider_auto" | "manual_admin";
  nickname: string;
  status: "pending" | "approved" | "rejected";
  user_type: "dek_cmu" | "outsider";
  verified_at: string | null;
  year_level?: string | null;
};

export const MAX_OTP_ATTEMPTS = 5;
export const OTP_EXPIRY_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;

export function getOtpCooldownRemainingSeconds(
  createdAtIso: string,
  nowMs: number = Date.now()
): number {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) {
    return 0;
  }
  const elapsedMs = nowMs - createdMs;
  const remainingMs = OTP_COOLDOWN_SECONDS * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

export function getEffectiveEmailDomainRules(
  settings: Pick<GuildVerificationSettings, "allowed_email_domains" | "dek_cmu_role_id" | "email_domain_rules"> | null
): EmailDomainRule[] {
  const configured = settings?.email_domain_rules;
  if (Array.isArray(configured) && configured.length > 0) {
    return configured
      .map((rule) => ({
        allow_faculty_selection: Boolean(rule.allow_faculty_selection),
        domain: rule.domain.trim().toLowerCase().replace(/^@+/u, ""),
        enabled: rule.enabled !== false,
        label: rule.label.trim() || rule.domain.trim(),
        role_id: rule.role_id?.trim() ? rule.role_id.trim() : null
      }))
      .filter((rule) => rule.domain.length > 0);
  }

  const domains =
    settings?.allowed_email_domains && settings.allowed_email_domains.length > 0
      ? settings.allowed_email_domains
      : ["cmu.ac.th"];

  return domains
    .map((raw) => raw.trim().toLowerCase().replace(/^@+/u, ""))
    .filter(Boolean)
    .map((domain) => ({
      allow_faculty_selection: domain === "cmu.ac.th" || domain.endsWith(".cmu.ac.th"),
      domain,
      enabled: true,
      label: domain === "cmu.ac.th" ? "Dek CMU" : domain,
      role_id: domain === "cmu.ac.th" ? (settings?.dek_cmu_role_id ?? null) : null
    }));
}

export function matchEmailDomainRule(
  email: string,
  rules: EmailDomainRule[],
  onlyEnabled = true
): EmailDomainRule | null {
  const atIndex = email.lastIndexOf("@");
  if (atIndex < 0) {
    return null;
  }
  const domain = email.slice(atIndex + 1).trim().toLowerCase();
  if (!domain) {
    return null;
  }

  const candidates = rules
    .filter((rule) => (!onlyEnabled || rule.enabled) && rule.domain.length > 0)
    .filter((rule) => domain === rule.domain || domain.endsWith(`.${rule.domain}`))
    .sort((a, b) => b.domain.length - a.domain.length);

  return candidates[0] ?? null;
}

export function normalizeAndValidateEmail(
  rawEmail: string,
  allowedDomains: string[] = ["cmu.ac.th"]
): { email: string; ok: true } | { ok: false; reason: string } {
  const email = rawEmail.trim().toLowerCase();
  const emailPattern = /^[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})$/u;
  const match = emailPattern.exec(email);

  if (!match) {
    return {
      ok: false,
      reason: "รูปแบบอีเมลไม่ถูกต้อง กรุณากรอกอีเมลมหาวิทยาลัย เช่น username@cmu.ac.th"
    };
  }

  const domain = match[1] ?? "";
  const normalizedAllowed = allowedDomains.map((item) => item.trim().toLowerCase()).filter(Boolean);
  const domainsToCheck = normalizedAllowed.length > 0 ? normalizedAllowed : ["cmu.ac.th"];

  const isAllowed = domainsToCheck.some(
    (allowed) => domain === allowed || domain.endsWith(`.${allowed}`)
  );

  if (!isAllowed) {
    return {
      ok: false,
      reason: `กรุณาใช้อีเมลมหาวิทยาลัย (${domainsToCheck.map((d) => `@${d}`).join(", ")}) เท่านั้น`
    };
  }

  return { email, ok: true };
}

export async function sha256Hex(value: string, salt = ""): Promise<string> {
  const encoded = new TextEncoder().encode(`${salt}:${value}`);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function generateOtpCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const numeric = (bytes[0] ?? 0) % 1_000_000;
  return numeric.toString().padStart(6, "0");
}

export async function sendVerificationOtpEmail({
  apiKey,
  from,
  nickname,
  otpCode,
  to
}: {
  apiKey: string;
  from: string;
  nickname: string;
  otpCode: string;
  to: string;
}): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    body: JSON.stringify({
      from,
      html: [
        `<p>สวัสดีคุณ <strong>${escapeHtml(nickname)}</strong>,</p>`,
        `<p>รหัส OTP สำหรับยืนยันตัวตนในเซิร์ฟเวอร์ <strong>Hello CMU (Unofficial)</strong> คือ:</p>`,
        `<h2 style="letter-spacing: 6px; font-family: monospace;">${otpCode}</h2>`,
        `<p>รหัสนี้จะหมดอายุภายใน ${OTP_EXPIRY_MINUTES} นาที หากคุณไม่ได้เป็นผู้ทำรายการ กรุณาเพิกเฉยต่ออีเมลนี้</p>`,
        `<hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />`,
        `<p style="font-size:12px;color:#6b7280;"><strong>หมายเหตุ (Unofficial &amp; PDPA):</strong> Hello CMU (Unofficial) เป็นคอมมูนิตี้ที่จัดทำโดยนักศึกษา ไม่ใช่ระบบทางการของมหาวิทยาลัยเชียงใหม่ หรือ ITSC มช. ระบบนี้ไม่ขอรหัสผ่านและไม่เก็บอีเมลจริงของคุณลงฐานข้อมูล (เก็บเฉพาะค่าแฮชเข้ารหัสเพื่อป้องกันการสวมสิทธิ์)</p>`
      ].join(""),
      subject: `[Hello CMU (Unofficial)] รหัส OTP ยืนยันตัวตนของคุณคือ ${otpCode}`,
      to: [to]
    }),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) {
    throw new Error(`Resend email failed with status ${response.status}`);
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function getGuildSettings(
  supabase: SupabaseFetchClient,
  guildId: string
): Promise<GuildVerificationSettings | null> {
  const rows = await supabase.request<GuildVerificationSettings[]>(
    `guild_settings?guild_id=eq.${encodeURIComponent(guildId)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function listFacultiesByCluster(
  supabase: SupabaseFetchClient,
  cluster: FacultyCluster
): Promise<FacultyRecord[]> {
  return supabase.request<FacultyRecord[]>(
    `faculties?cluster=eq.${encodeURIComponent(cluster)}&is_active=eq.true&order=display_order.asc`
  );
}

export async function getFacultyByCode(
  supabase: SupabaseFetchClient,
  code: string
): Promise<FacultyRecord | null> {
  const rows = await supabase.request<FacultyRecord[]>(
    `faculties?code=eq.${encodeURIComponent(code)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function findApprovedVerificationByEmailHash(
  supabase: SupabaseFetchClient,
  guildId: string,
  emailHash: string
): Promise<VerificationRecord | null> {
  const rows = await supabase.request<VerificationRecord[]>(
    `verifications?guild_id=eq.${encodeURIComponent(guildId)}&email_hash=eq.${encodeURIComponent(emailHash)}&status=eq.approved&limit=1`
  );
  return rows[0] ?? null;
}

export async function getVerificationByUser(
  supabase: SupabaseFetchClient,
  guildId: string,
  discordUserId: string
): Promise<VerificationRecord | null> {
  const rows = await supabase.request<VerificationRecord[]>(
    `verifications?guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=eq.${encodeURIComponent(discordUserId)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function createOtpRecord(
  supabase: SupabaseFetchClient,
  input: {
    discordUserId: string;
    emailHash: string;
    expiresAt: string;
    guildId: string;
    nickname: string;
    otpHash: string;
  }
): Promise<void> {
  await supabase.request("verification_otps", {
    body: JSON.stringify({
      discord_user_id: input.discordUserId,
      email_hash: input.emailHash,
      expires_at: input.expiresAt,
      guild_id: input.guildId,
      nickname: input.nickname,
      otp_hash: input.otpHash
    }),
    headers: {
      Prefer: "return=minimal"
    },
    method: "POST"
  });
}

export async function getLatestActiveOtp(
  supabase: SupabaseFetchClient,
  guildId: string,
  discordUserId: string
): Promise<VerificationOtpRecord | null> {
  const rows = await supabase.request<VerificationOtpRecord[]>(
    `verification_otps?guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=eq.${encodeURIComponent(discordUserId)}&consumed_at=is.null&order=created_at.desc&limit=1`
  );
  return rows[0] ?? null;
}

export async function incrementOtpAttempts(
  supabase: SupabaseFetchClient,
  otpId: string,
  nextAttempts: number
): Promise<void> {
  await supabase.request(`verification_otps?id=eq.${encodeURIComponent(otpId)}`, {
    body: JSON.stringify({ attempts: nextAttempts }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function consumeOtpRecord(
  supabase: SupabaseFetchClient,
  otpId: string
): Promise<boolean> {
  const rows = await supabase.request<Array<{ id: string }>>(
    `verification_otps?id=eq.${encodeURIComponent(otpId)}&consumed_at=is.null&attempts=lt.5`,
    {
      body: JSON.stringify({ consumed_at: new Date().toISOString() }),
      headers: { Prefer: "return=representation" },
      method: "PATCH"
    }
  );
  return Array.isArray(rows) ? rows.length > 0 : false;
}

export async function countRecentUserOtps(
  supabase: SupabaseFetchClient,
  guildId: string,
  discordUserId: string,
  windowHours = 24
): Promise<number> {
  const sinceIso = new Date(Date.now() - windowHours * 60 * 60 * 1000).toISOString();
  const rows = await supabase.request<Array<{ id: string }>>(
    `verification_otps?guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=eq.${encodeURIComponent(discordUserId)}&created_at=gte.${encodeURIComponent(sinceIso)}&select=id&limit=10`
  );
  return rows.length;
}

export async function upsertVerification(
  supabase: SupabaseFetchClient,
  input: {
    discordUserId: string;
    emailDomain?: string | null;
    emailHash?: string | null;
    facultyCode?: string | null;
    guildId: string;
    method: "cmu_otp" | "outsider_auto" | "manual_admin";
    nickname: string;
    sourceNote?: string | null;
    status: "pending" | "approved" | "rejected";
    userType: "dek_cmu" | "outsider";
    verifiedAt?: string | null;
    yearLevel?: string | null;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    discord_user_id: input.discordUserId,
    guild_id: input.guildId,
    method: input.method,
    nickname: input.nickname,
    status: input.status,
    updated_at: new Date().toISOString(),
    user_type: input.userType
  };

  if (input.emailDomain !== undefined) {
    payload.email_domain = input.emailDomain;
  }
  if (input.emailHash !== undefined) {
    payload.email_hash = input.emailHash;
  }
  if (input.facultyCode !== undefined) {
    payload.faculty_code = input.facultyCode;
  }
  if (input.sourceNote !== undefined) {
    payload.source_note = input.sourceNote;
  }
  if (input.verifiedAt !== undefined) {
    payload.verified_at = input.verifiedAt;
  }
  if (input.yearLevel !== undefined) {
    payload.year_level = input.yearLevel;
  }

  await supabase.request("verifications?on_conflict=guild_id,discord_user_id", {
    body: JSON.stringify(payload),
    headers: {
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    method: "POST"
  });
}

export async function updateVerificationFaculty(
  supabase: SupabaseFetchClient,
  guildId: string,
  discordUserId: string,
  facultyCode: string
): Promise<void> {
  await supabase.request(
    `verifications?guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=eq.${encodeURIComponent(discordUserId)}`,
    {
      body: JSON.stringify({
        faculty_code: facultyCode,
        updated_at: new Date().toISOString()
      }),
      headers: { Prefer: "return=minimal" },
      method: "PATCH"
    }
  );
}

export async function updateVerificationYearLevel(
  supabase: SupabaseFetchClient,
  guildId: string,
  discordUserId: string,
  yearLevel: string | null
): Promise<void> {
  await supabase.request(
    `verifications?guild_id=eq.${encodeURIComponent(guildId)}&discord_user_id=eq.${encodeURIComponent(discordUserId)}`,
    {
      body: JSON.stringify({
        updated_at: new Date().toISOString(),
        year_level: yearLevel
      }),
      headers: { Prefer: "return=minimal" },
      method: "PATCH"
    }
  );
}

export type VerificationEventType =
  | "otp_approved"
  | "outsider_approved"
  | "special_requested"
  | "faculty_updated"
  | "year_updated"
  | "admin_approved"
  | "admin_rejected"
  | "admin_revoked"
  | "bulk_revoked";

export async function logVerificationEvent(
  supabase: SupabaseFetchClient,
  input: {
    actorId?: string | null;
    discordUserId: string;
    emailDomain?: string | null;
    eventType: VerificationEventType;
    facultyCode?: string | null;
    guildId: string;
    method?: string | null;
    nickname?: string | null;
    note?: string | null;
    userType?: string | null;
    yearLevel?: string | null;
  }
): Promise<void> {
  try {
    await supabase.request("verification_events", {
      body: JSON.stringify({
        actor_id: input.actorId ?? "system",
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
  } catch (error) {
    console.warn("verification_events insert skipped", {
      error: error instanceof Error ? error.message : String(error),
      eventType: input.eventType
    });
  }
}
