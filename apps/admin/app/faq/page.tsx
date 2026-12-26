import Link from "next/link";

import { Pagination } from "../components/Pagination";
import { requireAdminSession } from "../lib/auth";
import { formatBangkokDate, formatBangkokDateTime } from "../lib/dateFormat";
import { getAdminDatabase } from "../lib/database";
import { normalizeExternalUrl } from "../lib/forms";
import { formatFaqCategory, formatFaqStatus } from "../lib/labels";
import { getServerPrefs } from "../lib/prefs";
import { SyncEmbeddingsButton } from "./SyncEmbeddingsButton";

const PAGE_SIZE = 25;

type FAQPageProps = {
  searchParams: {
    category?: string;
    page?: string;
    q?: string;
    status?: "active" | "inactive";
  };
};

export default async function FAQPage({ searchParams }: FAQPageProps) {
  await requireAdminSession();
  const { lang, t } = getServerPrefs();

  const database = getAdminDatabase();
  const [faqs, categories] = await Promise.all([
    database.listFaqs({
      category: searchParams.category,
      query: searchParams.q,
      status: searchParams.status
    }),
    database.listCategories()
  ]);

  const currentPage = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);
  const pageFaqs = faqs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.faq.title}</h1>
          <p className="muted">{t.faq.subtitle}</p>
        </div>
        <div className="header-list" style={{ alignItems: "flex-start" }}>
          <SyncEmbeddingsButton lang={lang} />
          <Link className="button" href="/faq/new">
            {t.faq.newFaq}
          </Link>
        </div>
      </div>

      <form className="panel filters">
        <label className="field">
          {t.faq.searchLabel}
          <input
            defaultValue={searchParams.q}
            name="q"
            placeholder={t.faq.searchPlaceholder}
          />
        </label>
        <label className="field">
          {t.faq.colCategory}
          <select defaultValue={searchParams.category ?? ""} name="category">
            <option value="">{t.common.allCategories}</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {formatFaqCategory(category, lang)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t.common.status}
          <select defaultValue={searchParams.status ?? ""} name="status">
            <option value="">{t.common.allStatuses}</option>
            <option value="active">{t.faq.statusActive}</option>
            <option value="inactive">{t.faq.statusInactive}</option>
          </select>
        </label>
        <div className="actions">
          <button className="button" type="submit">
            {t.common.apply}
          </button>
          <Link className="button button-secondary" href="/faq">
            {t.common.reset}
          </Link>
        </div>
      </form>

      <div className="panel section-gap">
        {pageFaqs.length === 0 ? (
          <p className="muted">{t.faq.empty}</p>
        ) : (
          <>
          <div className="table-wrap desktop-only-table">
            <table>
              <thead>
                <tr>
                  <th>{t.faq.colCategory}</th>
                  <th>{t.faq.colQuestion}</th>
                  <th>{t.faq.colStatus}</th>
                  <th>{t.faq.colSource}</th>
                  <th>{t.faq.colUpdated}</th>
                  <th>{t.faq.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {pageFaqs.map((faq) => {
                  const safeUrl = normalizeExternalUrl(faq.source?.url);
                  return (
                  <tr key={faq.id}>
                    <td>{formatFaqCategory(faq.category, lang)}</td>
                    <td>{faq.question}</td>
                    <td>
                      <span className={`status status-${faq.status}`}>
                        {formatFaqStatus(faq.status, lang)}
                      </span>
                    </td>
                    <td>
                      {safeUrl ? (
                        <a href={safeUrl} rel="noreferrer" target="_blank">
                          {faq.source?.name ?? safeUrl}
                        </a>
                      ) : (
                        faq.source?.name ?? t.common.noSource
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {formatBangkokDateTime(faq.updated_at, lang)}
                    </td>
                    <td>
                      <Link className="button button-secondary button-sm" href={`/faq/${faq.id}/edit`}>
                        {t.common.edit}
                      </Link>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mobile-only-cards card-list">
            {pageFaqs.map((faq) => {
              const safeUrl = normalizeExternalUrl(faq.source?.url);
              return (
                <article className="domain-card" key={`m-${faq.id}`}>
                  <div className="domain-card-header">
                    <span className="header-chip">{formatFaqCategory(faq.category, lang)}</span>
                    <span className={`status status-${faq.status}`}>
                      {formatFaqStatus(faq.status, lang)}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 15, marginTop: 8 }}>{faq.question}</div>
                  <div className="sub-meta" style={{ marginTop: 6 }}>
                    {safeUrl ? (
                      <a href={safeUrl} rel="noreferrer" target="_blank">
                        {faq.source?.name ?? safeUrl}
                      </a>
                    ) : (
                      faq.source?.name ?? t.common.noSource
                    )}
                    {" · "}
                    {formatBangkokDate(faq.updated_at, lang)}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <Link className="button button-secondary button-sm" href={`/faq/${faq.id}/edit`}>
                      {t.common.edit}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          </>
        )}

        <Pagination
          basePath="/faq"
          currentPage={currentPage}
          lang={lang}
          pageSize={PAGE_SIZE}
          query={{
            category: searchParams.category,
            q: searchParams.q,
            status: searchParams.status
          }}
          totalItems={faqs.length}
        />
      </div>
    </main>
  );
}
