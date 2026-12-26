import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import { requireAdmin } from "../lib/auth";
import { getServerPrefs } from "../lib/prefs";
import {
  deleteRolePanelAction,
  listRolePanels,
  publishRolePanelAction,
  saveRolePanelAction
} from "./actions";

export default async function RolePanelsPage({
  searchParams
}: {
  searchParams?: { error?: string; success?: string };
}) {
  requireAdmin();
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
              ? "สร้างแผง Dropdown รับยศของ ช้างน้อย CMU แทนที่ Carl-bot Reaction Roles — จัดการและกดโพสต์ลง Discord ได้ในคลิกเดียว"
              : "Replace Carl-bot reaction roles with interactive ช้างน้อย CMU dropdown panels."}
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

      {migrationRequired ? (
        <div className="message message-error">
          {isTh
            ? "หมายเหตุ: กรุณารันไฟล์ migration 20261226020000_add_super_bot_features.sql ใน Supabase SQL Editor ก่อนใช้งาน Self-Role Panels"
            : "Note: Please run migration 20261226020000_add_super_bot_features.sql in Supabase SQL Editor first."}
        </div>
      ) : null}

      <section className="panel">
        <h2>{isTh ? "สร้าง / แก้ไขแผงยศ" : "Create / Update Role Panel"}</h2>
        <form action={saveRolePanelAction} className="form-grid">
          <label className="field">
            Slug ({isTh ? "ภาษาอังกฤษไม่มีเว้นวรรค" : "unique ID"})
            <input name="slug" placeholder="interests / games / identity" required />
          </label>
          <label className="field">
            {isTh ? "หัวข้อ Embed" : "Embed Title"}
            <input name="title" placeholder={isTh ? "🎯 เลือกยศความสนใจ" : "🎯 Interest Roles"} required />
          </label>
          <label className="field">
            Channel ID ({isTh ? "ห้องที่จะโพสต์" : "target channel"})
            <input name="channel_id" placeholder="Optional Channel ID" />
          </label>
          <label className="field">
            {isTh ? "เลือกได้สูงสุดกี่รายการ" : "Max selections"}
            <input defaultValue={5} max={25} min={1} name="max_values" type="number" />
          </label>
          <label className="field">
            {isTh ? "สี Embed" : "Color"}
            <input defaultValue="#7c3aed" name="color" style={{ height: 42, padding: 2 }} type="color" />
          </label>
          <label className="field field-full">
            {isTh ? "คำอธิบายแผงยศ" : "Description"}
            <input
              name="description"
              placeholder={
                isTh
                  ? "เลือกยศที่สนใจได้จากเมนูด้านล่าง (เลือกออกเพื่อถอดยศได้ทุกเมื่อ)"
                  : "Pick or remove your roles anytime below."
              }
            />
          </label>
          <label className="field field-full">
            {isTh
              ? "รายการยศ (บรรทัดละ 1 ยศ: RoleID | ชื่อที่แสดง | อีโมจิ | คำอธิบาย)"
              : "Role Options (one per line: RoleID | Label | Emoji | Description)"}
            <textarea
              name="options_text"
              placeholder={
                "123456789012345678 | Valorant | 🎮 | สายยิง\n123456789012345679 | RoV | ⚔️ | ตีป้อม"
              }
              required
            />
          </label>
          <div className="field-full">
            <button className="button" type="submit">
              {isTh ? "บันทึกแผงยศ" : "Save Role Panel"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel section-gap">
        <h2>
          {isTh ? `แผงยศที่สร้างไว้ (${panels.length})` : `Saved Panels (${panels.length})`}
        </h2>
        {panels.length === 0 ? (
          <p className="muted">
            {isTh ? "ยังไม่มีแผงยศ ลองสร้างแผงแรกด้านบนได้เลยครับ" : "No panels created yet."}
          </p>
        ) : (
          <div className="card-list">
            {panels.map((panel) => (
              <div className="domain-card" key={panel.id}>
                <div className="domain-card-header">
                  <div>
                    <code>{panel.slug}</code> <strong>{panel.title}</strong>
                    <div className="sub-meta">
                      {panel.options.length} {isTh ? "ตัวเลือก" : "options"} ·{" "}
                      {isTh ? "เลือกสูงสุด" : "max"} {panel.max_values}
                      {panel.message_id ? ` · Posted (${panel.message_id})` : ""}
                    </div>
                  </div>
                  <ConfirmSubmitButton
                    className="button button-danger button-sm"
                    confirmMessage={
                      isTh ? `ยืนยันลบแผงยศ "${panel.slug}"?` : `Delete panel "${panel.slug}"?`
                    }
                    formAction={deleteRolePanelAction}
                    name="id"
                    value={panel.id}
                  >
                    {isTh ? "ลบแผง" : "Delete"}
                  </ConfirmSubmitButton>
                </div>
                <form action={publishRolePanelAction} className="header-list" style={{ marginTop: 10 }}>
                  <input name="id" type="hidden" value={panel.id} />
                  <input
                    defaultValue={panel.channel_id ?? ""}
                    name="channel_id"
                    placeholder={isTh ? "วาง Channel ID ที่ต้องการโพสต์..." : "Target Channel ID..."}
                    required
                    style={{ flex: 1, minWidth: 200 }}
                  />
                  <button className="button button-secondary button-sm" type="submit">
                    🚀 {isTh ? "โพสต์ลง Discord ทันที" : "Post to Discord"}
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
