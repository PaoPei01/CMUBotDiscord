import { requireAdmin } from "../lib/auth";
import { listVerifications } from "../lib/verificationDb";
import { decideVerificationAction } from "./actions";

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

export default async function VerificationsPage({
  searchParams
}: {
  searchParams?: { error?: string; roleSync?: string; success?: string };
}) {
  requireAdmin();

  const rows = await listVerifications(100);
  const approvedCmu = rows.filter((r) => r.status === "approved" && r.user_type === "dek_cmu").length;
  const approvedOutsider = rows.filter(
    (r) => r.status === "approved" && r.user_type === "outsider"
  ).length;
  const pendingCount = rows.filter((r) => r.status === "pending").length;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>Verifications</h1>
          <p className="muted">
            Automated @cmu.ac.th OTP, Outsider auto-verification, and manual special-case review queue.
          </p>
        </div>
      </div>

      {searchParams?.success ? (
        <div
          className={`message ${
            searchParams.roleSync === "failed" ? "message-error" : "message-success"
          }`}
        >
          Verification status updated to <strong>{searchParams.success}</strong>.
          {searchParams.roleSync === "synced"
            ? " Discord roles were granted automatically."
            : null}
          {searchParams.roleSync === "skipped"
            ? " Note: Discord role sync skipped (set DISCORD_BOT_TOKEN on Vercel to enable auto-role granting)."
            : null}
          {searchParams.roleSync === "failed"
            ? " Warning: Discord role sync failed — please check bot token/role hierarchy."
            : null}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">Invalid verification action request.</div>
      ) : null}

      <section className="panel">
        <div className="section-heading">
          <h2>Summary (Latest 100)</h2>
          <div className="header-list">
            <span className="header-chip">Dek CMU: {approvedCmu}</span>
            <span className="header-chip">Outsider: {approvedOutsider}</span>
            <span className="header-chip">Pending Special: {pendingCount}</span>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="muted">No verification records yet.</p>
        ) : (
          <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Discord User ID</th>
                <th>Nickname</th>
                <th>Type</th>
                <th>Faculty</th>
                <th>Method</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Verified At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <code>{row.discord_user_id}</code>
                  </td>
                  <td>{row.nickname}</td>
                  <td>{row.user_type}</td>
                  <td>{row.faculty_code ?? "-"}</td>
                  <td>{row.method}</td>
                  <td>
                    <span className={`status status-${row.status}`}>{row.status}</span>
                  </td>
                  <td>{row.source_note ?? row.review_note ?? "-"}</td>
                  <td>{formatDate(row.verified_at)}</td>
                  <td>
                    {row.status === "pending" ? (
                      <div className="review-actions">
                        <form action={decideVerificationAction}>
                          <input name="id" type="hidden" value={row.id} />
                          <input name="decision" type="hidden" value="approved" />
                          <button className="button" type="submit">
                            Approve
                          </button>
                        </form>
                        <form action={decideVerificationAction}>
                          <input name="id" type="hidden" value={row.id} />
                          <input name="decision" type="hidden" value="rejected" />
                          <button className="button button-secondary" type="submit">
                            Reject
                          </button>
                        </form>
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
