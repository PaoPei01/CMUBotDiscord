import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";

export default async function LogsPage() {
  requireAdmin();

  const logs = await getAdminDatabase().listQuestionLogs();
  const answeredCount = logs.filter((log) => Boolean(log.matched_faq_id)).length;
  const notFoundCount = logs.length - answeredCount;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>Question Logs</h1>
          <p className="muted">Recent student questions asked via /ask and natural Q&amp;A.</p>
        </div>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>Recent Logs ({logs.length})</h2>
          <div className="header-list">
            <span className="header-chip">Total: {logs.length}</span>
            <span className="header-chip">Answered: {answeredCount}</span>
            <span className="header-chip">Not found: {notFoundCount}</span>
          </div>
        </div>

        {logs.length === 0 ? (
          <p className="muted">No question logs recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Matched FAQ</th>
                  <th>Confidence</th>
                  <th>Method</th>
                  <th>Response (ms)</th>
                  <th>Guild ID</th>
                  <th>Created</th>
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
                    <td>{new Date(log.created_at).toLocaleString()}</td>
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
