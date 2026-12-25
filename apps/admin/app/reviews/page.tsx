import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";
import {
  addAliasFromQuestionAction,
  addKeywordFromQuestionAction,
  createDraftFromReviewAction,
  linkQuestionToFaqAction,
  markReviewedAction
} from "./actions";

function formatDate(value: string, locale: string): string {
  return new Date(value).toLocaleString(locale);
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
  searchParams?: { error?: string; success?: string };
}) {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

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
  const [reviewItems, faqs, reviews, logs] = await Promise.all([
    database.listQuestionReviewItems(),
    database.listFaqs({ status: "active" }),
    database.listReviews(),
    database.listImportLogs()
  ]);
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
        {reviewItems.length === 0 ? (
          <p className="muted">{t.reviews.emptyQueue}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.reviews.colReason}</th>
                  <th>{t.reviews.colQuestion}</th>
                  <th>{t.reviews.colMatchedFaq}</th>
                  <th>{t.reviews.colConfidence}</th>
                  <th>{t.reviews.colMethod}</th>
                  <th>{t.reviews.colGuild}</th>
                  <th>{t.reviews.colCreated}</th>
                  <th>{t.reviews.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {reviewItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={`status status-${item.reason.replace("_", "-")}`}>
                        {reasonLabels[item.reason]}
                      </span>
                    </td>
                    <td>{item.user_question}</td>
                    <td>{item.matched_faq?.question ?? "-"}</td>
                    <td>{item.confidence ?? "-"}</td>
                    <td>{item.method ?? "-"}</td>
                    <td>{item.discord_guild_id ?? "-"}</td>
                    <td>{formatDate(item.created_at, locale)}</td>
                    <td>
                      <div className="review-actions">
                        <form action={markReviewedAction}>
                          <input
                            name="questionLogId"
                            type="hidden"
                            value={item.question_log_id}
                          />
                          <button className="button button-secondary" type="submit">
                            {t.reviews.markReviewedBtn}
                          </button>
                        </form>
                        <form action={createDraftFromReviewAction}>
                          <input
                            name="questionLogId"
                            type="hidden"
                            value={item.question_log_id}
                          />
                          <button className="button" type="submit">
                            {t.reviews.createDraftBtn}
                          </button>
                        </form>
                        <form action={linkQuestionToFaqAction} className="review-link-form">
                          <input
                            name="questionLogId"
                            type="hidden"
                            value={item.question_log_id}
                          />
                          <select
                            aria-label={t.reviews.selectFaq}
                            defaultValue={item.matched_faq?.id ?? ""}
                            name="faqId"
                            required
                          >
                            <option value="">{t.reviews.selectFaq}</option>
                            {faqs.map((faq) => (
                              <option key={faq.id} value={faq.id}>
                                {faq.question}
                              </option>
                            ))}
                          </select>
                          <button className="button button-secondary" type="submit">
                            {t.reviews.linkBtn}
                          </button>
                        </form>
                        <form action={addAliasFromQuestionAction} className="review-link-form">
                          <input
                            name="questionLogId"
                            type="hidden"
                            value={item.question_log_id}
                          />
                          <select
                            aria-label={t.reviews.selectFaq}
                            defaultValue={item.matched_faq?.id ?? ""}
                            name="faqId"
                            required
                          >
                            <option value="">{t.reviews.selectFaq}</option>
                            {faqs.map((faq) => (
                              <option key={faq.id} value={faq.id}>
                                {faq.question}
                              </option>
                            ))}
                          </select>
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
                          <button className="button button-secondary" type="submit">
                            {t.reviews.saveAliasBtn}
                          </button>
                        </form>
                        <form action={addKeywordFromQuestionAction} className="review-link-form">
                          <input
                            name="questionLogId"
                            type="hidden"
                            value={item.question_log_id}
                          />
                          <select
                            aria-label={t.reviews.selectFaq}
                            defaultValue={item.matched_faq?.id ?? ""}
                            name="faqId"
                            required
                          >
                            <option value="">{t.reviews.selectFaq}</option>
                            {faqs.map((faq) => (
                              <option key={faq.id} value={faq.id}>
                                {faq.question}
                              </option>
                            ))}
                          </select>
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
                          <button className="button button-secondary" type="submit">
                            {t.reviews.saveKeywordBtn}
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel section-gap">
        <h2>{t.reviews.historyTitle}</h2>
        <div className="table-wrap">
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
              {reviews.map((review) => (
                <tr key={review.id}>
                  <td>{review.action}</td>
                  <td>{review.draft_faq?.question ?? review.draft_faq_id ?? "n/a"}</td>
                  <td>{review.production_faq_id ?? "n/a"}</td>
                  <td>{formatDate(review.created_at, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel section-gap">
        <h2>{t.reviews.importLogsTitle}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.reviews.colAction}</th>
                <th>{t.reviews.colMessage}</th>
                <th>{t.reviews.colCreated}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{log.action}</td>
                  <td>{log.message}</td>
                  <td>{formatDate(log.created_at, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
