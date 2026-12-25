import Link from "next/link";

import { requireAdmin } from "../lib/auth";
import { fetchDiscordUserProfiles } from "../lib/discordAdmin";
import { getServerPrefs } from "../lib/prefs";
import {
  listFaculties,
  listVerificationEvents,
  listVerifications
} from "../lib/verificationDb";
import { getYearLevelLabel, YEAR_LEVEL_OPTIONS } from "../lib/yearLevels";
import {
  bulkRevokeApprovedAction,
  decideVerificationAction,
  revokeVerificationAction
} from "./actions";

function formatDate(value: string | null, locale: string): string {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString(locale);
}

function getEventBadge(
  eventType: string,
  lang: "th" | "en"
): { className: string; label: string } {
  const th: Record<string, string> = {
    admin_approved: "แอดมินอนุมัติ",
    admin_rejected: "แอดมินปฏิเสธ",
    admin_revoked: "แอดมินเพิกถอน",
    bulk_revoked: "รีเซ็ตทั้งหมด",
    faculty_updated: "เลือก/เปลี่ยนคณะ",
    otp_approved: "ผ่าน OTP อัตโนมัติ",
    outsider_approved: "Outsider อัตโนมัติ",
    special_requested: "ส่งคำขอเคสพิเศษ",
    year_updated: "เลือก/เปลี่ยนชั้นปี"
  };
  const en: Record<string, string> = {
    admin_approved: "Admin Approved",
    admin_rejected: "Admin Rejected",
    admin_revoked: "Admin Revoked",
    bulk_revoked: "Bulk Reset",
    faculty_updated: "Faculty Updated",
    otp_approved: "OTP Auto-Approved",
    outsider_approved: "Outsider Auto",
    special_requested: "Special Requested",
    year_updated: "Year Updated"
  };

  let className = "status-pending";
  if (eventType === "otp_approved" || eventType === "outsider_approved" || eventType === "admin_approved") {
    className = "status-active";
  } else if (eventType === "admin_rejected" || eventType === "admin_revoked" || eventType === "bulk_revoked") {
    className = "status-rejected";
  } else if (eventType === "special_requested") {
    className = "status-open";
  }

  const map = lang === "th" ? th : en;
  return { className, label: map[eventType] ?? eventType };
}

