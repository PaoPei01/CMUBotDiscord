import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { formatBangkokDateTime } from "../lib/dateFormat";
import { getAdminDatabase } from "../lib/database";
import { formatSearchMethod } from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";
import {
  addAliasFromQuestionAction,
  addKeywordFromQuestionAction,
  createDraftFromReviewAction,
  linkQuestionToFaqAction,
  markReviewedAction
} from "./actions";

const PAGE_SIZE = 10;

function formatDate(value: string, lang: "th" | "en"): string {
  return formatBangkokDateTime(value, lang);
}

function suggestedKeyword(question: string): string {
  const normalized = question.trim().replace(/\s+/gu, " ");
  const words = normalized.split(" ").filter((word) => word.length >= 2);
  if (words.length === 0) {
    return normalized.length <= 40 ? normalized : "";
  }
  return words
    .sort((left, right) => right.length - left.length)
    .slice(0, 3)
    .join(" ")
    .slice(0, 80);
}

export default async function ReviewsPage({
  searchParams
}: {
  searchParams?: { error?: string; page?: string; q?: string; reason?: string; success?: string };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";

  const reasonLabels = {
    low_confidence: t.reviews.reasonLowConfidence,
    negative_feedback: t.reviews.reasonFeedbackDown,
    unanswered: t.reviews.reasonUnanswered
  };

  const successMessages: Record<string, string> = {
    "alias-added": t.reviews.successAlias,
    "keyword-added": t.reviews.successKeyword,
    linked: t.reviews.successLinked,
    reviewed: t.reviews.successReviewed
  };

  const database = getAdminDatabase();
  const [allReviewItems, faqs, reviews, logs] = await Promise.all([
    database.listQuestionReviewItems(),
    database.listFaqs({ status: "active" }),
    database.listReviews(),
    database.listImportLogs()
  ]);

  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const reasonFilter = (searchParams?.reason ?? "").trim();
  const reviewItems = allReviewItems.filter((item) => {
    if (reasonFilter && item.reason !== reasonFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      item.user_question.toLowerCase().includes(query) ||
      (item.matched_faq?.question ?? "").toLowerCase().includes(query)
    );
  });

  const currentPage = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const pageItems = reviewItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const success = searchParams?.success ? successMessages[searchParams.success] : null;
  const error = searchParams?.error ? decodeURIComponent(searchParams.error) : null;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.reviews.title}</h1>
          <p className="muted">{t.reviews.subtitle}</p>
        </div>
      </div>
      {success ? <div className="message message-success">{success}</div> : null}
      {error ? <div className="message message-error">{error}</div> : null}

      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>{t.reviews.queueTitle}</h2>
            <p className="muted">{t.reviews.queueSub}</p>
          </div>
          <span className="header-chip">
            {reviewItems.length} {t.reviews.openChip}
          </span>
        </div>

        <form className="filters" style={{ marginBottom: 14 }}>
          <label className="field">
            {t.common.search}
            <input
              defaultValue={searchParams?.q ?? ""}
              name="q"
              placeholder={isTh ? "ค้นหาคำถามในคิวตรวจ..." : "Search review queue..."}
            />
          </label>
          <label className="field">
            {isTh ? "สาเหตุ" : "Reason"}
            <select defaultValue={reasonFilter} name="reason">
              <option value="">{isTh ? "ทุกสาเหตุ" : "All reasons"}</option>
              <option value="unanswered">{reasonLabels.unanswered}</option>
              <option value="low_confidence">{reasonLabels.low_confidence}</option>
              <option value="negative_feedback">{reasonLabels.negative_feedback}</option>
            </select>
          </label>
          <div className="actions">
            <button className="button" type="submit">
              {t.common.filter}
            </button>
            <Link className="button button-secondary" href="/reviews">
              {t.common.reset}
            </Link>
          </div>
        </form>

        {pageItems.length === 0 ? (
          <p className="muted">{t.reviews.emptyQueue}</p>
        ) : (
          <div className="card-list">
            {pageItems.map((item) => (
              <div className="domain-card" key={item.id}>
                <div className="domain-card-header">
                  <div style={{ minWidth: 0 }}>
                    <div className="header-list" style={{ marginBottom: 6 }}>
                      <span className={`status status-${item.reason.replace("_", "-")}`}>
                        {reasonLabels[item.reason]}
                      </span>
                      <span className="header-chip">
                        {formatSearchMethod(item.method, lang)}
                        {item.confidence !== null && item.confidence !== undefined
                          ? ` (${item.confidence}%)`
                          : ""}
                      </span>
                      <span className="sub-meta">{formatDate(item.created_at, lang)}</span>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{item.user_question}</div>
                    {item.matched_faq ? (
                      <div className="sub-meta">
                        {t.reviews.colMatchedFaq}: {item.matched_faq.question}
                      </div>
                    ) : null}
                  </div>
                  <div className="header-list">
                    <form action={createDraftFromReviewAction}>
                      <input name="questionLogId" type="hidden" value={item.question_log_id} />
                      <button className="button button-sm" type="submit">
                        {t.reviews.createDraftBtn}
                      </button>
                    </form>
                    <form action={markReviewedAction}>
                      <input name="questionLogId" type="hidden" value={item.question_log_id} />
                      <button className="button button-secondary button-sm" type="submit">
                        {t.reviews.markReviewedBtn}
                      </button>
                    </form>
                  </div>
                </div>

                <details className="review-details">
                  <summary>
                    {isTh
                      ? "เชื่อมโยง FAQ / เพิ่ม Alias / เพิ่มคีย์เวิร์ด"
                      : "Link FAQ / Add Alias / Add Keyword"}
                  </summary>
                  <div className="review-details-body">
                    <form action={linkQuestionToFaqAction} className="form-grid">
                      <input name="questionLogId" type="hidden" value={item.question_log_id} />
                      <label className="field">
                        {t.reviews.selectFaq}
                        <select defaultValue={item.matched_faq?.id ?? ""} name="faqId" required>
                          <option value="">{t.reviews.selectFaq}</option>
                          {faqs.map((faq) => (
                            <option key={faq.id} value={faq.id}>
                              {faq.question}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div>
                        <button className="button button-secondary button-sm" type="submit">
                          {t.reviews.linkBtn}
                        </button>
                      </div>
                    </form>

                    <form action={addAliasFromQuestionAction} className="form-grid">
                      <input name="questionLogId" type="hidden" value={item.question_log_id} />
                      <label className="field">
                        {t.reviews.selectFaq}
                        <select defaultValue={item.matched_faq?.id ?? ""} name="faqId" required>
                          <option value="">{t.reviews.selectFaq}</option>
                          {faqs.map((faq) => (
                            <option key={faq.id} value={faq.id}>
                              {faq.question}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        {t.reviews.aliasLabel}
                        <input
                          defaultValue={item.user_question}
                          maxLength={200}
                          minLength={2}
                          name="alias"
                          required
                          type="text"
                        />
                      </label>
                      <div>
                        <button className="button button-secondary button-sm" type="submit">
                          {t.reviews.saveAliasBtn}
                        </button>
                      </div>
                    </form>

                    <form action={addKeywordFromQuestionAction} className="form-grid">
                      <input name="questionLogId" type="hidden" value={item.question_log_id} />
                      <label className="field">
                        {t.reviews.selectFaq}
                        <select defaultValue={item.matched_faq?.id ?? ""} name="faqId" required>
                          <option value="">{t.reviews.selectFaq}</option>
                          {faqs.map((faq) => (
                            <option key={faq.id} value={faq.id}>
                              {faq.question}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        {t.reviews.keywordLabel}
                        <input
                          defaultValue={suggestedKeyword(item.user_question)}
                          maxLength={200}
                          minLength={2}
                          name="keyword"
                          placeholder={t.reviews.keywordPlaceholder}
                          required
                          type="text"
                        />
                      </label>
                      <div>
                        <button className="button button-secondary button-sm" type="submit">
                          {t.reviews.saveKeywordBtn}
                        </button>
                      </div>
                    </form>
                  </div>
                </details>
              </div>
            ))}
          </div>
        )}

        <Pagination
          basePath="/reviews"
          currentPage={currentPage}
          lang={lang}
          pageSize={PAGE_SIZE}
          query={{ q: searchParams?.q, reason: searchParams?.reason }}
          totalItems={reviewItems.length}
        />
      </section>

      <section className="panel section-gap">
        <details className="section-details">
          <summary>
            {t.reviews.historyTitle} ({reviews.length})
          </summary>
          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>{t.reviews.colAction}</th>
                  <th>{t.reviews.colDraft}</th>
                  <th>{t.reviews.colProdFaq}</th>
                  <th>{t.reviews.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {reviews.slice(0, 25).map((review) => (
                  <tr key={review.id}>
                    <td>{review.action}</td>
                    <td>{review.draft_faq?.question ?? review.draft_faq_id ?? "-"}</td>
                    <td>{review.production_faq_id ?? "-"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(review.created_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="panel section-gap">
        <details className="section-details">
          <summary>
            {t.reviews.importLogsTitle} ({logs.length})
          </summary>
          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>{t.reviews.colAction}</th>
                  <th>{t.reviews.colMessage}</th>
                  <th>{t.reviews.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td>{log.action}</td>
                    <td>{log.message}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(log.created_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </main>
  );
}
