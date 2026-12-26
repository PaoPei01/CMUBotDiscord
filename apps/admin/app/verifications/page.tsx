import Link from "next/link";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { fetchDiscordUserProfiles } from "../lib/discordAdmin";
import {
  formatUserType,
  formatVerificationStatus,
  formatVerifyMethod
} from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";
import {
  listFaculties,
  listVerificationEvents,
  listVerifications
} from "../lib/verificationDb";
import { formatBangkokDateTime } from "../lib/dateFormat";
import { getYearLevelLabel, YEAR_LEVEL_OPTIONS } from "../lib/yearLevels";
import {
  bulkRevokeApprovedAction,
  decideVerificationAction,
  revokeVerificationAction
} from "./actions";

const PAGE_SIZE = 20;

function formatDate(value: string | null, lang: "th" | "en"): string {
  return formatBangkokDateTime(value, lang);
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
  if (
    eventType === "otp_approved" ||
    eventType === "outsider_approved" ||
    eventType === "admin_approved"
  ) {
    className = "status-active";
  } else if (
    eventType === "admin_rejected" ||
    eventType === "admin_revoked" ||
    eventType === "bulk_revoked"
  ) {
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
    eventType?: string;
    page?: string;
    q?: string;
    roleSync?: string;
    status?: string;
    success?: string;
  };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";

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
  const eventTypeFilter = (searchParams?.eventType ?? "").trim();

  const filteredRows = allRows.filter((row) => {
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

  const currentPage = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const filteredEvents = eventTypeFilter
    ? eventResult.events.filter((event) => event.event_type === eventTypeFilter)
    : eventResult.events;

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
              {t.verifications.statusUpdatedPrefix} <strong>{formatVerificationStatus(searchParams.success, lang)}</strong>.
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
            <option value="approved">{formatVerificationStatus("approved", lang)}</option>
            <option value="pending">{formatVerificationStatus("pending", lang)}</option>
            <option value="rejected">{formatVerificationStatus("rejected", lang)}</option>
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
            {t.verifications.summaryTitle} ({filteredRows.length} / {allRows.length})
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

        {pageRows.length === 0 ? (
          <p className="muted">{t.verifications.empty}</p>
        ) : (
          <>
          <div className="table-wrap desktop-only-table">
            <table>
              <thead>
                <tr>
                  <th>{t.verifications.colUserId}</th>
                  <th>
                    {t.verifications.colType} / {t.verifications.colMethod}
                  </th>
                  <th>
                    {t.verifications.colFaculty} / {t.verifications.colYear}
                  </th>
                  <th>{t.verifications.colStatus}</th>
                  <th>{t.verifications.colNotes}</th>
                  <th>{t.verifications.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const profile = profileMap.get(row.discord_user_id);
                  const faculty = row.faculty_code
                    ? facultyByCode.get(row.faculty_code)
                    : undefined;

                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="discord-user-cell">
                          {profile ? (
                            <>
                              <span className="discord-display-name">
                                {profile.displayName ?? `@${profile.username}`}
                              </span>
                              {profile.displayName && profile.displayName !== profile.username ? (
                                <span className="discord-handle">@{profile.username}</span>
                              ) : null}
                            </>
                          ) : null}
                          <div className="sub-meta">
                            {t.verifications.colNickname}: <strong>{row.nickname}</strong>
                          </div>
                          <code className="user-id-code">{row.discord_user_id}</code>
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div>
                          <strong>{formatUserType(row.user_type, lang)}</strong>
                        </div>
                        <div className="sub-meta">{formatVerifyMethod(row.method, lang)}</div>
                        {row.email_domain ? (
                          <div className="sub-meta">
                            <code>@{row.email_domain}</code>
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <div className="faculty-cell">
                          <div>
                            {faculty
                              ? isTh
                                ? faculty.name_th
                                : faculty.name_en
                              : row.faculty_code ?? "-"}
                          </div>
                          {faculty ? <div className="faculty-cell-code">{faculty.code}</div> : null}
                          {row.year_level ? (
                            <div className="sub-meta">{getYearLevelLabel(row.year_level, lang)}</div>
                          ) : null}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <span className={`status status-${row.status}`}>
                          {formatVerificationStatus(row.status, lang)}
                        </span>
                        {row.verified_at ? (
                          <div className="sub-meta">{formatDate(row.verified_at, lang)}</div>
                        ) : null}
                      </td>
                      <td className="note-cell">{row.source_note ?? row.review_note ?? "-"}</td>
                      <td>
                        {row.status === "pending" ? (
                          <div className="review-actions" style={{ minWidth: 200 }}>
                            <form action={decideVerificationAction} className="approve-inline-form" style={{ minWidth: 200 }}>
                              <input name="id" type="hidden" value={row.id} />
                              <input name="decision" type="hidden" value="approved" />
                              <select
                                aria-label={t.verifications.colFaculty}
                                defaultValue={row.faculty_code ?? ""}
                                name="facultyCode"
                                style={{ flex: "1 1 180px", minWidth: 160 }}
                              >
                                <option value="">{t.verifications.noFaculty}</option>
                                {faculties.map((item) => (
                                  <option key={item.code} value={item.code}>
                                    {isTh ? item.name_th : item.name_en} ({item.code})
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
                                    {isTh ? option.label : option.labelEn}
                                  </option>
                                ))}
                              </select>
                              <button className="button button-sm" type="submit">
                                {t.verifications.approve}
                              </button>
                            </form>
                            <form action={decideVerificationAction}>
                              <input name="id" type="hidden" value={row.id} />
                              <input name="decision" type="hidden" value="rejected" />
                              <ConfirmSubmitButton
                                className="button button-danger button-sm"
                                confirmMessage={
                                  isTh
                                    ? `ยืนยันปฏิเสธคำขอของ ${row.nickname}?`
                                    : `Reject verification request for ${row.nickname}?`
                                }
                              >
                                {t.verifications.reject}
                              </ConfirmSubmitButton>
                            </form>
                          </div>
                        ) : row.status === "approved" ? (
                          <form action={revokeVerificationAction}>
                            <input name="id" type="hidden" value={row.id} />
                            <ConfirmSubmitButton
                              className="button button-danger button-sm"
                              confirmMessage={
                                isTh
                                  ? `ยืนยันเพิกถอนการยืนยันตัวตนของ ${row.nickname} และถอดยศใน Discord?`
                                  : `Revoke verification and strip Discord roles for ${row.nickname}?`
                              }
                            >
                              {t.verifications.revoke}
                            </ConfirmSubmitButton>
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

          <div className="mobile-only-cards card-list">
            {pageRows.map((row) => {
              const profile = profileMap.get(row.discord_user_id);
              const faculty = row.faculty_code ? facultyByCode.get(row.faculty_code) : undefined;
              return (
                <article className="domain-card" key={`m-${row.id}`}>
                  <div className="domain-card-header">
                    <div>
                      <strong>
                        {profile?.displayName ?? row.nickname}
                      </strong>
                      <div className="sub-meta">
                        {profile?.username ? `@${profile.username} · ` : ""}
                        {t.verifications.colNickname}: {row.nickname}
                      </div>
                      <code className="user-id-code">{row.discord_user_id}</code>
                    </div>
                    <span className={`status status-${row.status}`}>
                      {formatVerificationStatus(row.status, lang)}
                    </span>
                  </div>
                  <div className="sub-meta" style={{ marginTop: 8, display: "grid", gap: 4 }}>
                    <div>
                      <strong>{t.verifications.colType}:</strong>{" "}
                      {formatUserType(row.user_type, lang)} ({formatVerifyMethod(row.method, lang)})
                    </div>
                    <div>
                      <strong>{t.verifications.colFaculty}:</strong>{" "}
                      {faculty
                        ? isTh
                          ? faculty.name_th
                          : faculty.name_en
                        : row.faculty_code ?? "-"}
                      {row.year_level ? ` · ${getYearLevelLabel(row.year_level, lang)}` : ""}
                    </div>
                    {row.source_note || row.review_note ? (
                      <div>
                        <strong>{t.verifications.colNotes}:</strong>{" "}
                        {row.source_note ?? row.review_note}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    {row.status === "pending" ? (
                      <div className="review-actions">
                        <form action={decideVerificationAction} className="form-grid" style={{ gap: 8 }}>
                          <input name="id" type="hidden" value={row.id} />
                          <input name="decision" type="hidden" value="approved" />
                          <select defaultValue={row.faculty_code ?? ""} name="facultyCode">
                            <option value="">{t.verifications.noFaculty}</option>
                            {faculties.map((item) => (
                              <option key={item.code} value={item.code}>
                                {isTh ? item.name_th : item.name_en} ({item.code})
                              </option>
                            ))}
                          </select>
                          <select defaultValue={row.year_level ?? ""} name="yearLevel">
                            <option value="">{t.verifications.noYear}</option>
                            {YEAR_LEVEL_OPTIONS.map((option) => (
                              <option key={option.code} value={option.code}>
                                {isTh ? option.label : option.labelEn}
                              </option>
                            ))}
                          </select>
                          <button className="button button-sm" type="submit">
                            {t.verifications.approve}
                          </button>
                        </form>
                        <form action={decideVerificationAction} style={{ marginTop: 8 }}>
                          <input name="id" type="hidden" value={row.id} />
                          <input name="decision" type="hidden" value="rejected" />
                          <ConfirmSubmitButton
                            className="button button-danger button-sm"
                            confirmMessage={
                              isTh
                                ? `ยืนยันปฏิเสธคำขอของ ${row.nickname}?`
                                : `Reject verification request for ${row.nickname}?`
                            }
                          >
                            {t.verifications.reject}
                          </ConfirmSubmitButton>
                        </form>
                      </div>
                    ) : row.status === "approved" ? (
                      <form action={revokeVerificationAction}>
                        <input name="id" type="hidden" value={row.id} />
                        <ConfirmSubmitButton
                          className="button button-danger button-sm"
                          confirmMessage={
                            isTh
                              ? `ยืนยันเพิกถอนการยืนยันตัวตนของ ${row.nickname}?`
                              : `Revoke verification for ${row.nickname}?`
                          }
                        >
                          {t.verifications.revoke}
                        </ConfirmSubmitButton>
                      </form>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          </>
        )}

        <Pagination
          basePath="/verifications"
          currentPage={currentPage}
          lang={lang}
          pageSize={PAGE_SIZE}
          query={{ q: searchParams?.q, status: searchParams?.status }}
          totalItems={filteredRows.length}
        />
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>
            {t.verifications.timelineTitle} ({filteredEvents.length})
          </h2>
          {!eventResult.migrationRequired ? (
            <form className="header-list">
              <select
                aria-label={t.verifications.timelineColEvent}
                defaultValue={eventTypeFilter}
                name="eventType"
                style={{ fontSize: 13, minWidth: 160, padding: "6px 10px", width: "auto" }}
              >
                <option value="">{isTh ? "ทุกเหตุการณ์" : "All events"}</option>
                <option value="otp_approved">{getEventBadge("otp_approved", lang).label}</option>
                <option value="outsider_approved">
                  {getEventBadge("outsider_approved", lang).label}
                </option>
                <option value="faculty_updated">
                  {getEventBadge("faculty_updated", lang).label}
                </option>
                <option value="year_updated">{getEventBadge("year_updated", lang).label}</option>
                <option value="admin_approved">
                  {getEventBadge("admin_approved", lang).label}
                </option>
                <option value="admin_revoked">{getEventBadge("admin_revoked", lang).label}</option>
              </select>
              <button className="button button-secondary button-sm" type="submit">
                {t.common.filter}
              </button>
            </form>
          ) : null}
        </div>

        {eventResult.migrationRequired ? (
          <div className="message message-error">{t.verifications.timelineMigrationNotice}</div>
        ) : filteredEvents.length === 0 ? (
          <p className="muted">{t.verifications.timelineEmpty}</p>
        ) : (
          <>
          <div className="table-wrap desktop-only-table">
            <table>
              <thead>
                <tr>
                  <th>{t.verifications.timelineColTime}</th>
                  <th>{t.verifications.timelineColEvent}</th>
                  <th>{t.verifications.colUserId}</th>
                  <th>{t.verifications.colFaculty}</th>
                  <th>{t.verifications.colNotes}</th>
                  <th>{t.verifications.timelineColActor}</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.slice(0, 30).map((event) => {
                  const badge = getEventBadge(event.event_type, lang);
                  const profile = profileMap.get(event.discord_user_id);
                  const faculty = event.faculty_code
                    ? facultyByCode.get(event.faculty_code)
                    : undefined;

                  return (
                    <tr key={event.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDate(event.created_at, lang)}</td>
                      <td>
                        <span className={`status ${badge.className}`}>{badge.label}</span>
                      </td>
                      <td>
                        <div className="discord-user-cell">
                          {profile ? (
                            <span className="discord-display-name">
                              {profile.displayName ?? `@${profile.username}`}
                            </span>
                          ) : null}
                          <div className="sub-meta">{event.nickname ?? "-"}</div>
                          <code className="user-id-code">{event.discord_user_id}</code>
                        </div>
                      </td>
                      <td>
                        {faculty
                          ? isTh
                            ? faculty.name_th
                            : faculty.name_en
                          : event.faculty_code ?? "-"}
                        {event.year_level ? (
                          <div className="sub-meta">{getYearLevelLabel(event.year_level, lang)}</div>
                        ) : null}
                      </td>
                      <td className="note-cell">{event.note ?? "-"}</td>
                      <td>
                        <code>{event.actor_id ?? "system"}</code>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mobile-only-cards card-list">
            {filteredEvents.slice(0, 30).map((event) => {
              const badge = getEventBadge(event.event_type, lang);
              const profile = profileMap.get(event.discord_user_id);
              const faculty = event.faculty_code ? facultyByCode.get(event.faculty_code) : undefined;
              return (
                <article className="domain-card" key={`ev-m-${event.id}`}>
                  <div className="domain-card-header">
                    <span className={`status ${badge.className}`}>{badge.label}</span>
                    <span className="sub-meta">{formatDate(event.created_at, lang)}</span>
                  </div>
                  <div style={{ marginTop: 8, fontWeight: 600 }}>
                    {profile?.displayName ?? event.nickname ?? event.discord_user_id}
                  </div>
                  <div className="sub-meta">
                    {faculty ? (isTh ? faculty.name_th : faculty.name_en) : event.faculty_code ?? "-"}
                    {event.year_level ? ` · ${getYearLevelLabel(event.year_level, lang)}` : ""}
                  </div>
                  {event.note ? <div className="sub-meta" style={{ marginTop: 4 }}>{event.note}</div> : null}
                </article>
              );
            })}
          </div>
          </>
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
            <ConfirmSubmitButton
              className="button button-danger"
              confirmMessage={
                isTh
                  ? `ยืนยันรีเซ็ตการยืนยันตัวตนของสมาชิกทั้งหมด (${approvedCmu + approvedOutsider} คน) และถอดยศใน Discord? การกระทำนี้ย้อนกลับไม่ได้`
                  : `Confirm bulk reset of all ${approvedCmu + approvedOutsider} verified members and strip their Discord roles?`
              }
            >
              {t.verifications.bulkSubmit}
            </ConfirmSubmitButton>
          </div>
        </form>
      </section>
    </main>
  );
}
