import Link from "next/link";
import type { AdminFAQ } from "@campus-qa/database";

import type { AdminLang } from "../lib/i18n";

type FaqFormProps = {
  action: (formData: FormData) => Promise<void>;
  faq?: AdminFAQ;
  lang: AdminLang;
  submitLabel: string;
};

function dateValue(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  return value.slice(0, 10);
}

function answerValue(faq: AdminFAQ | undefined): string {
  return faq?.answer_short ?? faq?.answer ?? "";
}

export function FaqForm({ action, faq, lang, submitLabel }: FaqFormProps) {
  const isTh = lang === "th";

  return (
    <form action={action} className="panel form-grid">
      <label className="field">
        {isTh ? "หมวดหมู่" : "Category"}
        <input
          defaultValue={faq?.category}
          list="faq-category-options"
          name="category"
          placeholder={isTh ? "เช่น การลงทะเบียน, หอพัก" : "e.g. Registration, Dorm"}
          required
        />
        <datalist id="faq-category-options">
          <option value="การลงทะเบียนเรียน" />
          <option value="ปฏิทินการศึกษา" />
          <option value="การสอบ" />
          <option value="หอพักนักศึกษา" />
          <option value="การเดินทาง" />
          <option value="ทุนการศึกษา" />
          <option value="ค่าเทอม" />
          <option value="ไอทีและอีเมล" />
          <option value="ยืนยันตัวตน" />
          <option value="การใช้งานดิสคอร์ด" />
          <option value="สวัสดิการ" />
          <option value="สุขภาพ" />
          <option value="ห้องสมุด" />
          <option value="เอกสารนักศึกษา" />
          <option value="ติดต่อฉุกเฉิน" />
          <option value="ทั่วไป" />
        </datalist>
      </label>
      <label className="field">
        {isTh ? "สถานะ" : "Status"}
        <select defaultValue={faq?.status ?? "active"} name="status" required>
          <option value="active">{isTh ? "เปิดใช้งาน (Active)" : "Active"}</option>
          <option value="draft">{isTh ? "ฉบับร่าง (Draft)" : "Draft"}</option>
          <option value="expired">{isTh ? "หมดอายุ (Expired)" : "Expired"}</option>
          <option value="inactive">{isTh ? "ปิดใช้งาน (Inactive)" : "Inactive"}</option>
        </select>
      </label>
      <label className="field field-full">
        {isTh ? "คำถาม" : "Question"}
        <input defaultValue={faq?.question} name="question" required />
      </label>
      <label className="field field-full">
        {isTh ? "คำตอบ" : "Answer"}
        <textarea defaultValue={answerValue(faq)} name="answer" required />
      </label>
      <label className="field field-full">
        {isTh ? "คำถามทางเลือก / ชื่อเรียกอื่น (Aliases)" : "Aliases"}
        <textarea
          defaultValue={faq?.aliases.map((alias) => alias.alias).join("\n")}
          name="aliases"
          placeholder={isTh ? "บรรทัดละ 1 คำ หรือคั่นด้วยจุลภาค (,)" : "One alias per line or comma-separated"}
        />
      </label>
      <label className="field field-full">
        {isTh ? "คีย์เวิร์ด (Keywords)" : "Keywords"}
        <textarea
          defaultValue={faq?.keywords.map((keyword) => keyword.keyword).join("\n")}
          name="keywords"
          placeholder={isTh ? "บรรทัดละ 1 คำ หรือคั่นด้วยจุลภาค (,)" : "One keyword per line or comma-separated"}
        />
      </label>
      <label className="field">
        {isTh ? "ชื่อแหล่งอ้างอิง" : "Source name"}
        <input defaultValue={faq?.source?.name} name="sourceName" required />
      </label>
      <label className="field">
        {isTh ? "ลิงก์แหล่งอ้างอิง (URL)" : "Source URL"}
        <input defaultValue={faq?.source?.url ?? ""} name="sourceUrl" type="url" />
      </label>
      <label className="field">
        {isTh ? "วันที่ตรวจสอบล่าสุด" : "Last verified date"}
        <input
          defaultValue={dateValue(faq?.source?.last_verified_at)}
          name="lastVerifiedAt"
          type="date"
        />
      </label>
      <div className="actions field-full">
        <button className="button" type="submit">
          {submitLabel}
        </button>
        <Link className="button button-secondary" href="/faq">
          {isTh ? "← ย้อนกลับ" : "← Back to FAQs"}
        </Link>
      </div>
    </form>
  );
}
