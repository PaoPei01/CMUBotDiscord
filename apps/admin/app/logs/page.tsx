import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";

export default async function LogsPage() {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const logs = await getAdminDatabase().listQuestionLogs();
  const answeredCount = logs.filter((log) => Boolean(log.matched_faq_id)).length;
  const notFoundCount = logs.length - answeredCount;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.logs.title}</h1>
          <p className="muted">{t.logs.subtitle}</p>
        </div>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>
            {t.logs.recentTitle} ({logs.length})
          </h2>
          <div className="header-list">
            <span className="header-chip">
              {t.logs.totalChip}: {logs.length}
            </span>
            <span className="header-chip">
              {t.logs.answeredChip}: {answeredCount}
            </span>
            <span className="header-chip">
              {t.logs.notFoundChip}: {notFoundCount}
            </span>
          </div>
        </div>

        {logs.length === 0 ? (
          <p className="muted">{t.logs.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.logs.colQuestion}</th>
                  <th>{t.logs.colMatchedFaq}</th>
                  <th>{t.logs.colConfidence}</th>
                  <th>{t.logs.colMethod}</th>
                  <th>{t.logs.colResponseMs}</th>
                  <th>{t.logs.colGuildId}</th>
                  <th>{t.logs.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.user_question}</td>
                    <td>{log.matched_faq?.question ?? "-"}</td>
                    <td>{log.confidence ?? "-"}</td>
                    <td>{log.method ?? "-"}</td>
                    <td>{log.response_time_ms ?? "-"}</td>
                    <td>
                      <code>{log.discord_guild_id ?? "-"}</code>
                    </td>
                    <td>{new Date(log.created_at).toLocaleString(locale)}</td>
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
