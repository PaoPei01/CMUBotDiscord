import Link from "next/link";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { requireAdminSession } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import {
  closeLfgPostAction,
  listPartnerData,
  removeCourseReviewAction,
  removePartnerListingAction,
  resetStudyStatAction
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
    searchParams?.tab === "dorm" ||
    searchParams?.tab === "reviews" ||
    searchParams?.tab === "lfg" ||
    searchParams?.tab === "leaderboard"
      ? searchParams.tab
      : "sheet";

  const { dorms, lfgPosts, migrationRequired, reviews, sheets, studyStats, vocabScores } =
    await listPartnerData();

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
        <Link
          className={`tab-link${tab === "lfg" ? " tab-link-active" : ""}`}
          href="/partners?tab=lfg"
        >
          🤝 {isTh ? `โพสต์หาเพื่อน / LFG (${lfgPosts.length})` : `LFG Posts (${lfgPosts.length})`}
        </Link>
        <Link
          className={`tab-link${tab === "leaderboard" ? " tab-link-active" : ""}`}
          href="/partners?tab=leaderboard"
        >
          🏆 {isTh ? `อันดับอ่าน & ศัพท์` : `Leaderboards`}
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
                    <form action={removePartnerListingAction}>
                      <input name="id" type="hidden" value={item.id} />
                      <input name="tab" type="hidden" value="sheet" />
                      <ConfirmSubmitButton
                        className="button button-danger button-sm"
                        confirmMessage={isTh ? `ยืนยันซ่อนประกาศ "${item.title}"?` : `Remove "${item.title}"?`}
                      >
                        {isTh ? "ซ่อน" : "Remove"}
                      </ConfirmSubmitButton>
                    </form>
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
                    <form action={removePartnerListingAction}>
                      <input name="id" type="hidden" value={item.id} />
                      <input name="tab" type="hidden" value="dorm" />
                      <ConfirmSubmitButton
                        className="button button-danger button-sm"
                        confirmMessage={isTh ? `ยืนยันซ่อนประกาศ "${item.title}"?` : `Remove "${item.title}"?`}
                      >
                        {isTh ? "ซ่อน" : "Remove"}
                      </ConfirmSubmitButton>
                    </form>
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
                    <form action={removeCourseReviewAction}>
                      <input name="id" type="hidden" value={r.id} />
                      <input name="tab" type="hidden" value="reviews" />
                      <ConfirmSubmitButton
                        className="button button-danger button-sm"
                        confirmMessage={isTh ? `ยืนยันลบรีวิววิชา ${r.course_code}?` : `Remove review for ${r.course_code}?`}
                      >
                        {isTh ? "ลบรีวิว" : "Remove"}
                      </ConfirmSubmitButton>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === "lfg" ? (
        <section className="panel">
          <h2>{isTh ? `โพสต์หาเพื่อนที่กำลังเปิดอยู่ (${lfgPosts.length})` : `Active LFG Posts (${lfgPosts.length})`}</h2>
          {lfgPosts.length === 0 ? (
            <p className="muted">
              {isTh ? "ยังไม่มีโพสต์ /lfg ที่เปิดอยู่ตอนนี้ครับ" : "No active LFG posts right now."}
            </p>
          ) : (
            <div className="card-list">
              {lfgPosts.map((post) => (
                <div className="domain-card" key={post.id}>
                  <div className="domain-card-header">
                    <div>
                      <code>{post.category}</code> <strong>{post.title}</strong>
                      <div className="sub-meta">
                        Host: {post.host_user_id} · {post.participant_ids?.length ?? 0}/{post.max_slots} · {post.status}
                      </div>
                      {post.note ? <p style={{ fontSize: 13.5, marginTop: 6 }}>{post.note}</p> : null}
                    </div>
                    <form action={closeLfgPostAction}>
                      <input name="id" type="hidden" value={post.id} />
                      <ConfirmSubmitButton
                        className="button button-danger button-sm"
                        confirmMessage={isTh ? `ยืนยันปิดโพสต์ "${post.title}"?` : `Close "${post.title}"?`}
                      >
                        {isTh ? "ปิดโพสต์" : "Close"}
                      </ConfirmSubmitButton>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === "leaderboard" ? (
        <div className="section-gap">
          <section className="panel">
            <h2>{isTh ? `🏆 อันดับอ่านหนังสือ Top 20 (${studyStats.length})` : `🏆 Study Leaderboard Top 20 (${studyStats.length})`}</h2>
            {studyStats.length === 0 ? (
              <p className="muted">
                {isTh ? "ยังไม่มีสถิติการอ่านหนังสือสะสม (เริ่มได้ด้วย /study)" : "No study stats recorded yet."}
              </p>
            ) : (
              <div className="card-list">
                {studyStats.map((row, idx) => (
                  <div className="domain-card" key={row.discord_user_id}>
                    <div className="domain-card-header">
                      <div>
                        <strong>#{idx + 1}</strong> <code>{row.discord_user_id}</code>
                        <div className="sub-meta">
                          {row.total_minutes} {isTh ? "นาที" : "min"} · {row.completed_rounds} {isTh ? "รอบ" : "rounds"}
                        </div>
                      </div>
                      <form action={resetStudyStatAction}>
                        <input name="user_id" type="hidden" value={row.discord_user_id} />
                        <ConfirmSubmitButton
                          className="button button-danger button-sm"
                          confirmMessage={isTh ? `ยืนยันรีเซ็ตสถิติของ ${row.discord_user_id}?` : `Reset stats for ${row.discord_user_id}?`}
                        >
                          {isTh ? "รีเซ็ต" : "Reset"}
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel section-gap">
            <h2>{isTh ? `🎮 อันดับคำศัพท์ Top 20 (${vocabScores.length})` : `🎮 Vocab Leaderboard Top 20 (${vocabScores.length})`}</h2>
            {vocabScores.length === 0 ? (
              <p className="muted">
                {isTh ? "ยังไม่มีสถิติมินิเกมคำศัพท์ (เริ่มได้ด้วย /vocab)" : "No vocab scores recorded yet."}
              </p>
            ) : (
              <div className="card-list">
                {vocabScores.map((row, idx) => (
                  <div className="domain-card" key={row.discord_user_id}>
                    <div className="domain-card-header">
                      <div>
                        <strong>#{idx + 1}</strong> {row.display_name || row.discord_user_id}
                        <div className="sub-meta">
                          {row.correct_count}/{row.total_count} {isTh ? "ถูก" : "correct"} · Best Streak {row.best_streak}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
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
