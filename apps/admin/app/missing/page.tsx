import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { formatSearchMethod } from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";

const PAGE_SIZE = 20;

export default async function MissingPage({
  searchParams
}: {
  searchParams?: { page?: string; q?: string; reason?: string };
}) {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";
  const locale = isTh ? "th-TH" : "en-US";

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

  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const reasonFilter = (searchParams?.reason ?? "").trim();
  const allReviewItems = await getAdminDatabase().listQuestionReviewItems();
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

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.missing.title}</h1>
          <p className="muted">{t.missing.subtitle}</p>
        </div>
        <Link className="button" href="/faq/new">
          {t.faq.newFaq}
        </Link>
      </div>
      <form className="panel filters" style={{ marginBottom: 16 }}>
        <label className="field">
          {t.common.search}
          <input
            defaultValue={searchParams?.q ?? ""}
            name="q"
            placeholder={isTh ? "ค้นหาคำถามที่บอทตอบไม่ได้..." : "Search unanswered questions..."}
          />
        </label>
        <label className="field">
          {t.missing.colReason}
          <select defaultValue={reasonFilter} name="reason">
            <option value="">{t.common.allStatuses}</option>
            <option value="unanswered">{reasonLabels.unanswered}</option>
            <option value="low_confidence">{reasonLabels.low_confidence}</option>
            <option value="negative_feedback">{reasonLabels.negative_feedback}</option>
          </select>
        </label>
        <div className="actions">
          <button className="button" type="submit">
            {t.common.filter}
          </button>
          <Link className="button button-secondary" href="/missing">
            {t.common.reset}
          </Link>
        </div>
      </form>
      <div className="panel">
        {pageItems.length === 0 ? (
          <p className="muted">{t.missing.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.missing.colReason}</th>
                  <th>{t.missing.colQuestion}</th>
                  <th>{t.missing.colMatchedFaq}</th>
                  <th>{t.missing.colMethod}</th>
                  <th>{t.missing.colSuggestedAction}</th>
                  <th>{t.missing.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item) => {
                  const actionHref =
                    item.suggested_action === "add_faq"
                      ? "/faq/new"
                      : item.matched_faq?.id
                        ? `/faq/${item.matched_faq.id}/edit`
                        : "/reviews";

                  return (
                    <tr key={item.id}>
                      <td>
                        <span className={`status status-${item.reason.replace("_", "-")}`}>
                          {reasonLabels[item.reason]}
                        </span>
                      </td>
                      <td>{item.user_question}</td>
                      <td>{item.matched_faq?.question ?? "-"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div>{formatSearchMethod(item.method, lang)}</div>
                        {item.confidence !== null && item.confidence !== undefined ? (
                          <div className="sub-meta">{item.confidence}%</div>
                        ) : null}
                      </td>
                      <td>
                        <Link className="button button-secondary button-sm" href={actionHref}>
                          {actionLabels[item.suggested_action]} →
                        </Link>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {new Date(item.created_at).toLocaleString(locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          basePath="/missing"
          currentPage={currentPage}
          lang={lang}
          pageSize={PAGE_SIZE}
          query={{ q: searchParams?.q, reason: searchParams?.reason }}
          totalItems={reviewItems.length}
        />
      </div>
    </main>
  );
}
