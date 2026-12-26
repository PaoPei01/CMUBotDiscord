import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { formatBangkokDateTime } from "../lib/dateFormat";
import { fetchDiscordUserProfiles, type DiscordUserProfile } from "../lib/discordAdmin";
import { getServerPrefs } from "../lib/prefs";
import {
  listCommunityFeedback,
  listTickets,
  type AdminCommunityFeedbackRow
} from "../lib/verificationDb";
import { updateCommunityFeedbackStatusAction } from "./actions";

const PAGE_SIZE = 20;

function formatDate(value: string | null, lang: "th" | "en"): string {
  return formatBangkokDateTime(value, lang);
}

function renderDiscordUser(userId: string, profile: DiscordUserProfile | undefined) {
  if (!profile) {
    return <code>{userId}</code>;
  }

  return (
    <div className="discord-user-cell">
      <span className="discord-display-name">
        {profile.displayName ?? `@${profile.username}`}
      </span>
      {profile.displayName && profile.displayName !== profile.username ? (
        <span className="discord-handle">@{profile.username}</span>
      ) : null}
      <code className="user-id-code">{userId}</code>
    </div>
  );
}

const FEEDBACK_CATEGORY_LABELS: Record<
  AdminCommunityFeedbackRow["category"],
  { en: string; th: string }
> = {
  bug: { en: "Bug Report", th: "🐛 แจ้งบัค" },
  data: { en: "Data Error", th: "📝 ข้อมูลผิด" },
  feature: { en: "Feature Idea", th: "💡 เสนอฟีเจอร์" },
  other: { en: "Other", th: "💬 อื่น ๆ" },
  praise: { en: "Praise", th: "💜 ติชม" }
};

const FEEDBACK_STATUS_LABELS: Record<
  AdminCommunityFeedbackRow["status"],
  { en: string; th: string }
> = {
  archived: { en: "Archived", th: "เก็บถาวร" },
  done: { en: "Done", th: "ทำแล้ว" },
  new: { en: "New", th: "ใหม่" },
  reviewed: { en: "Reviewed", th: "รับเรื่องแล้ว" }
};

