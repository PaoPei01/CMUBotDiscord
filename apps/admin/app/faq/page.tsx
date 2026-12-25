import Link from "next/link";

import { requireAdmin } from "../lib/auth";
import { getAdminDatabase } from "../lib/database";
import { getServerPrefs } from "../lib/prefs";
import { SyncEmbeddingsButton } from "./SyncEmbeddingsButton";

type FAQPageProps = {
  searchParams: {
    category?: string;
    q?: string;
    status?: "active" | "inactive";
  };
};

export default async function FAQPage({ searchParams }: FAQPageProps) {
  requireAdmin();
  const { lang, t } = getServerPrefs();
  const locale = lang === "th" ? "th-TH" : "en-US";

  const database = getAdminDatabase();
  const [faqs, categories] = await Promise.all([
    database.listFaqs({
      category: searchParams.category,
      query: searchParams.q,
      status: searchParams.status
    }),
    database.listCategories()
  ]);

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{t.faq.title}</h1>
          <p className="muted">{t.faq.subtitle}</p>
        </div>
        <div className="header-list" style={{ alignItems: "flex-start" }}>
          <SyncEmbeddingsButton />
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
                {category}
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
        {faqs.length === 0 ? (
          <p className="muted">{t.faq.empty}</p>
        ) : (
          <div className="table-wrap">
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
                {faqs.map((faq) => (
                  <tr key={faq.id}>
                    <td>{faq.category}</td>
                    <td>{faq.question}</td>
                    <td>
                      <span className={`status status-${faq.status}`}>
                        {faq.status === "active" ? t.faq.statusActive : t.faq.statusInactive}
                      </span>
                    </td>
                    <td>
                      {faq.source?.url ? (
                        <a href={faq.source.url} rel="noreferrer" target="_blank">
                          {faq.source.name}
                        </a>
                      ) : (
                        faq.source?.name ?? t.common.noSource
                      )}
                    </td>
                    <td>{new Date(faq.updated_at).toLocaleString(locale)}</td>
                    <td>
                      <Link href={`/faq/${faq.id}/edit`}>{t.common.edit}</Link>
                    </td>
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
