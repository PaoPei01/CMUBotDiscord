"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { logoutAction } from "../login/actions";

const NAV_GROUPS: Array<{ items: Array<{ href: string; label: string }>; label: string }> = [
  {
    items: [{ href: "/", label: "Overview" }],
    label: "Home"
  },
  {
    items: [
      { href: "/faq", label: "FAQs" },
      { href: "/import", label: "Import" },
      { href: "/drafts", label: "Drafts" },
      { href: "/logs", label: "Logs" },
      { href: "/missing", label: "Missing" }
    ],
    label: "Knowledge"
  },
  {
    items: [
      { href: "/verifications", label: "Verifications" },
      { href: "/tickets", label: "Tickets" }
    ],
    label: "Community"
  },
  {
    items: [
      { href: "/insights", label: "Insights" },
      { href: "/freshness", label: "Freshness" },
      { href: "/reviews", label: "Reviews" },
      { href: "/settings", label: "Settings" }
    ],
    label: "System"
  }
];

export function AdminHeader() {
  const pathname = usePathname();
  const isLogin = pathname === "/login";

  return (
    <header className="app-header">
      <Link className="brand" href="/">
        <span aria-hidden="true" className="brand-dot" />
        Hello CMU Admin
      </Link>
      {isLogin ? null : (
        <div className="header-right">
          <nav aria-label="Admin navigation">
            {NAV_GROUPS.map((group, groupIndex) => (
              <div className="nav-group" key={group.label}>
                {groupIndex > 0 ? <span aria-hidden="true" className="nav-divider" /> : null}
                {group.items.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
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
              </div>
            ))}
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
