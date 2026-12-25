import Link from "next/link";

import { requireAdmin } from "./lib/auth";
import { getAdminDatabase } from "./lib/database";
import { listTickets, listVerifications } from "./lib/verificationDb";

export default async function DashboardPage() {
  requireAdmin();

  const database = getAdminDatabase();
  const [activeFaqs, logs, verifications, tickets] = await Promise.all([
    database.listFaqs({ status: "active" }),
    database.listQuestionLogs(),
    listVerifications(200),
    listTickets(100)
  ]);

  const pendingVerifications = verifications.filter((row) => row.status === "pending");
  const approvedCmu = verifications.filter(
    (row) => row.status === "approved" && row.user_type === "dek_cmu"
  ).length;
  const openTickets = tickets.filter((ticket) => ticket.status === "open");
  const unansweredLogs = logs.filter((log) => !log.matched_faq_id);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>Hello CMU Admin Dashboard</h1>
          <p className="muted">
            Overview of verified FAQs, automated member verifications, support tickets, and Q&amp;A
            logs.
          </p>
        </div>
        <div className="header-list">
          <Link className="button" href="/faq/new">
            + New FAQ
          </Link>
          <Link className="button button-secondary" href="/settings">
            Settings
          </Link>
        </div>
      </div>

      <section className="stat-grid">
        <Link className="panel stat-card" href="/faq">
          <div className="stat-label">Active FAQs</div>
          <div className="stat-value">{activeFaqs.length}</div>
          <div className="muted">Manage Q&amp;A &amp; sync embeddings →</div>
        </Link>

        <Link className="panel stat-card" href="/verifications?status=pending">
          <div className="stat-label">Pending Verifications</div>
          <div className="stat-value">{pendingVerifications.length}</div>
          <div className="muted">Approved Dek CMU: {approvedCmu} →</div>
        </Link>

        <Link className="panel stat-card" href="/tickets">
          <div className="stat-label">Open Tickets</div>
          <div className="stat-value">{openTickets.length}</div>
          <div className="muted">Total tickets: {tickets.length} →</div>
        </Link>

        <Link className="panel stat-card" href="/logs">
          <div className="stat-label">Unanswered Questions</div>
          <div className="stat-value">{unansweredLogs.length}</div>
          <div className="muted">Total recent logs: {logs.length} →</div>
        </Link>
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>Quick Navigation</h2>
        </div>
        <div className="actions" style={{ flexWrap: "wrap", marginTop: 0 }}>
          <Link className="button button-secondary" href="/faq">
            FAQs ({activeFaqs.length})
          </Link>
          <Link className="button button-secondary" href="/import">
            Import CSV/PDF
          </Link>
          <Link className="button button-secondary" href="/drafts">
            Drafts
          </Link>
          <Link className="button button-secondary" href="/verifications">
            Verifications ({verifications.length})
          </Link>
          <Link className="button button-secondary" href="/tickets">
            Tickets ({tickets.length})
          </Link>
          <Link className="button button-secondary" href="/logs">
            Question Logs ({logs.length})
          </Link>
          <Link className="button button-secondary" href="/missing">
            Missing Answers
          </Link>
          <Link className="button button-secondary" href="/settings">
            Guild &amp; Year Settings
          </Link>
        </div>
      </section>
    </main>
  );
}
