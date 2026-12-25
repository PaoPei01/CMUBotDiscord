import { requireAdmin } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import { listTickets } from "../lib/verificationDb";

function formatDate(value: string | null, locale: string): string {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString(locale);
}

export default async function TicketsPage() {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const tickets = await listTickets(100);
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
                    <td>
                      <code>{ticket.opener_id}</code>
                    </td>
                    <td>{ticket.claimed_by ? <code>{ticket.claimed_by}</code> : "-"}</td>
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
