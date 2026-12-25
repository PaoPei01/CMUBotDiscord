import { requireAdmin } from "../lib/auth";
import { fetchDiscordUserProfiles, type DiscordUserProfile } from "../lib/discordAdmin";
import { getServerPrefs } from "../lib/prefs";
import { listTickets } from "../lib/verificationDb";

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

export default async function TicketsPage() {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const tickets = await listTickets(100);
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

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.tickets.title}</h1>
          <p className="muted">{t.tickets.subtitle}</p>
        </div>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>{t.tickets.historyTitle}</h2>
          <div className="header-list">
            <span className="header-chip">
              {t.tickets.openLabel}: {openCount}
            </span>
            <span className="header-chip">
              {t.tickets.closedLabel}: {closedCount}
            </span>
          </div>
        </div>

        {tickets.length === 0 ? (
          <p className="muted">{t.tickets.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.tickets.colNumber}</th>
                  <th>{t.tickets.colCategory}</th>
                  <th>{t.tickets.colSubject}</th>
                  <th>{t.tickets.colOpener}</th>
                  <th>{t.tickets.colClaimedBy}</th>
                  <th>{t.tickets.colStatus}</th>
                  <th>{t.tickets.colDates}</th>
                  <th>{t.tickets.colTranscript}</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>
                      <code>#{ticket.ticket_number}</code>
                    </td>
                    <td>{ticket.category}</td>
                    <td>{ticket.subject}</td>
                    <td>{renderDiscordUser(ticket.opener_id, profileMap.get(ticket.opener_id))}</td>
                    <td>
                      {ticket.claimed_by
                        ? renderDiscordUser(ticket.claimed_by, profileMap.get(ticket.claimed_by))
                        : "-"}
                    </td>
                    <td>
                      <span className={`status status-${ticket.status}`}>
                        {ticket.status === "open" ? t.tickets.openLabel : t.tickets.closedLabel}
                      </span>
                    </td>
                    <td>
                      <div>{formatDate(ticket.created_at, locale)}</div>
                      {ticket.closed_at ? (
                        <div className="muted">
                          {t.tickets.closedLabel}: {formatDate(ticket.closed_at, locale)}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {ticket.transcript_markdown ? (
                        <div style={{ display: "grid", gap: "6px" }}>
                          <a
                            className="button button-secondary"
                            href={`/api/tickets/${ticket.id}/transcript`}
                            style={{ fontSize: "12px", padding: "6px 12px" }}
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
      </section>
    </main>
  );
}
