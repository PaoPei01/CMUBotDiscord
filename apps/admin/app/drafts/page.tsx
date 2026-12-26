import Link from "next/link";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { requireAdminSession } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { formatFaqStatus } from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";
import { bulkApproveDraftsAction, bulkRejectDraftsAction } from "./actions";

export default async function DraftsPage({
  searchParams
}: {
  searchParams: { count?: string; q?: string; status?: string; success?: string };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";

  const requestedStatus = searchParams.status ?? "pending";
  const statusFilter =
    requestedStatus === "approved" ||
    requestedStatus === "rejected" ||
    requestedStatus === "duplicate" ||
    requestedStatus === "pending"
      ? requestedStatus
      : undefined;

  const query = (searchParams.q ?? "").trim().toLowerCase();
  const database = getAdminDatabase();
  const allDrafts = await database.listDrafts(statusFilter);
  const drafts = query
    ? allDrafts.filter(
        (d) =>
          d.question.toLowerCase().includes(query) ||
          d.category.toLowerCase().includes(query) ||
          d.knowledge_source.name.toLowerCase().includes(query)
      )
    : allDrafts;

  const filterTabs: Array<{ id: string; label: string }> = [
    { id: "pending", label: isTh ? "รอตรวจ" : "Pending" },
    { id: "all", label: isTh ? "ทั้งหมด" : "All" },
    { id: "approved", label: isTh ? "อนุมัติแล้ว" : "Approved" },
    { id: "rejected", label: isTh ? "ปฏิเสธแล้ว" : "Rejected" },
    { id: "duplicate", label: isTh ? "ซ้ำกัน" : "Duplicate" }
  ];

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

      <nav aria-label={isTh ? "กรองสถานะฉบับร่าง" : "Filter draft status"} className="tabs-bar">
        {filterTabs.map((tab) => (
          <Link
            className={`tab-link${requestedStatus === tab.id ? " tab-link-active" : ""}`}
            href={`/drafts?status=${tab.id}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
            key={tab.id}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <form className="panel filters" style={{ marginBottom: 16 }}>
        <input name="status" type="hidden" value={requestedStatus} />
        <label className="field">
          {t.common.search}
          <input
            defaultValue={searchParams.q ?? ""}
            name="q"
            placeholder={isTh ? "ค้นหาคำถาม, หมวดหมู่ หรือแหล่งที่มา..." : "Search question, category, or source..."}
          />
        </label>
        <div className="actions">
          <button className="button" type="submit">
            {t.common.filter}
          </button>
          <Link className="button button-secondary" href={`/drafts?status=${requestedStatus}`}>
            {t.common.reset}
          </Link>
        </div>
      </form>

      <form action={bulkApproveDraftsAction} className="panel">
        {drafts.some((d) => d.status === "pending") ? (
          <div className="actions actions-tight">
            <button className="button button-sm" type="submit">
              {t.drafts.bulkApprove}
            </button>
            <ConfirmSubmitButton
              className="button button-danger button-sm"
              confirmMessage={
                isTh
                  ? "ยืนยันปฏิเสธฉบับร่างที่เลือกทั้งหมด?"
                  : "Reject all selected draft FAQs?"
              }
              formAction={bulkRejectDraftsAction}
            >
              {t.drafts.bulkReject}
            </ConfirmSubmitButton>
          </div>
        ) : (
          <div className="actions actions-tight">
            <button className="button button-sm" disabled type="submit">
              {t.drafts.bulkApprove}
            </button>
            <button className="button button-danger button-sm" disabled type="button">
              {t.drafts.bulkReject}
            </button>
          </div>
        )}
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
                        <div className="sub-meta">
                          {t.drafts.duplicateLabel} {draft.duplicate_confidence}%
                        </div>
                      ) : null}
                    </td>
                    <td>{draft.category}</td>
                    <td>
                      <span className={`status status-${draft.status}`}>
                        {formatFaqStatus(draft.status, lang)}
                      </span>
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
