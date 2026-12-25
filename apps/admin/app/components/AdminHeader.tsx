"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { logoutAction } from "../login/actions";

const NAV_ITEMS = [
  { href: "/faq", label: "FAQs" },
  { href: "/faq/new", label: "New FAQ" },
  { href: "/import", label: "Import" },
  { href: "/drafts", label: "Drafts" },
  { href: "/reviews", label: "Reviews" },
  { href: "/insights", label: "Insights" },
  { href: "/freshness", label: "Freshness" },
  { href: "/verifications", label: "Verifications" },
  { href: "/tickets", label: "Tickets" },
  { href: "/settings", label: "Settings" },
  { href: "/logs", label: "Logs" },
  { href: "/missing", label: "Missing" }
];

export function AdminHeader() {
  const pathname = usePathname();
  const isLogin = pathname === "/login";

  return (
    <header className="app-header">
      <Link className="brand" href="/faq">
        Hello CMU Admin
      </Link>
      {isLogin ? null : (
        <div className="header-right">
          <nav>
            {NAV_ITEMS.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/faq" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  className={`nav-link${isActive ? " nav-link-active" : ""}`}
                  href={item.href}
                  key={item.href}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <form action={logoutAction}>
            <button className="button button-secondary logout-button" type="submit">
              Logout
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
