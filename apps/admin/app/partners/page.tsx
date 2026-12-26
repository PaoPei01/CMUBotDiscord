import Link from "next/link";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { requireAdminSession } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import {
  listPartnerData,
  removeCourseReviewAction,
  removePartnerListingAction
} from "./actions";

const WEBHOOK_URL = "https://campus-discord-qa-bot.paopei2706.workers.dev/webhooks/salapao";

export default async function PartnersPage({
  searchParams
}: {
  searchParams?: { error?: string; success?: string; tab?: string };
}) {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";
  const tab =
    searchParams?.tab === "dorm" || searchParams?.tab === "reviews" ? searchParams.tab : "sheet";

  const { dorms, migrationRequired, reviews, sheets } = await listPartnerData();

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>
            {isTh
              ? "พาร์ทเนอร์ SALAPAO STUDIO & รีวิววิชา มช."
              : "SALAPAO STUDIO Partners & Course Reviews"}
          </h1>
          <p className="muted">
            {isTh
              ? "จัดการประกาศตลาดชีท (PaoLearn), กระทู้หาหอ/รูมเมท (Hello CMU), รีวิววิชา GE และคู่มือเชื่อม Webhook Auto-Feed"
              : "Manage PaoLearn sheets, Hello CMU dorm/roommate listings, anonymous CMU course reviews, and webhook auto-feed docs."}
          </p>
        </div>
      </div>

      {searchParams?.success === "removed" ? (
        <div className="message message-success">
          {isTh ? "ซ่อนรายการเรียบร้อยแล้ว" : "Item removed."}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">
          {isTh ? "ดำเนินการไม่สำเร็จ" : "Action failed"} ({searchParams.error})
        </div>
      ) : null}
      {migrationRequired ? (
        <div className="message message-error">
          {isTh
            ? "หมายเหตุ: กรุณารันไฟล์ migration 20261226040000_add_phase2_listings_and_reviews.sql ใน Supabase SQL Editor ก่อนใช้งาน"
            : "Note: Please run migration 20261226040000_add_phase2_listings_and_reviews.sql in Supabase SQL Editor first."}
        </div>
      ) : null}

      <div className="tabs-bar" style={{ marginBottom: 16 }}>
        <Link
          className={`tab-link${tab === "sheet" ? " tab-link-active" : ""}`}
          href="/partners?tab=sheet"
        >
          📚 {isTh ? `ตลาดชีท (${sheets.length})` : `Sheets (${sheets.length})`}
        </Link>
        <Link
          className={`tab-link${tab === "dorm" ? " tab-link-active" : ""}`}
          href="/partners?tab=dorm"
        >
          🏠 {isTh ? `หอพัก / รูมเมท (${dorms.length})` : `Dorms / Mates (${dorms.length})`}
        </Link>
        <Link
          className={`tab-link${tab === "reviews" ? " tab-link-active" : ""}`}
          href="/partners?tab=reviews"
        >
          ⭐ {isTh ? `รีวิววิชา มช. (${reviews.length})` : `Course Reviews (${reviews.length})`}
        </Link>
      </div>

      {tab === "sheet" ? (
        <section className="panel">
          <h2>{isTh ? `ประกาศตลาดชีทสรุป (${sheets.length})` : `Sheet Listings (${sheets.length})`}</h2>
          {sheets.length === 0 ? (
            <p className="muted">
              {isTh ? "ยังไม่มีประกาศชีทในระบบ (โพสต์ได้ผ่าน /sheet mode:post ใน Discord)" : "No sheet listings yet."}
            </p>
          ) : (
            <div className="card-list">
              {sheets.map((item) => (
                <div className="domain-card" key={item.id}>
                  <div className="domain-card-header">
                    <div>
                      <code>{item.sub_type}</code> <strong>{item.title}</strong>
                      <div className="sub-meta">
                        {item.price_thb && item.price_thb > 0 ? `${item.price_thb} ฿` : isTh ? "ฟรี / ตามหา" : "Free / Request"} ·{" "}
                        {item.source} {item.is_verified_cmu ? "· ✅ Dek CMU" : ""}
                      </div>
                      <p style={{ fontSize: 13.5, marginTop: 6 }}>{item.description}</p>
                    </div>
                    <ConfirmSubmitButton
                      className="button button-danger button-sm"
                      confirmMessage={isTh ? `ยืนยันซ่อนประกาศ "${item.title}"?` : `Remove "${item.title}"?`}
                      formAction={removePartnerListingAction}
                      name="id"
                      value={item.id}
                    >
                      {isTh ? "ซ่อน" : "Remove"}
                    </ConfirmSubmitButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === "dorm" ? (
        <section className="panel">
          <h2>{isTh ? `ประกาศหอพัก / รูมเมท (${dorms.length})` : `Dorm & Roommate Listings (${dorms.length})`}</h2>
          {dorms.length === 0 ? (
            <p className="muted">
              {isTh ? "ยังไม่มีประกาศหอพัก/รูมเมท (โพสต์ได้ผ่าน /dorm mode:post ใน Discord)" : "No dorm listings yet."}
            </p>
          ) : (
            <div className="card-list">
              {dorms.map((item) => (
                <div className="domain-card" key={item.id}>
                  <div className="domain-card-header">
                    <div>
                      <code>{item.category}</code> <strong>{item.title}</strong>
                      <div className="sub-meta">
                        {item.sub_type} · {item.price_thb ? `${item.price_thb} ฿/เดือน` : "-"} · {item.source}
                      </div>
                      <p style={{ fontSize: 13.5, marginTop: 6 }}>{item.description}</p>
                    </div>
                    <ConfirmSubmitButton
                      className="button button-danger button-sm"
                      confirmMessage={isTh ? `ยืนยันซ่อนประกาศ "${item.title}"?` : `Remove "${item.title}"?`}
                      formAction={removePartnerListingAction}
                      name="id"
                      value={item.id}
                    >
                      {isTh ? "ซ่อน" : "Remove"}
                    </ConfirmSubmitButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === "reviews" ? (
        <section className="panel">
          <h2>{isTh ? `รีวิววิชา GE / เลือกเสรี มช. (${reviews.length})` : `CMU Course Reviews (${reviews.length})`}</h2>
          {reviews.length === 0 ? (
            <p className="muted">
              {isTh ? "ยังไม่มีรีวิวรายวิชา (Dek CMU เขียนได้ผ่าน /review mode:write)" : "No course reviews yet."}
            </p>
          ) : (
            <div className="card-list">
              {reviews.map((r) => (
                <div className="domain-card" key={r.id}>
                  <div className="domain-card-header">
                    <div>
                      <code>{r.course_code}</code> <strong>{r.course_name}</strong>{" "}
                      <span>{"⭐".repeat(Math.max(1, Math.min(5, r.rating)))}</span>
                      <div className="sub-meta">{r.grade_ease}</div>
                      <p style={{ fontSize: 13.5, marginTop: 6 }}>{r.review_text}</p>
                    </div>
                    <ConfirmSubmitButton
                      className="button button-danger button-sm"
                      confirmMessage={isTh ? `ยืนยันลบรีวิววิชา ${r.course_code}?` : `Remove review for ${r.course_code}?`}
                      formAction={removeCourseReviewAction}
                      name="id"
                      value={r.id}
                    >
                      {isTh ? "ลบรีวิว" : "Remove"}
                    </ConfirmSubmitButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="panel section-gap">
        <h2>{isTh ? "🔌 คู่มือเชื่อมต่อ Webhook Auto-Feed (สำหรับ PaoLearn)" : "🔌 Webhook Auto-Feed Integration (PaoLearn)"}</h2>
        <p className="muted" style={{ marginBottom: 10 }}>
          {isTh
            ? "เมื่อมีชีทสรุปใหม่เผยแพร่บน PaoLearn ให้ยิง POST มาที่ Endpoint นี้เพื่อสร้างกระทู้อัตโนมัติใน #📚-ตลาดชีท-paolearn:"
            : "POST newly published PaoLearn sheets to this endpoint to automatically create threads in #📚-ตลาดชีท-paolearn:"}
        </p>
        <div className="sub-meta" style={{ marginBottom: 8 }}>
          <strong>Endpoint:</strong> <code>POST {WEBHOOK_URL}</code>
        </div>
        <div className="sub-meta" style={{ marginBottom: 10 }}>
          <strong>Header:</strong> <code>X-Salapao-Secret: &lt;SALAPAO_WEBHOOK_SECRET&gt;</code>
        </div>
        <pre
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-hairline)",
            borderRadius: "var(--radius-sm)",
            fontSize: 12.5,
            overflowX: "auto",
            padding: 14
          }}
        >
          {isTh
            ? `{
  "event": "sheet.published",
  "external_id": "sheet-uuid-123",
  "title": "001101 สรุป Eng I ไฟนอลครบชุด",
  "course_code": "001101",
  "category": "languages",
  "price_thb": 59,
  "description": "สรุป 28 หน้า พร้อมแนวข้อสอบจริง",
  "url": "https://paolearn.salapaostudio.com/sheets/sheet-uuid-123"
}`
            : `{
  "event": "sheet.published",
  "external_id": "sheet-uuid-123",
  "title": "001101 Final Exam Summary Pack",
  "course_code": "001101",
  "category": "languages",
  "price_thb": 59,
  "description": "28-page study notes with practice questions",
  "url": "https://paolearn.salapaostudio.com/sheets/sheet-uuid-123"
}`}
        </pre>
      </section>
    </main>
  );
}
