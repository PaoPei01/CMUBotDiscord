import { requireAdminSession } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import { listRolePanels } from "./actions";
import { RolePanelsClient } from "./RolePanelsClient";

export default async function RolePanelsPage({
  searchParams
}: {
  searchParams?: { error?: string; success?: string };
}) {
  await requireAdminSession();
  const { lang } = getServerPrefs();
  const isTh = lang === "th";

  const { migrationRequired, panels } = await listRolePanels();

  return (
    <main className="page">
      <div className="page-header">
        <div>
          <h1>{isTh ? "แผงรับยศด้วยตัวเอง (Self-Role Panels)" : "Self-Role Panels"}</h1>
          <p className="muted">
            {isTh
              ? "สร้าง แก้ไข และจัดการแผงปุ่มรับยศส่วนตัวของ ช้างน้อย CMU (ติ๊ก ✓ ยศเดิมของสมาชิกแต่ละคนให้อัตโนมัติ)"
              : "Create, edit, and publish personal self-role button panels (pre-checks each member's existing roles automatically)."}
          </p>
        </div>
      </div>

      {searchParams?.success === "saved" ? (
        <div className="message message-success">
          {isTh ? "บันทึกแผงยศเรียบร้อยแล้ว" : "Role panel saved."}
        </div>
      ) : null}
      {searchParams?.success === "published" ? (
        <div className="message message-success">
          {isTh ? "โพสต์แผงยศลงห้อง Discord เรียบร้อยแล้ว!" : "Role panel posted to Discord!"}
        </div>
      ) : null}
      {searchParams?.success === "updated" ? (
        <div className="message message-success">
          {isTh ? "อัปเดตแผงยศเดิมใน Discord เรียบร้อยแล้ว!" : "Existing Discord role panel updated!"}
        </div>
      ) : null}
      {searchParams?.success === "deleted" ? (
        <div className="message message-success">
          {isTh ? "ลบแผงยศเรียบร้อยแล้ว" : "Role panel deleted."}
        </div>
      ) : null}
      {searchParams?.error ? (
        <div className="message message-error">
          {isTh ? "ดำเนินการไม่สำเร็จ" : "Action failed"} ({searchParams.error})
        </div>
      ) : null}

      <RolePanelsClient lang={lang} migrationRequired={migrationRequired} panels={panels} />
    </main>
  );
}
