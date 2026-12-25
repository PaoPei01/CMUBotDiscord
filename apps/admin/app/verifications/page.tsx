import Link from "next/link";

import { requireAdmin } from "../lib/auth";
import { getYearLevelLabel, YEAR_LEVEL_OPTIONS } from "../lib/yearLevels";
import { listFaculties, listVerifications } from "../lib/verificationDb";
import {
  bulkRevokeApprovedAction,
  decideVerificationAction,
  revokeVerificationAction
} from "./actions";

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

export default async function VerificationsPage({
  searchParams
}: {
  searchParams?: {
    count?: string;
    error?: string;
    q?: string;
    roleSync?: string;
    status?: string;
    success?: string;
  };
}) {
  requireAdmin();

  const [allRows, faculties] = await Promise.all([listVerifications(200), listFaculties()]);
  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const statusFilter = (searchParams?.status ?? "").trim().toLowerCase();

  const rows = allRows.filter((row) => {
    if (statusFilter && row.status !== statusFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      row.nickname.toLowerCase().includes(query) ||
      row.discord_user_id.toLowerCase().includes(query) ||
      (row.faculty_code ?? "").toLowerCase().includes(query)
    );
  });

  const approvedCmu = allRows.filter((r) => r.status === "approved" && r.user_type === "dek_cmu").length;
  const approvedOutsider = allRows.filter(
    (r) => r.status === "approved" && r.user_type === "outsider"
  ).length;
  const pendingCount = allRows.filter((r) => r.status === "pending").length;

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
          {searchParams.success === "bulk-revoked" ? (
            <>
              Bulk reset completed: <strong>{searchParams.count ?? "0"}</strong> approved
              verification(s) revoked, roles stripped, and email hashes cleared for re-verification.
            </>
          ) : (
            <>
              Verification status updated to <strong>{searchParams.success}</strong>.
              {searchParams.roleSync === "synced"
                ? searchParams.success === "revoked"
                  ? " Discord roles were revoked and email hash cleared for re-verification."
                  : " Discord roles were granted automatically."
                : null}
            </>
          )}
          {searchParams.roleSync === "skipped"
            ? " Note: Discord role sync skipped (check DISCORD_BOT_TOKEN on Vercel)."
            : null}
          {searchParams.roleSync === "failed"
            ? " Warning: Discord role sync failed — please check bot token/role hierarchy."
            : null}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">
          Invalid verification action request ({searchParams.error}).
        </div>
      ) : null}

      <form className="panel filters">
        <label className="field">
          Search
          <input
            defaultValue={searchParams?.q ?? ""}
            name="q"
            placeholder="Nickname, Discord ID, or Faculty code"
          />
        </label>
        <label className="field">
          Status
          <select defaultValue={searchParams?.status ?? ""} name="status">
            <option value="">All statuses</option>
            <option value="approved">approved</option>
            <option value="pending">pending</option>
            <option value="rejected">rejected</option>
          </select>
        </label>
        <div className="actions">
          <button className="button" type="submit">
            Filter
          </button>
          <Link className="button button-secondary" href="/verifications">
            Reset
          </Link>
        </div>
      </form>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>Summary (Showing {rows.length} of {allRows.length})</h2>
          <div className="header-list">
            <span className="header-chip">Dek CMU: {approvedCmu}</span>
            <span className="header-chip">Outsider: {approvedOutsider}</span>
            <span className="header-chip">Pending Special: {pendingCount}</span>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="muted">No verification records match your filter.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Discord User ID</th>
                  <th>Nickname</th>
                  <th>Type</th>
                  <th>Faculty</th>
                  <th>Year</th>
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
                    <td>{getYearLevelLabel(row.year_level)}</td>
                    <td>{row.method}</td>
                    <td>
                      <span className={`status status-${row.status}`}>{row.status}</span>
                    </td>
                    <td>{row.source_note ?? row.review_note ?? "-"}</td>
                    <td>{formatDate(row.verified_at)}</td>
                    <td>
                      {row.status === "pending" ? (
                        <div className="review-actions">
                          <form action={decideVerificationAction} className="faculty-inline-form">
                            <input name="id" type="hidden" value={row.id} />
                            <input name="decision" type="hidden" value="approved" />
                            <select
                              aria-label="Faculty"
                              defaultValue={row.faculty_code ?? ""}
                              name="facultyCode"
                            >
                              <option value="">No faculty</option>
                              {faculties.map((faculty) => (
                                <option key={faculty.code} value={faculty.code}>
                                  {faculty.code}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Year level"
                              defaultValue={row.year_level ?? ""}
                              name="yearLevel"
                            >
                              <option value="">No year</option>
                              {YEAR_LEVEL_OPTIONS.map((option) => (
                                <option key={option.code} value={option.code}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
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
                      ) : row.status === "approved" ? (
                        <form action={revokeVerificationAction}>
                          <input name="id" type="hidden" value={row.id} />
                          <button className="button button-secondary" type="submit">
                            Revoke
                          </button>
                        </form>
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

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>Bulk Reset Approved Verifications</h2>
        </div>
        <p className="muted">
          Revokes all currently approved records in the database ({approvedCmu + approvedOutsider}{" "}
          member(s)), removes Dek CMU / Outsider / Faculty / Year roles in Discord, adds the
          unverified role back, and clears email hashes + year levels so members can re-verify from
          scratch. For legacy members who were never recorded in this database, run{" "}
          <code>corepack pnpm reset:verifications -- --all</code> from CLI.
        </p>
        <form action={bulkRevokeApprovedAction} className="form-grid">
          <label>
            <input name="confirm_bulk_revoke" required type="checkbox" /> I confirm I want to revoke
            all approved verifications and strip their verification roles in Discord.
          </label>
          <div>
            <button className="button button-secondary" type="submit">
              Bulk Reset All Approved Verifications
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
