import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminHeader } from "./components/AdminHeader";
import { getAdminSession } from "./lib/auth";
import { getServerPrefs } from "./lib/prefs";
import "./styles.css";

export const metadata: Metadata = {
  title: "Hello CMU Admin",
  description: "Admin dashboard for Hello CMU Discord verification, tickets, settings, and verified Q&A"
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { lang, theme } = getServerPrefs();
  const session = await getAdminSession();
  const adminIdentity = session ? { name: session.name, provider: session.provider } : null;

  return (
    <html data-theme={theme} lang={lang}>
      <body>
        <div className="app-shell">
          <AdminHeader adminIdentity={adminIdentity} initialLang={lang} initialTheme={theme} />
          <div className="app-content">{children}</div>
        </div>
      </body>
    </html>
  );
}
