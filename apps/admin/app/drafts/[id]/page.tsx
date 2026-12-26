import Link from "next/link";
import { notFound } from "next/navigation";

import { ConfirmSubmitButton } from "../../components/ConfirmSubmitButton";
import { requireAdminSession } from "../../lib/auth";
import { getAdminDatabase } from "../../lib/database";
import { formatFaqStatus } from "../../lib/labels";
import { getServerPrefs } from "../../lib/prefs";
import { approveDraftAction, editDraftAction, rejectDraftAction } from "../actions";

export default async function DraftDetailPage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams: { success?: string };
}) {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  const database = getAdminDatabase();
  const draft = await database.getDraft(params.id);

  if (!draft) {
    notFound();
  }

  const editAction = editDraftAction.bind(null, draft.id);
  const approveAction = approveDraftAction.bind(null, draft.id);
  const rejectAction = rejectDraftAction.bind(null, draft.id);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{isTh ? "ตรวจสอบฉบับร่าง FAQ" : "Review Draft"}</h1>
          <p className="muted">{draft.knowledge_source.name}</p>
        </div>
        <Link className="button button-secondary" href="/drafts">
          {isTh ? "← กลับหน้ารายการฉบับร่าง" : "← Back to Drafts"}
        </Link>
      </div>
      {searchParams.success ? (
        <div className="message message-success">{searchParams.success}</div>
      ) : null}
      <form action={editAction} className="panel form-grid">
        <label className="field">
          {isTh ? "หมวดหมู่" : "Category"}
          <input defaultValue={draft.category} name="category" required />
        </label>
        <label className="field">
          {isTh ? "ความมั่นใจ (%)" : "Confidence"}
          <input
            defaultValue={draft.confidence}
            max="100"
            min="0"
            name="confidence"
            type="number"
          />
        </label>
        <label className="field field-full">
          {isTh ? "คำถาม" : "Question"}
          <input defaultValue={draft.question} name="question" required />
        </label>
        <label className="field field-full">
          {isTh ? "คำตอบ" : "Answer"}
          <textarea defaultValue={draft.answer} name="answer" required />
        </label>
        <label className="field field-full">
          {isTh ? "คีย์เวิร์ด (Keywords)" : "Keywords"}
          <textarea
            defaultValue={draft.keywords.map((keyword) => keyword.keyword).join("\n")}
            name="keywords"
          />
        </label>
        <div className="field">
          <span className="muted">{isTh ? "สถานะ" : "Status"}</span>
          <div>
            <span className={`status status-${draft.status}`}>
              {formatFaqStatus(draft.status, lang)}
            </span>
          </div>
        </div>
        <div className="field">
          <span className="muted">
            {isTh ? "โอกาสซ้ำกับ FAQ เดิม:" : "Duplicate confidence:"}{" "}
            <strong>{draft.duplicate_confidence ?? 0}%</strong>
          </span>
        </div>
        <div className="actions field-full">
          <button className="button button-secondary" type="submit">
            {isTh ? "บันทึกการแก้ไข" : "Save edit"}
          </button>
          <button
            className="button"
            disabled={draft.status !== "pending"}
            formAction={approveAction}
            type="submit"
          >
            {isTh ? "อนุมัติเผยแพร่" : "Approve"}
          </button>
          <ConfirmSubmitButton
            className="button button-danger"
            confirmMessage={
              isTh
                ? "ยืนยันปฏิเสธฉบับร่างนี้? รายการจะถูกเก็บเป็นสถานะปฏิเสธ"
                : "Reject this draft FAQ?"
            }
            disabled={draft.status === "approved" || draft.status === "rejected"}
            formAction={rejectAction}
          >
            {isTh ? "ปฏิเสธฉบับร่าง" : "Reject"}
          </ConfirmSubmitButton>
        </div>
      </form>
    </main>
  );
}
