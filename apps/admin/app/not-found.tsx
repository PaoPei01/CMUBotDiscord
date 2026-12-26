import Link from "next/link";

import { getServerPrefs } from "./lib/prefs";

export default function NotFoundPage() {
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  return (
    <main className="page">
      <section
        className="panel"
        style={{
          margin: "48px auto",
          maxWidth: 560,
          padding: "40px 28px",
          textAlign: "center"
        }}
      >
        <div
          style={{
            color: "var(--accent)",
            fontSize: 56,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            lineHeight: 1
          }}
        >
          404
        </div>
        <h1 style={{ fontSize: 24, marginTop: 14 }}>
          {isTh ? "ไม่พบหน้าที่คุณต้องการ" : "Page Not Found"}
        </h1>
        <p className="muted" style={{ marginTop: 10 }}>
          {isTh
            ? "ลิงก์นี้อาจถูกย้ายหรือพิมพ์ชื่อเส้นทางไม่ถูกต้อง ลองกลับไปหน้าภาพรวมหรือเลือกเมนูที่ด้านข้างครับ"
            : "This route may have moved or does not exist. Return to the overview or choose a section from the sidebar."}
        </p>
        <div className="actions" style={{ justifyContent: "center", marginTop: 24 }}>
          <Link className="button" href="/">
            {isTh ? "← กลับหน้าภาพรวม" : "← Back to Overview"}
          </Link>
          <Link className="button button-secondary" href="/faq">
            {isTh ? "คลังคำถาม (FAQs)" : "FAQs"}
          </Link>
          <Link className="button button-secondary" href="/role-panels">
            {isTh ? "แผงรับยศ" : "Role Panels"}
          </Link>
        </div>
      </section>
    </main>
  );
}
