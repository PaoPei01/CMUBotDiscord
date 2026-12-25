import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminHeader } from "./components/AdminHeader";
import "./styles.css";

export const metadata: Metadata = {
  title: "Hello CMU Admin",
  description: "Admin dashboard for Hello CMU Discord verification, tickets, settings, and verified Q&A"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AdminHeader />
        {children}
      </body>
    </html>
  );
}
