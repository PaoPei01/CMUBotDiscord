import Link from "next/link";

import { requireAdmin } from "./lib/auth";
import { getAdminDatabase } from "./lib/database";
import { getServerPrefs } from "./lib/prefs";
import { listTickets, listVerifications } from "./lib/verificationDb";

export default async function DashboardPage() {
  requireAdmin();
  const { t } = getServerPrefs();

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
          <h1>{t.dashboard.title}</h1>
          <p className="muted">{t.dashboard.subtitle}</p>
        </div>
        <div className="header-list">
          <Link className="button" href="/faq/new">
            {t.dashboard.newFaq}
          </Link>
          <Link className="button button-secondary" href="/settings">
            {t.dashboard.settingsBtn}
          </Link>
        </div>
      </div>

      <section className="stat-grid">
        <Link className="panel stat-card" href="/faq">
          <div className="stat-label">{t.dashboard.activeFaqsLabel}</div>
          <div className="stat-value">{activeFaqs.length}</div>
          <div className="muted">{t.dashboard.activeFaqsDesc}</div>
        </Link>

        <Link className="panel stat-card" href="/verifications?status=pending">
          <div className="stat-label">{t.dashboard.pendingVerificationsLabel}</div>
          <div className="stat-value">{pendingVerifications.length}</div>
          <div className="muted">
            {t.dashboard.approvedDekCmu}: {approvedCmu} →
          </div>
        </Link>

        <Link className="panel stat-card" href="/tickets">
          <div className="stat-label">{t.dashboard.openTicketsLabel}</div>
          <div className="stat-value">{openTickets.length}</div>
          <div className="muted">
            {t.dashboard.totalTickets}: {tickets.length} →
          </div>
        </Link>

        <Link className="panel stat-card" href="/logs">
          <div className="stat-label">{t.dashboard.unansweredLabel}</div>
          <div className="stat-value">{unansweredLogs.length}</div>
          <div className="muted">
            {t.dashboard.totalLogs}: {logs.length} →
          </div>
        </Link>
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>{t.dashboard.quickNavTitle}</h2>
        </div>
        <div className="actions" style={{ marginTop: 0 }}>
          <Link className="button button-secondary" href="/faq">
            {t.dashboard.quickFaqs} ({activeFaqs.length})
          </Link>
          <Link className="button button-secondary" href="/import">
            {t.dashboard.quickImport}
          </Link>
          <Link className="button button-secondary" href="/drafts">
            {t.dashboard.quickDrafts}
          </Link>
          <Link className="button button-secondary" href="/verifications">
            {t.dashboard.quickVerifications} ({verifications.length})
          </Link>
          <Link className="button button-secondary" href="/tickets">
            {t.dashboard.quickTickets} ({tickets.length})
          </Link>
          <Link className="button button-secondary" href="/logs">
            {t.dashboard.quickLogs} ({logs.length})
          </Link>
          <Link className="button button-secondary" href="/missing">
            {t.dashboard.quickMissing}
          </Link>
          <Link className="button button-secondary" href="/settings">
            {t.dashboard.quickSettings}
          </Link>
        </div>
      </section>
    </main>
  );
}
