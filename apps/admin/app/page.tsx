import Link from "next/link";

import { requireAdminSession } from "./lib/auth";
import { getAdminDatabase } from "./lib/database";
import { getServerPrefs } from "./lib/prefs";
import { listCommunityFeedback, listTickets, listVerifications } from "./lib/verificationDb";

type HealthSnapshot = {
  gateway: {
    botReady: boolean;
    memoryMb: number | null;
    ok: boolean;
    uptimeSeconds: number | null;
  };
  workerOk: boolean;
};

async function fetchHealthSnapshot(): Promise<HealthSnapshot> {
  const [workerRes, gatewayRes] = await Promise.allSettled([
    fetch("https://campus-discord-qa-bot.paopei2706.workers.dev/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(2500)
    }),
    fetch("https://cmu-bot-gateway.onrender.com/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(2500)
    })
  ]);

  let workerOk = false;
  if (workerRes.status === "fulfilled" && workerRes.value.ok) {
    workerOk = true;
  }

  let gateway: HealthSnapshot["gateway"] = {
    botReady: false,
    memoryMb: null,
    ok: false,
    uptimeSeconds: null
  };
  if (gatewayRes.status === "fulfilled" && gatewayRes.value.ok) {
    try {
      const data = (await gatewayRes.value.json()) as {
        botReady?: boolean;
        memoryMb?: number;
        ok?: boolean;
        uptimeSeconds?: number;
      };
      gateway = {
        botReady: Boolean(data.botReady),
        memoryMb: typeof data.memoryMb === "number" ? data.memoryMb : null,
        ok: Boolean(data.ok),
        uptimeSeconds: typeof data.uptimeSeconds === "number" ? data.uptimeSeconds : null
      };
    } catch {
      gateway = { botReady: false, memoryMb: null, ok: false, uptimeSeconds: null };
    }
  }

  return { gateway, workerOk };
}

function formatUptime(seconds: number | null, isTh: boolean): string {
  if (seconds === null || seconds < 0) {
    return "-";
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) {
    return isTh ? `${h} ชม. ${m} นาที` : `${h}h ${m}m`;
  }
  return isTh ? `${m} นาที` : `${m}m`;
}

export default async function DashboardPage() {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";

  const database = getAdminDatabase();
  const dbStart = Date.now();
  const [activeFaqs, logs, reviewQueue, verifications, tickets, feedbackResult, health] =
    await Promise.all([
      database.listFaqs({ status: "active" }),
      database.listQuestionLogs(),
      database.listQuestionReviewItems(),
      listVerifications(200),
      listTickets(100),
      listCommunityFeedback(100),
      fetchHealthSnapshot()
    ]);
  const dbLatencyMs = Math.max(1, Date.now() - dbStart);

  const pendingVerifications = verifications.filter((row) => row.status === "pending");
  const approvedCmu = verifications.filter(
    (row) => row.status === "approved" && row.user_type === "dek_cmu"
  ).length;
  const openTickets = tickets.filter((ticket) => ticket.status === "open");
  const unansweredLogs = logs.filter((log) => !log.matched_faq_id);
  const newFeedbackCount = feedbackResult.items.filter((item) => item.status === "new").length;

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
          <Link className="button button-secondary" href="/bot-chat">
            {isTh ? "แชทในนามบอท" : "Bot Chat"}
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

        <Link className="panel stat-card" href="/reviews">
          <div className="stat-label">{isTh ? "คิวรอตรวจ (Reviews)" : "Pending Reviews"}</div>
          <div className="stat-value">{reviewQueue.length}</div>
          <div className="muted">
            {isTh
              ? `ยังตอบไม่ได้: ${unansweredLogs.length} · ทั้งหมด: ${logs.length} →`
              : `Unanswered: ${unansweredLogs.length} · Logs: ${logs.length} →`}
          </div>
        </Link>
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>{isTh ? "สถานะระบบสด (Live System Health)" : "Live System Health"}</h2>
        </div>
        <div className="header-list" style={{ gap: 12, flexWrap: "wrap" }}>
          <div className="header-chip">
            <span aria-hidden="true">{health.workerOk ? "🟢" : "🔴"}</span>{" "}
            Cloudflare Worker:{" "}
            <strong>
              {health.workerOk
                ? isTh
                  ? "ออนไลน์"
                  : "Online"
                : isTh
                  ? "ออฟไลน์"
                  : "Offline"}
            </strong>
          </div>
          <div className="header-chip">
            <span aria-hidden="true">{health.gateway.ok && health.gateway.botReady ? "🟢" : "🔴"}</span>{" "}
            Render Gateway:{" "}
            <strong>
              {health.gateway.ok && health.gateway.botReady
                ? isTh
                  ? "ออนไลน์"
                  : "Ready"
                : isTh
                  ? "ตรวจสอบ"
                  : "Check"}
            </strong>
            {health.gateway.memoryMb !== null ? ` · ${health.gateway.memoryMb} MB` : ""}
            {health.gateway.uptimeSeconds !== null
              ? ` · ${formatUptime(health.gateway.uptimeSeconds, isTh)}`
              : ""}
          </div>
          <div className="header-chip">
            <span aria-hidden="true">🟢</span> Supabase DB:{" "}
            <strong>{isTh ? "ออนไลน์" : "Online"}</strong> · {dbLatencyMs} ms
          </div>
        </div>
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>{t.dashboard.quickNavTitle}</h2>
        </div>
        <div className="actions" style={{ marginTop: 0 }}>
          <Link className="button button-secondary" href="/bot-chat">
            {isTh ? "แชทในนามบอท" : "Bot Chat"}
          </Link>
          <Link className="button button-secondary" href="/role-panels">
            {isTh ? "แผงรับยศ" : "Role Panels"}
          </Link>
          <Link className="button button-secondary" href="/partners">
            {isTh ? "พาร์ทเนอร์ & รีวิว" : "Partners & Reviews"}
          </Link>
          <Link className="button button-secondary" href="/calendar">
            {isTh ? "ปฏิทิน มช." : "Calendar"}
          </Link>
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
          <Link className="button button-secondary" href="/tickets?tab=feedback">
            {isTh ? "ฟีดแบคสมาชิก" : "Feedback"} ({newFeedbackCount} {isTh ? "ใหม่" : "new"})
          </Link>
          <Link className="button button-secondary" href="/logs">
            {t.dashboard.quickLogs} ({logs.length})
          </Link>
          <Link className="button button-secondary" href="/reviews">
            {t.nav.reviews}
          </Link>
          <Link className="button button-secondary" href="/settings">
            {t.dashboard.quickSettings}
          </Link>
        </div>
      </section>
    </main>
  );
}
