import { FaqForm } from "../../components/FaqForm";
import { requireAdminSession } from "../../lib/auth";
import { getServerPrefs } from "../../lib/prefs";
import { createFaqAction } from "../actions";

export default async function NewFAQPage() {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{isTh ? "เพิ่ม FAQ ใหม่" : "Create FAQ"}</h1>
          <p className="muted">
            {isTh
              ? "เพิ่มคำตอบที่ผ่านการตรวจสอบแล้วพร้อมแหล่งอ้างอิงสำหรับบอทช้างน้อย CMU"
              : "Add a verified answer with source citation metadata."}
          </p>
        </div>
      </div>
      <FaqForm
        action={createFaqAction}
        lang={lang}
        submitLabel={isTh ? "บันทึก FAQ ใหม่" : "Create FAQ"}
      />
    </main>
  );
}
