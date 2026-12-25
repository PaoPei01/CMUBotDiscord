import Link from "next/link";

import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";
import { bulkApproveDraftsAction, bulkRejectDraftsAction } from "./actions";

export default async function DraftsPage({
  searchParams
}: {
  searchParams: { count?: string; status?: string; success?: string };
}) {
  requireAdmin();
  const { t } = getServerPrefs();

  const status =
    searchParams.status === "approved" ||
    searchParams.status === "rejected" ||
    searchParams.status === "duplicate" ||
    searchParams.status === "pending"
      ? searchParams.status
      : undefined;
  const database = getAdminDatabase();
  const drafts = await database.listDrafts(status);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.drafts.title}</h1>
          <p className="muted">{t.drafts.subtitle}</p>
        </div>
        <Link className="button button-secondary" href="/import">
          {t.drafts.importBtn}
        </Link>
      </div>
      {searchParams.success ? (
        <div className="message message-success">
          {searchParams.success} {searchParams.count ? `(${searchParams.count})` : ""}
        </div>
      ) : null}
      <form action={bulkApproveDraftsAction} className="panel">
        <div className="actions actions-tight">
          <button className="button" type="submit">
            {t.drafts.bulkApprove}
          </button>
          <button
            className="button button-secondary"
            formAction={bulkRejectDraftsAction}
            type="submit"
          >
            {t.drafts.bulkReject}
          </button>
        </div>
        {drafts.length === 0 ? (
          <p className="muted">{t.drafts.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.drafts.colSelect}</th>
                  <th>{t.drafts.colQuestion}</th>
                  <th>{t.drafts.colCategory}</th>
                  <th>{t.drafts.colStatus}</th>
                  <th>{t.drafts.colSource}</th>
                  <th>{t.drafts.colConfidence}</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((draft) => (
                  <tr key={draft.id}>
                    <td>
                      <input
                        disabled={draft.status !== "pending"}
                        name="draftId"
                        type="checkbox"
                        value={draft.id}
                      />
                    </td>
                    <td>
                      <Link href={`/drafts/${draft.id}`}>{draft.question}</Link>
                      {draft.duplicate_confidence ? (
                        <div className="muted">
                          {t.drafts.duplicateLabel} {draft.duplicate_confidence}%
                        </div>
                      ) : null}
                    </td>
                    <td>{draft.category}</td>
                    <td>
                      <span className={`status status-${draft.status}`}>{draft.status}</span>
                    </td>
                    <td>{draft.knowledge_source.name}</td>
                    <td>{draft.confidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </form>
    </main>
  );
}