export default async function TicketsPage({
  searchParams
}: {
  searchParams?: {
    page?: string;
    q?: string;
    status?: string;
    tab?: string;
    updated?: string;
  };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";
  const activeTab = searchParams?.tab === "feedback" ? "feedback" : "tickets";

  const [tickets, feedbackResult] = await Promise.all([
    listTickets(200),
    listCommunityFeedback(200)
  ]);
  const feedbackItems = feedbackResult.items;
  const newFeedbackCount = feedbackItems.filter((item) => item.status === "new").length;

  const userIds: string[] = [];
  for (const ticket of tickets) {
    userIds.push(ticket.opener_id);
    if (ticket.claimed_by) {
      userIds.push(ticket.claimed_by);
    }
  }
  for (const item of feedbackItems) {
    if (!item.is_anonymous && item.discord_user_id) {
      userIds.push(item.discord_user_id);
    }
  }
  const guildId =
    tickets[0]?.guild_id ??
    feedbackItems[0]?.guild_id ??
    process.env.DISCORD_GUILD_ID ??
    "1347892298624794727";
  const profileMap = await fetchDiscordUserProfiles(userIds, guildId);

  const openCount = tickets.filter((item) => item.status === "open").length;
  const closedCount = tickets.filter((item) => item.status === "closed").length;

  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const statusFilter = searchParams?.status ?? "";
  const filtered = tickets.filter((ticket) => {
    if (statusFilter && ticket.status !== statusFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    const openerProfile = profileMap.get(ticket.opener_id);
    return (
      ticket.subject.toLowerCase().includes(query) ||
      ticket.category.toLowerCase().includes(query) ||
      ticket.opener_id.toLowerCase().includes(query) ||
      (openerProfile?.username ?? "").toLowerCase().includes(query)
    );
  });

  const filteredFeedback = feedbackItems.filter((item) => {
    if (statusFilter && item.status !== statusFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      item.message.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      (item.reviewed_by ?? "").toLowerCase().includes(query)
    );
  });

  const currentPage = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const pageTickets = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageFeedback = filteredFeedback.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.tickets.title}</h1>
          <p className="muted">
            {activeTab === "feedback"
              ? isTh
                ? "ข้อเสนอแนะ แจ้งบัค และคำติชมที่สมาชิกส่งผ่าน /feedback หรือปุ่มในแผง Ticket"
                : "Suggestions, bug reports, and praise submitted via /feedback or the support panel."
              : t.tickets.subtitle}
          </p>
        </div>
      </div>

      <div className="header-list" style={{ marginBottom: 16 }}>
        <Link
          className={`button${activeTab === "tickets" ? "" : " button-secondary"}`}
          href="/tickets?tab=tickets"
        >
          🎫 {isTh ? `ตั๋วช่วยเหลือ (${tickets.length})` : `Tickets (${tickets.length})`}
        </Link>
        <Link
          className={`button${activeTab === "feedback" ? "" : " button-secondary"}`}
          href="/tickets?tab=feedback"
        >
          💡{" "}
          {isTh
            ? `ฟีดแบคสมาชิก (${feedbackItems.length})`
            : `Member Feedback (${feedbackItems.length})`}
          {newFeedbackCount > 0 ? (
            <span
              className="status status-open"
              style={{ marginLeft: 8, padding: "2px 8px", fontSize: 12 }}
            >
              {newFeedbackCount}
            </span>
          ) : null}
        </Link>
      </div>

      {activeTab === "feedback" ? (
        <>
          {searchParams?.updated === "1" ? (
            <p className="message message-success" style={{ marginBottom: 16 }}>
              {isTh ? "อัปเดตสถานะฟีดแบคเรียบร้อยแล้วครับ" : "Feedback status updated."}
            </p>
          ) : null}
          {feedbackResult.migrationRequired ? (
            <section className="panel">
              <p className="muted">
                {isTh
                  ? "ยังไม่ได้สร้างตาราง community_feedback กรุณารัน migration 20261226080000_add_community_feedback.sql บน Supabase ก่อนครับ"
                  : "Table community_feedback not found. Run migration 20261226080000_add_community_feedback.sql on Supabase."}
              </p>
            </section>
          ) : (
            <>
              <form className="panel filters">
                <input name="tab" type="hidden" value="feedback" />
                <label className="field">
                  {t.common.search}
                  <input
                    defaultValue={searchParams?.q ?? ""}
                    name="q"
                    placeholder={
                      isTh ? "ค้นหาข้อความ หรือหมวดหมู่..." : "Search message or category..."
                    }
                  />
                </label>
                <label className="field">
                  {t.common.status}
                  <select defaultValue={statusFilter} name="status">
                    <option value="">{t.common.allStatuses}</option>
                    <option value="new">{FEEDBACK_STATUS_LABELS.new[lang]}</option>
                    <option value="reviewed">{FEEDBACK_STATUS_LABELS.reviewed[lang]}</option>
                    <option value="done">{FEEDBACK_STATUS_LABELS.done[lang]}</option>
                    <option value="archived">{FEEDBACK_STATUS_LABELS.archived[lang]}</option>
                  </select>
                </label>
                <div className="actions">
                  <button className="button" type="submit">
                    {t.common.filter}
                  </button>
                  <Link className="button button-secondary" href="/tickets?tab=feedback">
                    {t.common.reset}
                  </Link>
                </div>
              </form>

              <section className="panel section-gap">
                <div className="section-heading">
                  <h2>
                    {isTh ? "รายการฟีดแบค" : "Feedback Submissions"} ({filteredFeedback.length})
                  </h2>
                  <div className="header-list">
                    <span className="header-chip">
                      {isTh ? "ใหม่" : "New"}: {newFeedbackCount}
                    </span>
                  </div>
                </div>

                {pageFeedback.length === 0 ? (
                  <p className="muted">
                    {isTh ? "ยังไม่มีฟีดแบคในหมวดนี้ครับ" : "No feedback submissions yet."}
                  </p>
                ) : (
                  <>
                    <div className="table-wrap desktop-only-table">
                      <table>
                        <thead>
                          <tr>
                            <th>{isTh ? "หมวด / คะแนน" : "Category / Rating"}</th>
                            <th>{isTh ? "ผู้ส่ง" : "Sender"}</th>
                            <th>{isTh ? "ข้อความ" : "Message"}</th>
                            <th>{isTh ? "สถานะ / เวลา" : "Status / Time"}</th>
                            <th>{isTh ? "จัดการ" : "Actions"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageFeedback.map((item) => (
                            <tr key={item.id}>
                              <td style={{ whiteSpace: "nowrap" }}>
                                <div>{FEEDBACK_CATEGORY_LABELS[item.category][lang]}</div>
                                <div className="sub-meta">
                                  {item.rating ? `${"⭐".repeat(item.rating)} (${item.rating}/5)` : "-"}
                                </div>
                              </td>
                              <td>
                                {item.is_anonymous || !item.discord_user_id ? (
                                  <span className="muted">
                                    {isTh ? "🕵️ ไม่ระบุตัวตน" : "🕵️ Anonymous"}
                                  </span>
                                ) : (
                                  renderDiscordUser(
                                    item.discord_user_id,
                                    profileMap.get(item.discord_user_id)
                                  )
                                )}
                              </td>
                              <td style={{ maxWidth: 420, whiteSpace: "pre-wrap" }}>
                                {item.message}
                              </td>
                              <td style={{ whiteSpace: "nowrap" }}>
                                <span
                                  className={`status status-${item.status === "new" ? "open" : item.status === "done" ? "approved" : "closed"}`}
                                >
                                  {FEEDBACK_STATUS_LABELS[item.status][lang]}
                                </span>
                                <div className="sub-meta">{formatDate(item.created_at, lang)}</div>
                                {item.reviewed_by ? (
                                  <div className="sub-meta">{item.reviewed_by}</div>
                                ) : null}
                              </td>
                              <td>
                                <div className="actions" style={{ flexWrap: "wrap", gap: 6 }}>
                                  {item.status !== "reviewed" ? (
                                    <form action={updateCommunityFeedbackStatusAction}>
                                      <input name="id" type="hidden" value={item.id} />
                                      <input name="status" type="hidden" value="reviewed" />
                                      <button className="button button-secondary button-sm" type="submit">
                                        {isTh ? "รับเรื่อง" : "Review"}
                                      </button>
                                    </form>
                                  ) : null}
                                  {item.status !== "done" ? (
                                    <form action={updateCommunityFeedbackStatusAction}>
                                      <input name="id" type="hidden" value={item.id} />
                                      <input name="status" type="hidden" value="done" />
                                      <button className="button button-sm" type="submit">
                                        {isTh ? "ทำแล้ว" : "Done"}
                                      </button>
                                    </form>
                                  ) : null}
                                  {item.status !== "archived" ? (
                                    <form action={updateCommunityFeedbackStatusAction}>
                                      <input name="id" type="hidden" value={item.id} />
                                      <input name="status" type="hidden" value="archived" />
                                      <button className="button button-secondary button-sm" type="submit">
                                        {isTh ? "เก็บถาวร" : "Archive"}
                                      </button>
                                    </form>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="mobile-only-cards card-list">
                      {pageFeedback.map((item) => (
                        <article className="panel" key={`m-${item.id}`} style={{ padding: 14 }}>
                          <div className="section-heading" style={{ marginBottom: 8 }}>
                            <div>
                              <strong>{FEEDBACK_CATEGORY_LABELS[item.category][lang]}</strong>
                              <div className="sub-meta">
                                {item.rating ? `${"⭐".repeat(item.rating)} (${item.rating}/5)` : "-"}
                              </div>
                            </div>
                            <span
                              className={`status status-${item.status === "new" ? "open" : item.status === "done" ? "approved" : "closed"}`}
                            >
                              {FEEDBACK_STATUS_LABELS[item.status][lang]}
                            </span>
                          </div>
                          <p style={{ margin: "0 0 8px", whiteSpace: "pre-wrap" }}>{item.message}</p>
                          <div className="sub-meta" style={{ marginBottom: 10 }}>
                            {item.is_anonymous || !item.discord_user_id
                              ? isTh
                                ? "🕵️ ไม่ระบุตัวตน"
                                : "🕵️ Anonymous"
                              : profileMap.get(item.discord_user_id)?.displayName ??
                                item.discord_user_id}{" "}
                            · {formatDate(item.created_at, lang)}
                            {item.reviewed_by ? ` · ${item.reviewed_by}` : ""}
                          </div>
                          <div className="actions" style={{ flexWrap: "wrap", gap: 6, marginTop: 0 }}>
                            {item.status !== "reviewed" ? (
                              <form action={updateCommunityFeedbackStatusAction}>
                                <input name="id" type="hidden" value={item.id} />
                                <input name="status" type="hidden" value="reviewed" />
                                <button className="button button-secondary button-sm" type="submit">
                                  {isTh ? "รับเรื่อง" : "Review"}
                                </button>
                              </form>
                            ) : null}
                            {item.status !== "done" ? (
                              <form action={updateCommunityFeedbackStatusAction}>
                                <input name="id" type="hidden" value={item.id} />
                                <input name="status" type="hidden" value="done" />
                                <button className="button button-sm" type="submit">
                                  {isTh ? "ทำแล้ว" : "Done"}
                                </button>
                              </form>
                            ) : null}
                            {item.status !== "archived" ? (
                              <form action={updateCommunityFeedbackStatusAction}>
                                <input name="id" type="hidden" value={item.id} />
                                <input name="status" type="hidden" value="archived" />
                                <button className="button button-secondary button-sm" type="submit">
                                  {isTh ? "เก็บถาวร" : "Archive"}
                                </button>
                              </form>
                            ) : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}

                <Pagination
                  basePath="/tickets"
                  currentPage={currentPage}
                  lang={lang}
                  pageSize={PAGE_SIZE}
                  query={{ q: searchParams?.q, status: statusFilter || undefined, tab: "feedback" }}
                  totalItems={filteredFeedback.length}
                />
              </section>
            </>
          )}
        </>
      ) : (
        <>
          <form className="panel filters">
            <label className="field">
              {t.common.search}
              <input
                defaultValue={searchParams?.q ?? ""}
                name="q"
                placeholder={isTh ? "หัวข้อ, หมวดหมู่ หรือผู้เปิดตั๋ว..." : "Subject, category, or opener..."}
              />
            </label>
            <label className="field">
              {t.common.status}
              <select defaultValue={statusFilter} name="status">
                <option value="">{t.common.allStatuses}</option>
                <option value="open">{t.tickets.openLabel}</option>
                <option value="closed">{t.tickets.closedLabel}</option>
              </select>
            </label>
            <div className="actions">
              <button className="button" type="submit">
                {t.common.filter}
              </button>
              <Link className="button button-secondary" href="/tickets">
                {t.common.reset}
              </Link>
            </div>
          </form>

          <section className="panel section-gap">
            <div className="section-heading">
              <h2>
                {t.tickets.historyTitle} ({filtered.length})
              </h2>
              <div className="header-list">
                <span className="header-chip">
                  {t.tickets.openLabel}: {openCount}
                </span>
                <span className="header-chip">
                  {t.tickets.closedLabel}: {closedCount}
                </span>
              </div>
            </div>

            {pageTickets.length === 0 ? (
              <p className="muted">{t.tickets.empty}</p>
            ) : (
              <>
                <div className="table-wrap desktop-only-table">
                  <table>
                    <thead>
                      <tr>
                        <th>{t.tickets.colNumber}</th>
                        <th>
                          {t.tickets.colSubject} / {t.tickets.colCategory}
                        </th>
                        <th>{t.tickets.colOpener}</th>
                        <th>{t.tickets.colClaimedBy}</th>
                        <th>{t.tickets.colStatus}</th>
                        <th>{t.tickets.colTranscript}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageTickets.map((ticket) => (
                        <tr key={ticket.id}>
                          <td>
                            <code>#{ticket.ticket_number}</code>
                          </td>
                          <td>
                            <div>{ticket.subject}</div>
                            <div className="sub-meta">{ticket.category}</div>
                          </td>
                          <td>{renderDiscordUser(ticket.opener_id, profileMap.get(ticket.opener_id))}</td>
                          <td>
                            {ticket.claimed_by
                              ? renderDiscordUser(ticket.claimed_by, profileMap.get(ticket.claimed_by))
                              : "-"}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <span className={`status status-${ticket.status}`}>
                              {ticket.status === "open" ? t.tickets.openLabel : t.tickets.closedLabel}
                            </span>
                            <div className="sub-meta">{formatDate(ticket.created_at, lang)}</div>
                            {ticket.closed_at ? (
                              <div className="sub-meta">
                                {t.tickets.closedLabel}: {formatDate(ticket.closed_at, lang)}
                              </div>
                            ) : null}
                          </td>
                          <td>
                            {ticket.transcript_markdown ? (
                              <div style={{ display: "grid", gap: "6px" }}>
                                <a
                                  className="button button-secondary button-sm"
                                  href={`/api/tickets/${ticket.id}/transcript`}
                                >
                                  {t.tickets.downloadMd}
                                </a>
                                <details className="transcript-details">
                                  <summary>{t.tickets.viewTranscript}</summary>
                                  <pre className="transcript-pre">{ticket.transcript_markdown}</pre>
                                </details>
                              </div>
                            ) : (
                              <span className="muted">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mobile-only-cards card-list">
                  {pageTickets.map((ticket) => (
                    <article className="panel" key={`m-${ticket.id}`} style={{ padding: 14 }}>
                      <div className="section-heading" style={{ marginBottom: 8 }}>
                        <div>
                          <code>#{ticket.ticket_number}</code>{" "}
                          <strong>{ticket.subject}</strong>
                          <div className="sub-meta">{ticket.category}</div>
                        </div>
                        <span className={`status status-${ticket.status}`}>
                          {ticket.status === "open" ? t.tickets.openLabel : t.tickets.closedLabel}
                        </span>
                      </div>
                      <div className="sub-meta" style={{ marginBottom: 6 }}>
                        {t.tickets.colOpener}:{" "}
                        {profileMap.get(ticket.opener_id)?.displayName ?? ticket.opener_id}
                      </div>
                      {ticket.claimed_by ? (
                        <div className="sub-meta" style={{ marginBottom: 6 }}>
                          {t.tickets.colClaimedBy}:{" "}
                          {profileMap.get(ticket.claimed_by)?.displayName ?? ticket.claimed_by}
                        </div>
                      ) : null}
                      <div className="sub-meta" style={{ marginBottom: 10 }}>
                        {formatDate(ticket.created_at, lang)}
                        {ticket.closed_at
                          ? ` · ${t.tickets.closedLabel}: ${formatDate(ticket.closed_at, lang)}`
                          : ""}
                      </div>
                      {ticket.transcript_markdown ? (
                        <div style={{ display: "grid", gap: 6 }}>
                          <a
                            className="button button-secondary button-sm"
                            href={`/api/tickets/${ticket.id}/transcript`}
                          >
                            {t.tickets.downloadMd}
                          </a>
                          <details className="transcript-details">
                            <summary>{t.tickets.viewTranscript}</summary>
                            <pre className="transcript-pre">{ticket.transcript_markdown}</pre>
                          </details>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              </>
            )}

            <Pagination
              basePath="/tickets"
              currentPage={currentPage}
              lang={lang}
              pageSize={PAGE_SIZE}
              query={{ q: searchParams?.q, status: statusFilter || undefined }}
              totalItems={filtered.length}
            />
          </section>
        </>
      )}
    </main>
  );
}