export default async function VerificationsPage({
  searchParams
}: {
  searchParams?: {
    count?: string;
    error?: string;
    q?: string;
    roleSync?: string;
    status?: string;
    success?: string;
  };
}) {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const [allRows, faculties, eventResult] = await Promise.all([
    listVerifications(200),
    listFaculties(),
    listVerificationEvents(100)
  ]);
  const facultyByCode = new Map(faculties.map((faculty) => [faculty.code, faculty]));
  const guildId = allRows[0]?.guild_id ?? process.env.DISCORD_GUILD_ID ?? "1347892298624794727";
  const allUserIds = [
    ...allRows.map((row) => row.discord_user_id),
    ...eventResult.events.map((event) => event.discord_user_id)
  ];
  const profileMap = await fetchDiscordUserProfiles(allUserIds, guildId);

  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const statusFilter = (searchParams?.status ?? "").trim().toLowerCase();

  const rows = allRows.filter((row) => {
    if (statusFilter && row.status !== statusFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    const faculty = row.faculty_code ? facultyByCode.get(row.faculty_code) : undefined;
    const profile = profileMap.get(row.discord_user_id);

    return (
      row.nickname.toLowerCase().includes(query) ||
      row.discord_user_id.toLowerCase().includes(query) ||
      (row.faculty_code ?? "").toLowerCase().includes(query) ||
      (faculty?.name_th ?? "").toLowerCase().includes(query) ||
      (faculty?.name_en ?? "").toLowerCase().includes(query) ||
      (profile?.username ?? "").toLowerCase().includes(query) ||
      (profile?.displayName ?? "").toLowerCase().includes(query)
    );
  });

  const approvedCmu = allRows.filter(
    (r) => r.status === "approved" && r.user_type === "dek_cmu"
  ).length;
  const approvedOutsider = allRows.filter(
    (r) => r.status === "approved" && r.user_type === "outsider"
  ).length;
  const pendingCount = allRows.filter((r) => r.status === "pending").length;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.verifications.title}</h1>
          <p className="muted">{t.verifications.subtitle}</p>
        </div>
      </div>

      {searchParams?.success ? (
        <div
          className={`message ${
            searchParams.roleSync === "failed" ? "message-error" : "message-success"
          }`}
        >
          {searchParams.success === "bulk-revoked" ? (
            <>
              {t.verifications.bulkSuccessPrefix} <strong>{searchParams.count ?? "0"}</strong>{" "}
              {t.verifications.bulkSuccessSuffix}
            </>
          ) : (
            <>
              {t.verifications.statusUpdatedPrefix} <strong>{searchParams.success}</strong>.
              {searchParams.roleSync === "synced"
                ? searchParams.success === "revoked"
                  ? ` ${t.verifications.roleSyncRevoked}`
                  : ` ${t.verifications.roleSyncGranted}`
                : null}
            </>
          )}
          {searchParams.roleSync === "skipped" ? ` ${t.verifications.roleSyncSkipped}` : null}
          {searchParams.roleSync === "failed" ? ` ${t.verifications.roleSyncFailed}` : null}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">
          {t.verifications.errorInvalid} ({searchParams.error}).
        </div>
      ) : null}

      <form className="panel filters">
        <label className="field">
          {t.common.search}
          <input
            defaultValue={searchParams?.q ?? ""}
            name="q"
            placeholder={t.verifications.searchPlaceholder}
          />
        </label>
        <label className="field">
          {t.common.status}
          <select defaultValue={searchParams?.status ?? ""} name="status">
            <option value="">{t.common.allStatuses}</option>
            <option value="approved">approved</option>
            <option value="pending">pending</option>
            <option value="rejected">rejected</option>
          </select>
        </label>
        <div className="actions">
          <button className="button" type="submit">
            {t.common.filter}
          </button>
          <Link className="button button-secondary" href="/verifications">
            {t.common.reset}
          </Link>
        </div>
      </form>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>
            {t.verifications.summaryTitle} ({rows.length} / {allRows.length})
          </h2>
          <div className="header-list">
            <span className="header-chip">
              {t.verifications.summaryDekCmu}: {approvedCmu}
            </span>
            <span className="header-chip">
              {t.verifications.summaryOutsider}: {approvedOutsider}
            </span>
            <span className="header-chip">
              {t.verifications.summaryPending}: {pendingCount}
            </span>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="muted">{t.verifications.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.verifications.colUserId}</th>
                  <th>{t.verifications.colNickname}</th>
                  <th>{t.verifications.colType}</th>
                  <th>{t.verifications.colFaculty}</th>
                  <th>{t.verifications.colYear}</th>
                  <th>{t.verifications.colMethod}</th>
                  <th>{t.verifications.colStatus}</th>
                  <th>{t.verifications.colNotes}</th>
                  <th>{t.verifications.colVerifiedAt}</th>
                  <th>{t.verifications.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const profile = profileMap.get(row.discord_user_id);
                  const faculty = row.faculty_code
                    ? facultyByCode.get(row.faculty_code)
                    : undefined;

                  return (
                    <tr key={row.id}>
                      <td>
                        {profile ? (
                          <div className="discord-user-cell">
                            <span className="discord-display-name">
                              {profile.displayName ?? `@${profile.username}`}
                            </span>
                            {profile.displayName && profile.displayName !== profile.username ? (
                              <span className="discord-handle">@{profile.username}</span>
                            ) : null}
                            <code className="user-id-code">{row.discord_user_id}</code>
                          </div>
                        ) : (
                          <code>{row.discord_user_id}</code>
                        )}
                      </td>
                      <td>{row.nickname}</td>
                      <td>{row.user_type}</td>
                      <td>
                        {faculty ? (
                          <div className="faculty-cell">
                            <div>{lang === "th" ? faculty.name_th : faculty.name_en}</div>
                            <div className="faculty-cell-code">{faculty.code}</div>
                          </div>
                        ) : row.faculty_code ? (
                          row.faculty_code
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>{getYearLevelLabel(row.year_level)}</td>
                      <td>{row.method}</td>
                      <td>
                        <span className={`status status-${row.status}`}>{row.status}</span>
                      </td>
                      <td>{row.source_note ?? row.review_note ?? "-"}</td>
                      <td>{formatDate(row.verified_at, locale)}</td>
                      <td>
                        {row.status === "pending" ? (
                          <div className="review-actions">
                            <form action={decideVerificationAction} className="approve-inline-form">
                              <input name="id" type="hidden" value={row.id} />
                              <input name="decision" type="hidden" value="approved" />
                              <select
                                aria-label={t.verifications.colFaculty}
                                defaultValue={row.faculty_code ?? ""}
                                name="facultyCode"
                              >
                                <option value="">{t.verifications.noFaculty}</option>
                                {faculties.map((item) => (
                                  <option key={item.code} value={item.code}>
                                    {lang === "th" ? item.name_th : item.name_en} ({item.code})
                                  </option>
                                ))}
                              </select>
                              <select
                                aria-label={t.verifications.colYear}
                                defaultValue={row.year_level ?? ""}
                                name="yearLevel"
                              >
                                <option value="">{t.verifications.noYear}</option>
                                {YEAR_LEVEL_OPTIONS.map((option) => (
                                  <option key={option.code} value={option.code}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                              <button className="button" type="submit">
                                {t.verifications.approve}
                              </button>
                            </form>
                            <form action={decideVerificationAction}>
                              <input name="id" type="hidden" value={row.id} />
                              <input name="decision" type="hidden" value="rejected" />
                              <button className="button button-secondary" type="submit">
                                {t.verifications.reject}
                              </button>
                            </form>
                          </div>
                        ) : row.status === "approved" ? (
                          <form action={revokeVerificationAction}>
                            <input name="id" type="hidden" value={row.id} />
                            <button className="button button-secondary" type="submit">
                              {t.verifications.revoke}
                            </button>
                          </form>
                        ) : (
                          <span className="muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>
            {t.verifications.timelineTitle} ({eventResult.events.length})
          </h2>
        </div>

        {eventResult.migrationRequired ? (
          <div className="message message-error">{t.verifications.timelineMigrationNotice}</div>
        ) : eventResult.events.length === 0 ? (
          <p className="muted">{t.verifications.timelineEmpty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.verifications.timelineColTime}</th>
                  <th>{t.verifications.timelineColEvent}</th>
                  <th>{t.verifications.colUserId}</th>
                  <th>{t.verifications.colNickname}</th>
                  <th>{t.verifications.timelineColDomain}</th>
                  <th>{t.verifications.colFaculty}</th>
                  <th>{t.verifications.colYear}</th>
                  <th>{t.verifications.colNotes}</th>
                  <th>{t.verifications.timelineColActor}</th>
                </tr>
              </thead>
              <tbody>
                {eventResult.events.map((event) => {
                  const badge = getEventBadge(event.event_type, lang);
                  const profile = profileMap.get(event.discord_user_id);
                  const faculty = event.faculty_code
                    ? facultyByCode.get(event.faculty_code)
                    : undefined;

                  return (
                    <tr key={event.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDate(event.created_at, locale)}</td>
                      <td>
                        <span className={`status ${badge.className}`}>{badge.label}</span>
                      </td>
                      <td>
                        {profile ? (
                          <div className="discord-user-cell">
                            <span className="discord-display-name">
                              {profile.displayName ?? `@${profile.username}`}
                            </span>
                            {profile.displayName && profile.displayName !== profile.username ? (
                              <span className="discord-handle">@{profile.username}</span>
                            ) : null}
                            <code className="user-id-code">{event.discord_user_id}</code>
                          </div>
                        ) : (
                          <code>{event.discord_user_id}</code>
                        )}
                      </td>
                      <td>{event.nickname ?? "-"}</td>
                      <td>
                        {event.email_domain ? (
                          <code>@{event.email_domain}</code>
                        ) : (
                          event.user_type ?? "-"
                        )}
                      </td>
                      <td>
                        {faculty ? (
                          <div className="faculty-cell">
                            <div>{lang === "th" ? faculty.name_th : faculty.name_en}</div>
                            <div className="faculty-cell-code">{faculty.code}</div>
                          </div>
                        ) : event.faculty_code ? (
                          event.faculty_code
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>{getYearLevelLabel(event.year_level)}</td>
                      <td>{event.note ?? "-"}</td>
                      <td>
                        <code>{event.actor_id ?? "system"}</code>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>{t.verifications.bulkTitle}</h2>
        </div>
        <p className="muted">
          {t.verifications.bulkDesc} ({approvedCmu + approvedOutsider})
        </p>
        <form action={bulkRevokeApprovedAction} className="field">
          <label className="checkbox-row">
            <input name="confirm_bulk_revoke" required type="checkbox" />
            <span>{t.verifications.bulkCheckbox}</span>
          </label>
          <div className="actions">
            <button className="button button-secondary" type="submit">
              {t.verifications.bulkSubmit}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
