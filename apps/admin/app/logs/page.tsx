import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { formatBangkokDateTime } from "../lib/dateFormat";
import { getAdminDatabase } from "../lib/database";
import { formatSearchMethod } from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";

const PAGE_SIZE = 25;

export default async function LogsPage({
  searchParams
}: {
  searchParams?: { match?: string; page?: string; q?: string };
}) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();
  const isTh = lang === "th";

  const logs = await getAdminDatabase().listQuestionLogs();
  const answeredCount = logs.filter((log) => Boolean(log.matched_faq_id)).length;
  const notFoundCount = logs.length - answeredCount;

  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const matchFilter = searchParams?.match ?? "";
  const filtered = logs.filter((log) => {
    if (matchFilter === "answered" && !log.matched_faq_id) {
      return false;
    }
    if (matchFilter === "unanswered" && log.matched_faq_id) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      log.user_question.toLowerCase().includes(query) ||
      (log.matched_faq?.question ?? "").toLowerCase().includes(query)
    );
  });

  const currentPage = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const pageLogs = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.logs.title}</h1>
          <p className="muted">{t.logs.subtitle}</p>
        </div>
      </div>

      <form className="panel filters">
        <label className="field">
          {t.common.search}
          <input
            defaultValue={searchParams?.q ?? ""}
            name="q"
            placeholder={isTh ? "ค้นหาคำถามหรือ FAQ..." : "Search question or FAQ..."}
          />
        </label>
        <label className="field">
          {t.common.status}
          <select defaultValue={matchFilter} name="match">
            <option value="">{t.common.allStatuses}</option>
            <option value="answered">{t.logs.answeredChip}</option>
            <option value="unanswered">{t.logs.notFoundChip}</option>
          </select>
        </label>
        <div className="actions">
          <button className="button" type="submit">
            {t.common.filter}
          </button>
          <Link className="button button-secondary" href="/logs">
            {t.common.reset}
          </Link>
        </div>
      </form>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>
            {t.logs.recentTitle} ({filtered.length})
          </h2>
          <div className="header-list">
            <span className="header-chip">
              {t.logs.totalChip}: {logs.length}
            </span>
            <span className="header-chip">
              {t.logs.answeredChip}: {answeredCount}
            </span>
            <span className="header-chip">
              {t.logs.notFoundChip}: {notFoundCount}
            </span>
          </div>
        </div>

        {pageLogs.length === 0 ? (
          <p className="muted">{t.logs.empty}</p>
        ) : (
          <>
          <div className="table-wrap desktop-only-table">
            <table>
              <thead>
                <tr>
                  <th>{t.logs.colQuestion}</th>
                  <th>{t.logs.colMatchedFaq}</th>
                  <th>{t.logs.colMethod}</th>
                  <th>{t.logs.colResponseMs}</th>
                  <th>{t.logs.colCreated}</th>
                </tr>
              </thead>
              <tbody>
                {pageLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.user_question}</td>
                    <td>{log.matched_faq?.question ?? "-"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <div>{formatSearchMethod(log.method, lang)}</div>
                      {log.confidence !== null && log.confidence !== undefined ? (
                        <div className="sub-meta">{log.confidence}%</div>
                      ) : null}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{log.response_time_ms ?? "-"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {formatBangkokDateTime(log.created_at, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-only-cards card-list">
            {pageLogs.map((log) => (
              <article className="domain-card" key={`m-${log.id}`}>
                <div style={{ fontWeight: 600, fontSize: 14.5 }}>{log.user_question}</div>
                <div className="sub-meta" style={{ marginTop: 6 }}>
                  <strong>{t.logs.colMatchedFaq}:</strong> {log.matched_faq?.question ?? "-"}
                </div>
                <div className="header-list" style={{ marginTop: 8, gap: 6, flexWrap: "wrap" }}>
                  <span className="header-chip">
                    {formatSearchMethod(log.method, lang)}
                    {log.confidence !== null && log.confidence !== undefined ? ` (${log.confidence}%)` : ""}
                  </span>
                  <span className="header-chip" style={{ whiteSpace: "nowrap" }}>
                    {log.response_time_ms ?? "-"} ms
                  </span>
                </div>
                <div className="sub-meta" style={{ marginTop: 6 }}>
                  {formatBangkokDateTime(log.created_at, lang)}
                </div>
              </article>
            ))}
          </div>
          </>
        )}

        <Pagination
          basePath="/logs"
          currentPage={currentPage}
          lang={lang}
          pageSize={PAGE_SIZE}
          query={{ match: matchFilter || undefined, q: searchParams?.q }}
          totalItems={filtered.length}
        />
      </section>
    </main>
  );
}
