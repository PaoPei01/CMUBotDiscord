import Link from "next/link";

import type { AdminLang } from "../lib/i18n";

type PaginationProps = {
  basePath: string;
  currentPage: number;
  lang: AdminLang;
  query?: Record<string, string | undefined>;
  totalItems: number;
  pageSize: number;
};

function buildHref(
  basePath: string,
  page: number,
  query?: Record<string, string | undefined>
): string {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value && value.trim().length > 0) {
        params.set(key, value);
      }
    }
  }
  params.set("page", String(page));
  return `${basePath}?${params.toString()}`;
}

export function Pagination({
  basePath,
  currentPage,
  lang,
  pageSize,
  query,
  totalItems
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) {
    return null;
  }
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);

  return (
    <nav
      aria-label={lang === "th" ? "แบ่งหน้าข้อมูล" : "Pagination"}
      className="pagination"
    >
      <span className="muted">
        {lang === "th"
          ? `แสดง ${startItem}–${endItem} จาก ${totalItems}`
          : `Showing ${startItem}–${endItem} of ${totalItems}`}
      </span>
      <div className="pagination-controls">
        {safePage > 1 ? (
          <Link
            className="button button-secondary pagination-btn"
            href={buildHref(basePath, safePage - 1, query)}
          >
            ← {lang === "th" ? "ก่อนหน้า" : "Prev"}
          </Link>
        ) : (
          <span className="button button-secondary pagination-btn pagination-disabled">
            ← {lang === "th" ? "ก่อนหน้า" : "Prev"}
          </span>
        )}
        <span className="pagination-info">
          {safePage} / {totalPages}
        </span>
        {safePage < totalPages ? (
          <Link
            className="button button-secondary pagination-btn"
            href={buildHref(basePath, safePage + 1, query)}
          >
            {lang === "th" ? "ถัดไป" : "Next"} →
          </Link>
        ) : (
          <span className="button button-secondary pagination-btn pagination-disabled">
            {lang === "th" ? "ถัดไป" : "Next"} →
          </span>
        )}
      </div>
    </nav>
  );
}
