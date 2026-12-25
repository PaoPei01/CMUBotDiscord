import Link from "next/link";

import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";
import { markSourceReviewedAction } from "./actions";

function formatDate(value: string | null, locale: string): string {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleDateString(locale);
}

export default async function FreshnessPage({
  searchParams
}: {
  searchParams?: { success?: string };
}) {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const reasonLabels = {
    expired: t.freshness.reasonExpired,
    expiring_soon: t.freshness.reasonExpiringSoon,
    stale_source: t.freshness.reasonStaleSource
  };

  const successMessages: Record<string, string> = {
    "source-reviewed": t.freshness.successReviewed
  };

  const items = await getAdminDatabase().listFreshnessItems();
  const success = searchParams?.success ? successMessages[searchParams.success] : null;

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.freshness.title}</h1>
          <p className="muted">{t.freshness.subtitle}</p>
        </div>
      </div>
      {success ? <div className="message message-success">{success}</div> : null}
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>{t.freshness.queueTitle}</h2>
            <p className="muted">{t.freshness.queueSub}</p>
          </div>
          <span className="header-chip">
            {items.length} {t.freshness.flaggedChip}
          </span>
        </div>
        {items.length === 0 ? (
          <p className="muted">{t.freshness.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.freshness.colReason}</th>
                  <th>{t.freshness.colQuestion}</th>
                  <th>{t.freshness.colCategory}</th>
                  <th>{t.freshness.colSource}</th>
                  <th>{t.freshness.colLastVerified}</th>
                  <th>{t.freshness.colValidFrom}</th>
                  <th>{t.freshness.colValidUntil}</th>
                  <th>{t.freshness.colStatus}</th>
                  <th>{t.freshness.colPriority}</th>
                  <th>{t.freshness.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="header-list">
                        {item.freshness_reasons.map((reason) => (
                          <span className={`status status-${reason.replace("_", "-")}`} key={reason}>
                            {reasonLabels[reason]}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>{item.question}</td>
                    <td>{item.category}</td>
                    <td>
                      {item.source?.url ? (
                        <a href={item.source.url} rel="noreferrer" target="_blank">
                          {item.source.name}
                        </a>
                      ) : (
                        item.source?.name ?? t.common.noSource
                      )}
                    </td>
                    <td>{formatDate(item.source?.last_verified_at ?? null, locale)}</td>
                    <td>{formatDate(item.valid_from, locale)}</td>
                    <td>{formatDate(item.valid_until, locale)}</td>
                    <td>
                      <span className={`status status-${item.status}`}>{item.status}</span>
                    </td>
                    <td>{item.priority}</td>
                    <td>
                      <div className="review-actions">
                        <Link className="button button-secondary" href={`/faq/${item.id}/edit`}>
                          {t.common.editFaq}
                        </Link>
                        {item.source?.id ? (
                          <form action={markSourceReviewedAction}>
                            <input name="sourceId" type="hidden" value={item.source.id} />
                            <button className="button button-secondary" type="submit">
                              {t.freshness.markReviewedBtn}
                            </button>
                          </form>
                        ) : null}
                      </div>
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
