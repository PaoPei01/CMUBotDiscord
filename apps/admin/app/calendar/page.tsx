import Link from "next/link";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { requireAdminSession } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import {
  createAcademicEventAction,
  deleteAcademicEventAction,
  listAcademicEvents,
  toggleAcademicEventAction
} from "./actions";

export default async function CalendarPage({
  searchParams
}: {
  searchParams?: { category?: string; error?: string; q?: string; success?: string };
}) {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  const { events: allEvents, migrationRequired } = await listAcademicEvents();
  const query = (searchParams?.q ?? "").trim().toLowerCase();
  const catFilter = (searchParams?.category ?? "").trim().toLowerCase();
  const events = allEvents.filter((event) => {
    if (catFilter && event.category.toLowerCase() !== catFilter) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      event.title.toLowerCase().includes(query) ||
      (event.description ?? "").toLowerCase().includes(query) ||
      event.event_date.includes(query)
    );
  });

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{isTh ? "ปฏิทินการศึกษา มช. (Academic Calendar)" : "CMU Academic Calendar"}</h1>
          <p className="muted">
            {isTh
              ? "กำหนดการจะแสดงในคำสั่ง /calendar และแจ้งเตือนอัตโนมัติล่วงหน้า 3 วัน / 1 วัน / วันจริง (ตั้งค่าห้องแจ้งเตือนได้ที่ /settings)"
              : "Served by /calendar with automated 3-day, 1-day, and day-of reminders."}
          </p>
        </div>
      </div>

      {searchParams?.success ? (
        <div className="message message-success">
          {isTh ? "อัปเดตกำหนดการเรียบร้อยแล้ว" : "Academic event updated."}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">
          {isTh ? "ดำเนินการไม่สำเร็จ" : "Failed"} ({searchParams.error})
        </div>
      ) : null}
      {migrationRequired ? (
        <div className="message message-error">
          {isTh
            ? "หมายเหตุ: กรุณารันไฟล์ migration 20261226020000_add_super_bot_features.sql ใน Supabase SQL Editor ก่อนใช้งานปฏิทิน"
            : "Note: Please run migration 20261226020000_add_super_bot_features.sql in Supabase SQL Editor first."}
        </div>
      ) : null}

      <section className="panel">
        <h2>{isTh ? "เพิ่มกำหนดการใหม่" : "Add Academic Event"}</h2>
        <form action={createAcademicEventAction} className="form-grid">
          <label className="field">
            {isTh ? "ชื่อกำหนดการ" : "Event Title"}
            <input name="title" placeholder={isTh ? "เช่น วันสุดท้ายของการถอนติด W" : "e.g. Drop W Deadline"} required />
          </label>
          <label className="field">
            {isTh ? "หมวดหมู่" : "Category"}
            <select defaultValue="academic" name="category">
              <option value="academic">{isTh ? "วิชาการ / ลงทะเบียน" : "Academic / Reg"}</option>
              <option value="exam">{isTh ? "สอบกลางภาค / ปลายภาค" : "Exams"}</option>
              <option value="holiday">{isTh ? "วันหยุด / พิธีการ" : "Holiday / Event"}</option>
            </select>
          </label>
          <label className="field">
            {isTh ? "วันที่เริ่ม" : "Start Date"}
            <input name="event_date" required type="date" />
          </label>
          <label className="field">
            {isTh ? "วันที่สิ้นสุด (ถ้ามี)" : "End Date (optional)"}
            <input name="end_date" type="date" />
          </label>
          <label className="field field-full">
            {isTh ? "รายละเอียด" : "Description"}
            <input name="description" placeholder={isTh ? "คำอธิบายสั้น ๆ..." : "Short note..."} />
          </label>
          <label className="field field-full">
            {isTh ? "ลิงก์ประกาศทางการ (ถ้ามี)" : "Official URL (optional)"}
            <input name="source_url" placeholder="https://www.reg.cmu.ac.th" type="url" />
          </label>
          <div className="field-full">
            <button className="button" type="submit">
              {isTh ? "+ เพิ่มกำหนดการ" : "+ Add Event"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel section-gap">
        <div className="section-heading">
          <h2>
            {isTh
              ? `กำหนดการทั้งหมด (${events.length} / ${allEvents.length})`
              : `All Events (${events.length} / ${allEvents.length})`}
          </h2>
        </div>
        <form className="filters" style={{ marginBottom: 14 }}>
          <label className="field">
            {isTh ? "ค้นหา" : "Search"}
            <input
              defaultValue={searchParams?.q ?? ""}
              name="q"
              placeholder={isTh ? "ชื่อกำหนดการ หรือวันที่..." : "Title or date..."}
            />
          </label>
          <label className="field">
            {isTh ? "หมวดหมู่" : "Category"}
            <select defaultValue={catFilter} name="category">
              <option value="">{isTh ? "ทุกหมวดหมู่" : "All categories"}</option>
              <option value="academic">{isTh ? "วิชาการ / ลงทะเบียน" : "Academic / Reg"}</option>
              <option value="exam">{isTh ? "สอบกลางภาค / ปลายภาค" : "Exams"}</option>
              <option value="holiday">{isTh ? "วันหยุด / พิธีการ" : "Holiday / Event"}</option>
            </select>
          </label>
          <div className="actions">
            <button className="button" type="submit">
              {isTh ? "กรอง" : "Filter"}
            </button>
            <Link className="button button-secondary" href="/calendar">
              {isTh ? "รีเซ็ต" : "Reset"}
            </Link>
          </div>
        </form>
        {events.length === 0 ? (
          <p className="muted">
            {isTh ? "ยังไม่มีกำหนดการที่บันทึกไว้" : "No events recorded yet."}
          </p>
        ) : (
          <div className="card-list">
            {events.map((event) => (
              <div className="domain-card" key={event.id}>
                <div className="domain-card-header">
                  <div>
                    <strong>{event.title}</strong>
                    <div className="sub-meta">
                      📆 {event.end_date ? `${event.event_date} – ${event.end_date}` : event.event_date} ·{" "}
                      <code>{event.category}</code>
                    </div>
                    {event.description ? <div className="sub-meta">{event.description}</div> : null}
                  </div>
                  <div className="header-list">
                    <span className={`status ${event.is_active ? "status-active" : "status-inactive"}`}>
                      {event.is_active
                        ? isTh
                          ? "เปิดแจ้งเตือน"
                          : "Active"
                        : isTh
                          ? "ปิดไว้"
                          : "Paused"}
                    </span>
                    <form action={toggleAcademicEventAction}>
                      <input name="id" type="hidden" value={event.id} />
                      <input
                        name="next_active"
                        type="hidden"
                        value={event.is_active ? "false" : "true"}
                      />
                      <button className="button button-secondary button-sm" type="submit">
                        {event.is_active
                          ? isTh
                            ? "พักแจ้งเตือน"
                            : "Pause"
                          : isTh
                            ? "เปิดแจ้งเตือน"
                            : "Resume"}
                      </button>
                    </form>
                    <form action={deleteAcademicEventAction}>
                      <input name="id" type="hidden" value={event.id} />
                      <ConfirmSubmitButton
                        className="button button-danger button-sm"
                        confirmMessage={
                          isTh ? `ยืนยันลบ "${event.title}"?` : `Delete "${event.title}"?`
                        }
                      >
                        {isTh ? "ลบ" : "Delete"}
                      </ConfirmSubmitButton>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
