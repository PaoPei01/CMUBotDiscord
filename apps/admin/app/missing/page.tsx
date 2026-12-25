import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";

export default async function MissingPage() {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const reasonLabels = {
    low_confidence: t.missing.reasonLowConfidence,
    negative_feedback: t.missing.reasonNegativeFeedback,
    unanswered: t.missing.reasonUnanswered
  };

  const actionLabels = {
    add_alias: t.missing.actionAddAlias,
    add_faq: t.missing.actionAddFaq,
    add_keyword: t.missing.actionAddKeyword,
    review_faq: t.missing.actionReviewFaq
  };

  const reviewItems = await getAdminDatabase().listQuestionReviewItems();

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.missing.title}</h1>
          <p className="muted">{t.missing.subtitle}</p>
        </div>
      </div>
      <div className="panel">
        {reviewItems.length === 0 ? (
          <p className="muted">{t.missing.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.missing.colReason}</th>
                  <th>{t.missing.colQuestion}</th>
                  <th>{t.missing.colMatchedFaq}</th>
                  <th>{t.missing.colConfidence}</th>
                  <th>{t.missing.colMethod}</th>
                  <th>{t.missing.colSuggestedAction}</th>
                  <th>{t.missing.colCreated}</th>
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
                    <td>{actionLabels[item.suggested_action]}</td>
                    <td>{new Date(item.created_at).toLocaleString(locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
