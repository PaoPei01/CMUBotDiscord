import { requireAdmin } from "../lib/auth";
import { listTickets } from "../lib/verificationDb";

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

export default async function TicketsPage() {
  requireAdmin();

  const tickets = await listTickets(100);
  const openCount = tickets.filter((item) => item.status === "open").length;
  const closedCount = tickets.filter((item) => item.status === "closed").length;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>Support Tickets &amp; Transcripts</h1>
          <p className="muted">
            Track active Discord support tickets and read saved transcripts after tickets are closed.
          </p>
        </div>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>Ticket History (Latest 100)</h2>
          <div className="header-list">
            <span className="header-chip">Open: {openCount}</span>
            <span className="header-chip">Closed: {closedCount}</span>
          </div>
        </div>

        {tickets.length === 0 ? (
          <p className="muted">No tickets recorded yet.</p>
        ) : (
          <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Category</th>
                <th>Subject</th>
                <th>Opener</th>
                <th>Claimed By</th>
                <th>Status</th>
                <th>Created / Closed</th>
                <th>Transcript</th>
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
                    <span className={`status status-${ticket.status}`}>{ticket.status}</span>
                  </td>
                  <td>
                    <div>{formatDate(ticket.created_at)}</div>
                    {ticket.closed_at ? (
                      <div className="muted">Closed: {formatDate(ticket.closed_at)}</div>
                    ) : null}
                  </td>
                  <td>
                    {ticket.transcript_markdown ? (
                      <div style={{ display: "grid", gap: "6px" }}>
                        <a
                          className="button button-secondary"
                          href={`/api/tickets/${ticket.id}/transcript`}
                          style={{ fontSize: "12px", padding: "6px 10px" }}
                        >
                          Download .md
                        </a>
                        <details>
                          <summary>View Transcript</summary>
                          <pre style={{ maxWidth: "420px", overflowX: "auto", whiteSpace: "pre-wrap" }}>
                            {ticket.transcript_markdown}
                          </pre>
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
