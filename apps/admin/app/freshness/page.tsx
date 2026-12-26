import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { formatBangkokDate } from "../lib/dateFormat";
import { getAdminDatabase } from "../lib/database";
import { formatFaqStatus, formatPriority } from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";
import { markSourceReviewedAction } from "./actions";

const PAGE_SIZE = 20;

function formatDate(value: string | null, lang: "th" | "en"): string {
  return formatBangkokDate(value, lang);
}

export default async function FreshnessPage({
  searchParams
}: {
  searchParams?: { page?: string; success?: string };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();

  const reasonLabels = {
    expired: t.freshness.reasonExpired,
    expiring_soon: t.freshness.reasonExpiringSoon,
    stale_source: t.freshness.reasonStaleSource
  };

  const successMessages: Record<string, string> = {
    "source-reviewed": t.freshness.successReviewed
  };

  const items = await getAdminDatabase().listFreshnessItems();
  const currentPage = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const pageItems = items.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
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
        {pageItems.length === 0 ? (
          <p className="muted">{t.freshness.empty}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>
                    {t.freshness.colReason} / {t.freshness.colStatus}
                  </th>
                  <th>
                    {t.freshness.colQuestion} / {t.freshness.colCategory}
                  </th>
                  <th>
                    {t.freshness.colSource} / {t.freshness.colLastVerified}
                  </th>
                  <th>{t.freshness.colValidUntil}</th>
                  <th>{t.freshness.colPriority}</th>
                  <th>{t.freshness.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="header-list">
                        {item.freshness_reasons.map((reason) => (
                          <span className={`status status-${reason.replace("_", "-")}`} key={reason}>
                            {reasonLabels[reason]}
                          </span>
                        ))}
                      </div>
                      <div className="sub-meta">{formatFaqStatus(item.status, lang)}</div>
                    </td>
                    <td>
                      <div>{item.question}</div>
                      <div className="sub-meta">{item.category}</div>
                    </td>
                    <td>
                      <div>
                        {(() => {
                          const safeUrl =
                            item.source?.url && /^https?:\/\//iu.test(item.source.url.trim())
                              ? item.source.url.trim()
                              : null;
                          return safeUrl ? (
                            <a href={safeUrl} rel="noreferrer" target="_blank">
                              {item.source!.name}
                            </a>
                          ) : (
                            item.source?.name ?? t.common.noSource
                          );
                        })()}
                      </div>
                      <div className="sub-meta">
                        {t.freshness.colLastVerified}:{" "}
                        {formatDate(item.source?.last_verified_at ?? null, lang)}
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {formatDate(item.valid_until, lang)}
                    </td>
                    <td>{formatPriority(item.priority, lang)}</td>
                    <td>
                      <div className="header-list">
                        <Link className="button button-secondary button-sm" href={`/faq/${item.id}/edit`}>
                          {t.common.editFaq}
                        </Link>
                        {item.source?.id ? (
                          <form action={markSourceReviewedAction}>
                            <input name="sourceId" type="hidden" value={item.source.id} />
                            <button className="button button-secondary button-sm" type="submit">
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

        <Pagination
          basePath="/freshness"
          currentPage={currentPage}
          lang={lang}
          pageSize={PAGE_SIZE}
          totalItems={items.length}
        />
      </section>
    </main>
  );
}
