import Link from "next/link";

import { requireAdminSession } from "../lib/auth";
import { formatBangkokDateTime } from "../lib/dateFormat";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";

function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

function formatResponseTime(value: number | null, locale: string): string {
  if (value === null) {
    return "-";
  }

  return `${formatNumber(value, locale)} ms`;
}

export default async function InsightsPage() {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const insights = await getAdminDatabase().getQaInsights();
  const metrics = [
    { label: t.insights.metricTotal, value: formatNumber(insights.totalQuestions, locale) },
    { label: t.insights.metricAnswered, value: formatNumber(insights.answeredQuestions, locale) },
    { label: t.insights.metricNotFound, value: formatNumber(insights.notFoundQuestions, locale) },
    {
      label: t.insights.metricLowConfidence,
      value: formatNumber(insights.lowConfidenceQuestions, locale)
    },
    { label: t.insights.metricUp, value: formatNumber(insights.feedbackUpCount, locale) },
    { label: t.insights.metricDown, value: formatNumber(insights.feedbackDownCount, locale) },
    {
      label: t.insights.metricAvgResponse,
      value: formatResponseTime(insights.averageResponseTimeMs, locale)
    }
  ];

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.insights.title}</h1>
          <p className="muted">{t.insights.subtitle}</p>
        </div>
      </div>

      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>{t.insights.healthTitle}</h2>
            <p className="muted">
              {t.insights.sincePrefix} {formatBangkokDateTime(insights.since, lang)}
            </p>
          </div>
          <span className="header-chip">{t.insights.aggregateChip}</span>
        </div>
        <div className="metric-grid">
          {metrics.map((metric) => (
            <div className="metric-card" key={metric.label}>
              <div className="metric-label">{metric.label}</div>
              <div className="metric-value">{metric.value}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <div>
            <h2>{t.insights.unansweredTitle}</h2>
            <p className="muted">{t.insights.unansweredSub}</p>
          </div>
          <span className="header-chip">
            {insights.topUnansweredQuestions.length} {t.insights.rowsUnit}
          </span>
        </div>
        {insights.topUnansweredQuestions.length === 0 ? (
          <p className="muted">{t.insights.unansweredEmpty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.insights.colQuestion}</th>
                  <th>{t.insights.colCount}</th>
                </tr>
              </thead>
              <tbody>
                {insights.topUnansweredQuestions.map((item) => (
                  <tr key={item.question}>
                    <td>{item.question}</td>
                    <td>{formatNumber(item.count, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <div>
            <h2>{t.insights.matchedTitle}</h2>
            <p className="muted">{t.insights.matchedSub}</p>
          </div>
          <span className="header-chip">
            {insights.topMatchedFaqs.length} {t.insights.rowsUnit}
          </span>
        </div>
        {insights.topMatchedFaqs.length === 0 ? (
          <p className="muted">{t.insights.matchedEmpty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.insights.colFaq}</th>
                  <th>{t.insights.colMatches}</th>
                  <th>{t.insights.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {insights.topMatchedFaqs.map((item) => (
                  <tr key={item.faqId}>
                    <td>{item.question}</td>
                    <td>{formatNumber(item.count, locale)}</td>
                    <td>
                      <Link className="button button-secondary" href={`/faq/${item.faqId}/edit`}>
                        {t.common.editFaq}
                      </Link>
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
          <div>
            <h2>{t.insights.downVotedTitle}</h2>
            <p className="muted">{t.insights.downVotedSub}</p>
          </div>
          <span className="header-chip">
            {insights.mostDownVotedFaqs.length} {t.insights.rowsUnit}
          </span>
        </div>
        {insights.mostDownVotedFaqs.length === 0 ? (
          <p className="muted">{t.insights.downVotedEmpty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.insights.colFaq}</th>
                  <th>{t.insights.colDownVotes}</th>
                  <th>{t.insights.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {insights.mostDownVotedFaqs.map((item) => (
                  <tr key={item.faqId}>
                    <td>{item.question}</td>
                    <td>{formatNumber(item.downVotes, locale)}</td>
                    <td>
                      <Link className="button button-secondary" href={`/faq/${item.faqId}/edit`}>
                        {t.common.editFaq}
                      </Link>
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
