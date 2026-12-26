import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { fetchDiscordUserProfiles, type DiscordUserProfile } from "../lib/discordAdmin";
import { getServerPrefs } from "../lib/prefs";
import { listTickets } from "../lib/verificationDb";

const PAGE_SIZE = 20;

function formatDate(value: string | null, locale: string): string {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString(locale);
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

export default async function TicketsPage({
  searchParams
}: {
  searchParams?: { page?: string; q?: string; status?: string };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";
  const locale = isTh ? "th-TH" : "en-US";

  const tickets = await listTickets(200);
  const userIds: string[] = [];
  for (const ticket of tickets) {
    userIds.push(ticket.opener_id);
    if (ticket.claimed_by) {
      userIds.push(ticket.claimed_by);
    }
  }
  const guildId = tickets[0]?.guild_id ?? process.env.DISCORD_GUILD_ID ?? "1347892298624794727";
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

  const currentPage = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const pageTickets = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.tickets.title}</h1>
          <p className="muted">{t.tickets.subtitle}</p>
        </div>
      </div>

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
          <div className="table-wrap">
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
                      <div className="sub-meta">{formatDate(ticket.created_at, locale)}</div>
                      {ticket.closed_at ? (
                        <div className="sub-meta">
                          {t.tickets.closedLabel}: {formatDate(ticket.closed_at, locale)}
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
    </main>
  );
}
