"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import {
  getDictionary,
  LANG_COOKIE,
  THEME_COOKIE,
  type AdminLang,
  type AdminTheme
} from "../lib/i18n";
import { logoutAction } from "../login/actions";
import { setLanguageAction } from "../lib/prefActions";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
}

type AdminIdentity = {
  name: string;
  provider: "discord" | "password";
};

type AdminHeaderProps = {
  adminIdentity?: AdminIdentity | null;
  initialLang: AdminLang;
  initialTheme: AdminTheme;
};

function formatIdentityLabel(identity: AdminIdentity, lang: AdminLang): string {
  if (identity.provider === "discord") {
    const clean = identity.name.startsWith("discord:")
      ? identity.name.slice("discord:".length)
      : identity.name;
    return `🟣 @${clean}`;
  }
  return lang === "th" ? "🔑 รหัสผ่านสำรอง" : "🔑 Backup Password";
}

export function AdminHeader({ adminIdentity, initialLang, initialTheme }: AdminHeaderProps) {
  const pathname = usePathname();
  const [lang, setLang] = useState<AdminLang>(initialLang);
  const [theme, setTheme] = useState<AdminTheme>(initialTheme);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setLang(initialLang);
  }, [initialLang]);

  useEffect(() => {
    setTheme(initialTheme);
  }, [initialTheme]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [drawerOpen]);

  const t = getDictionary(lang);
  const isLogin = pathname === "/login";

  async function handleLangChange(nextLang: AdminLang) {
    if (nextLang === lang) {
      return;
    }
    setLang(nextLang);
    writeCookie(LANG_COOKIE, nextLang);
    document.documentElement.lang = nextLang;
    try {
      await setLanguageAction(nextLang);
    } finally {
      window.location.reload();
    }
  }

  function handleThemeToggle() {
    const nextTheme: AdminTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    writeCookie(THEME_COOKIE, nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  }

  const navGroups: Array<{ items: Array<{ href: string; label: string }>; label: string }> = [
    {
      items: [{ href: "/", label: t.nav.overview }],
      label: t.nav.groupHome
    },
    {
      items: [
        { href: "/faq", label: t.nav.faqs },
        { href: "/import", label: t.nav.import },
        { href: "/drafts", label: t.nav.drafts },
        { href: "/logs", label: t.nav.logs }
      ],
      label: t.nav.groupKnowledge
    },
    {
      items: [
        { href: "/bot-chat", label: lang === "th" ? "แชทในนามบอท" : "Bot Chat" },
        { href: "/verifications", label: t.nav.verifications },
        { href: "/role-panels", label: lang === "th" ? "แผงรับยศ" : "Role Panels" },
        { href: "/partners", label: lang === "th" ? "พาร์ทเนอร์ & รีวิว" : "Partners & Reviews" },
        { href: "/calendar", label: lang === "th" ? "ปฏิทิน มช." : "Calendar" },
        { href: "/tickets", label: t.nav.tickets }
      ],
      label: t.nav.groupCommunity
    },
    {
      items: [
        { href: "/insights", label: t.nav.insights },
        { href: "/freshness", label: t.nav.freshness },
        { href: "/reviews", label: t.nav.reviews },
        { href: "/settings", label: t.nav.settings }
      ],
      label: t.nav.groupSystem
    }
  ];

  const controls = (
    <div className="pref-controls">
      <div aria-label={t.nav.langToggleAria} className="segmented-control" role="group">
        <button
          aria-pressed={lang === "th"}
          className={`seg-btn${lang === "th" ? " seg-btn-active" : ""}`}
          onClick={() => handleLangChange("th")}
          type="button"
        >
          TH
        </button>
        <button
          aria-pressed={lang === "en"}
          className={`seg-btn${lang === "en" ? " seg-btn-active" : ""}`}
          onClick={() => handleLangChange("en")}
          type="button"
        >
          EN
        </button>
      </div>
      <button
        aria-label={theme === "dark" ? t.nav.themeToLight : t.nav.themeToDark}
        className="icon-pill-btn"
        onClick={handleThemeToggle}
        title={theme === "dark" ? t.nav.themeToLight : t.nav.themeToDark}
        type="button"
      >
        <span aria-hidden="true">{theme === "dark" ? "☀️" : "🌙"}</span>
      </button>
    </div>
  );

  if (isLogin) {
    return (
      <header className="login-topbar">
        <Link className="brand" href="/login">
          <span aria-hidden="true" className="brand-dot" />
          {t.nav.brand}
        </Link>
        {controls}
      </header>
    );
  }

  return (
    <>
      <aside className={`app-sidebar${drawerOpen ? " app-sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <button
            aria-expanded={drawerOpen}
            aria-label={lang === "th" ? "เปิดเมนู" : "Open menu"}
            className="mobile-menu-toggle"
            onClick={() => setDrawerOpen((prev) => !prev)}
            type="button"
          >
            <span aria-hidden="true">{drawerOpen ? "✕" : "☰"}</span>
          </button>
          <Link className="brand" href="/">
            <span aria-hidden="true" className="brand-dot" />
            <span className="brand-text">{t.nav.brand}</span>
          </Link>
          <div className="mobile-header-actions">{controls}</div>
        </div>

        <nav aria-label="Admin navigation" className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    aria-current={isActive ? "page" : undefined}
                    className={`nav-link${isActive ? " nav-link-active" : ""}`}
                    href={item.href}
                    key={item.href}
                    onClick={() => setDrawerOpen(false)}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {adminIdentity ? (
            <div
              className="muted"
              style={{
                background: "var(--surface-subtle, rgba(124, 58, 237, 0.08))",
                border: "1px solid var(--border-hairline)",
                borderRadius: 8,
                fontSize: 12,
                overflow: "hidden",
                padding: "6px 10px",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap"
              }}
              title={adminIdentity.name}
            >
              {formatIdentityLabel(adminIdentity, lang)}
            </div>
          ) : null}
          <div className="desktop-footer-controls">{controls}</div>
          <form action={logoutAction} className="logout-form">
            <button className="button button-secondary logout-button" type="submit">
              {t.nav.logout}
            </button>
          </form>
        </div>
      </aside>

      {drawerOpen ? (
        <div
          aria-hidden="true"
          className="sidebar-backdrop"
          onClick={() => setDrawerOpen(false)}
        />
      ) : null}
    </>
  );
}
