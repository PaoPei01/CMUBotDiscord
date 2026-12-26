"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { ConfirmSubmitButton } from "../components/ConfirmSubmitButton";
import type { AdminLang } from "../lib/i18n";
import {
  deleteRolePanelAction,
  publishRolePanelAction,
  saveRolePanelAction,
  updateDiscordRolePanelAction,
  type RolePanelOption,
  type RolePanelRow
} from "./actions";

type DiscordRoleItem = {
  color: number;
  id: string;
  name: string;
};

type DiscordChannelItem = {
  categoryName: string;
  id: string;
  isForum?: boolean;
  name: string;
  type: number;
};

function intToHex(color: number | undefined): string {
  if (typeof color !== "number" || !Number.isFinite(color)) {
    return "#7c3aed";
  }
  return `#${color.toString(16).padStart(6, "0")}`;
}

function optionsToText(options: RolePanelOption[]): string {
  return options
    .map((opt) => [opt.role_id, opt.label, opt.emoji ?? "", opt.description ?? ""].join(" | "))
    .join("\n");
}

function parseBulkText(raw: string): RolePanelOption[] {
  return raw
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [role_id = "", label = "", emoji = "", description = ""] = line
        .split("|")
        .map((part) => part.trim());
      return {
        description: description || undefined,
        emoji: emoji || undefined,
        label,
        role_id
      };
    });
}

export function RolePanelsClient({
  lang,
  migrationRequired,
  panels
}: {
  lang: AdminLang;
  migrationRequired: boolean;
  panels: RolePanelRow[];
}) {
  const isTh = lang === "th";
  const formRef = useRef<HTMLElement | null>(null);

  const [discordRoles, setDiscordRoles] = useState<DiscordRoleItem[]>([]);
  const [discordChannels, setDiscordChannels] = useState<DiscordChannelItem[]>([]);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [channelId, setChannelId] = useState("");
  const [maxValues, setMaxValues] = useState(5);
  const [color, setColor] = useState("#7c3aed");
  const [editorMode, setEditorMode] = useState<"visual" | "bulk">("visual");
  const [rows, setRows] = useState<RolePanelOption[]>([
    { description: "", emoji: "", label: "", role_id: "" }
  ]);
  const [bulkText, setBulkText] = useState("");
  const [expandedPanelIds, setExpandedPanelIds] = useState<Record<string, boolean>>({});
  const [roleSearch, setRoleSearch] = useState("");

  useEffect(() => {
    void fetch("/api/bot-chat/roles")
      .then((res) => (res.ok ? res.json() : { roles: [] }))
      .then((data: { roles?: DiscordRoleItem[] }) => setDiscordRoles(data.roles ?? []))
      .catch(() => undefined);

    void fetch("/api/bot-chat/channels")
      .then((res) => (res.ok ? res.json() : { channels: [] }))
      .then((data: { channels?: DiscordChannelItem[] }) =>
        setDiscordChannels((data.channels ?? []).filter((ch) => !ch.isForum))
      )
      .catch(() => undefined);
  }, []);

  const roleNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of discordRoles) {
      map.set(r.id, r.name);
    }
    return map;
  }, [discordRoles]);

  const channelNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ch of discordChannels) {
      map.set(ch.id, `#${ch.name}`);
    }
    return map;
  }, [discordChannels]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) {
      return discordRoles;
    }
    return discordRoles.filter((r) => r.name.toLowerCase().includes(q) || r.id.includes(q));
  }, [discordRoles, roleSearch]);

  const serializedOptionsJson = useMemo(() => {
    const source = editorMode === "visual" ? rows : parseBulkText(bulkText);
    return JSON.stringify(
      source
        .map((opt) => ({
          description: opt.description?.trim() || undefined,
          emoji: opt.emoji?.trim() || undefined,
          label: opt.label.trim(),
          role_id: opt.role_id.trim()
        }))
        .filter((opt) => /^\d{10,25}$/u.test(opt.role_id) && opt.label.length > 0)
    );
  }, [bulkText, editorMode, rows]);

  function resetForm() {
    setEditingSlug(null);
    setSlug("");
    setTitle("");
    setDescription("");
    setChannelId("");
    setMaxValues(5);
    setColor("#7c3aed");
    setRows([{ description: "", emoji: "", label: "", role_id: "" }]);
    setBulkText("");
  }

  function handleEditPanel(panel: RolePanelRow) {
    setEditingSlug(panel.slug);
    setSlug(panel.slug);
    setTitle(panel.title);
    setDescription(panel.description ?? "");
    setChannelId(panel.channel_id ?? "");
    setMaxValues(panel.max_values || 1);
    setColor(intToHex(panel.color));
    const safeOpts = panel.options.length > 0
      ? panel.options.map((o) => ({
          description: o.description ?? "",
          emoji: o.emoji ?? "",
          label: o.label,
          role_id: o.role_id
        }))
      : [{ description: "", emoji: "", label: "", role_id: "" }];
    setRows(safeOpts);
    setBulkText(optionsToText(safeOpts));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function switchEditorMode(next: "visual" | "bulk") {
    if (next === editorMode) {
      return;
    }
    if (next === "bulk") {
      setBulkText(optionsToText(rows));
    } else {
      const parsed = parseBulkText(bulkText);
      setRows(parsed.length > 0 ? parsed : [{ description: "", emoji: "", label: "", role_id: "" }]);
    }
    setEditorMode(next);
  }

  function updateRow(index: number, patch: Partial<RolePanelOption>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    if (rows.length >= 25) {
      return;
    }
    setRows((prev) => [...prev, { description: "", emoji: "", label: "", role_id: "" }]);
  }

  function removeRow(index: number) {
    setRows((prev) => (prev.length <= 1 ? [{ description: "", emoji: "", label: "", role_id: "" }] : prev.filter((_, i) => i !== index)));
  }

  function toggleExpand(id: string) {
    setExpandedPanelIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <>
      {migrationRequired ? (
        <div className="message message-error">
          {isTh
            ? "หมายเหตุ: กรุณารันไฟล์ migration 20261226020000_add_super_bot_features.sql ใน Supabase SQL Editor ก่อนใช้งานแผงรับยศ"
            : "Note: Please run migration 20261226020000_add_super_bot_features.sql in Supabase SQL Editor first."}
        </div>
      ) : null}

      <section className="panel" ref={formRef}>
        <div className="section-heading">
          <h2>
            {editingSlug
              ? isTh
                ? `✏️ กำลังแก้ไขแผง: ${editingSlug}`
                : `✏️ Editing panel: ${editingSlug}`
              : isTh
                ? "สร้างแผงรับยศใหม่"
                : "Create New Role Panel"}
          </h2>
          {editingSlug ? (
            <button className="button button-secondary button-sm" onClick={resetForm} type="button">
              {isTh ? "ยกเลิกการแก้ไข" : "Cancel Edit"}
            </button>
          ) : null}
        </div>

        <form action={saveRolePanelAction} className="form-grid">
          <input name="options_json" type="hidden" value={serializedOptionsJson} />

          <label className="field">
            {isTh ? "Slug (ภาษาอังกฤษไม่มีเว้นวรรค)" : "Slug (unique ID)"}
            <input
              name="slug"
              onChange={(e) => setSlug(e.target.value)}
              placeholder="interests-media"
              required
              value={slug}
            />
          </label>
          <label className="field">
            {isTh ? "หัวข้อ Embed" : "Embed Title"}
            <input
              name="title"
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isTh ? "🎯 เลือกยศความสนใจ" : "🎯 Interest Roles"}
              required
              value={title}
            />
          </label>
          <label className="field">
            {isTh ? "ห้อง Discord เป้าหมาย" : "Target Discord Channel"}
            <select
              onChange={(e) => setChannelId(e.target.value)}
              value={discordChannels.some((ch) => ch.id === channelId) ? channelId : ""}
            >
              <option value="">
                {isTh ? "-- เลือกห้อง หรือใส่ ID ถัดไป --" : "-- Select channel or enter ID --"}
              </option>
              {discordChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name} ({ch.categoryName})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {isTh ? "Channel ID (ไม่บังคับ)" : "Channel ID (optional)"}
            <input
              name="channel_id"
              onChange={(e) => setChannelId(e.target.value)}
              placeholder={isTh ? "เช่น 1372464410605523105" : "e.g. 1372464410605523105"}
              value={channelId}
            />
          </label>
          <label className="field">
            {isTh ? "เลือกได้สูงสุดกี่รายการ (1 = เลือกได้อันเดียว)" : "Max selections (1 = single-select)"}
            <input
              max={25}
              min={1}
              name="max_values"
              onChange={(e) => setMaxValues(Number(e.target.value) || 1)}
              type="number"
              value={maxValues}
            />
          </label>
          <label className="field">
            {isTh ? "สี Embed" : "Embed Color"}
            <input
              name="color"
              onChange={(e) => setColor(e.target.value)}
              style={{ height: 42, padding: 2 }}
              type="color"
              value={color}
            />
          </label>
          <label className="field field-full">
            {isTh ? "คำอธิบายแผงยศ" : "Description"}
            <input
              name="description"
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isTh
                  ? "กดปุ่มด้านล่างเพื่อเปิดเมนูจัดการยศส่วนตัว (ยศเดิมจะถูกติ๊กไว้ให้อัตโนมัติ)"
                  : "Click below to manage your roles (existing roles are pre-checked automatically)."
              }
              value={description}
            />
          </label>

          <div className="field field-full">
            <div className="section-heading" style={{ marginBottom: 8 }}>
              <span>
                {isTh ? `รายการยศ (${editorMode === "visual" ? rows.length : parseBulkText(bulkText).length} / 25)` : `Role Options (${editorMode === "visual" ? rows.length : parseBulkText(bulkText).length} / 25)`}
              </span>
              <div className="header-list">
                <button
                  className={`button button-sm${editorMode === "visual" ? "" : " button-secondary"}`}
                  onClick={() => switchEditorMode("visual")}
                  type="button"
                >
                  {isTh ? "🎛️ ตัวเลือกยศ (แนะนำ)" : "🎛️ Visual Builder"}
                </button>
                <button
                  className={`button button-sm${editorMode === "bulk" ? "" : " button-secondary"}`}
                  onClick={() => switchEditorMode("bulk")}
                  type="button"
                >
                  {isTh ? "📝 โหมดข้อความรวม" : "📝 Bulk Text"}
                </button>
              </div>
            </div>

            {editorMode === "visual" ? (
              <div className="role-builder-wrap">
                {discordRoles.length > 0 ? (
                  <input
                    onChange={(e) => setRoleSearch(e.target.value)}
                    placeholder={isTh ? "กรองชื่อยศใน Dropdown..." : "Filter Discord roles in dropdown..."}
                    style={{ marginBottom: 10 }}
                    type="search"
                    value={roleSearch}
                  />
                ) : null}
                <div className="card-list">
                  {rows.map((row, idx) => (
                    <div className="role-builder-row" key={`${idx}-${row.role_id}`}>
                      <select
                        aria-label={isTh ? `เลือกยศแถวที่ ${idx + 1}` : `Select role row ${idx + 1}`}
                        onChange={(e) => {
                          const picked = discordRoles.find((r) => r.id === e.target.value);
                          updateRow(idx, {
                            label: row.label.trim() || picked?.name || "",
                            role_id: e.target.value
                          });
                        }}
                        value={discordRoles.some((r) => r.id === row.role_id) ? row.role_id : ""}
                      >
                        <option value="">
                          {row.role_id
                            ? `${roleNameMap.get(row.role_id) ?? row.role_id}`
                            : isTh
                              ? "-- เลือกยศจาก Discord --"
                              : "-- Pick Discord Role --"}
                        </option>
                        {filteredRoles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label={isTh ? `ชื่อที่แสดงแถวที่ ${idx + 1}` : `Display label row ${idx + 1}`}
                        onChange={(e) => updateRow(idx, { label: e.target.value })}
                        placeholder={isTh ? "ชื่อที่แสดง" : "Label"}
                        value={row.label}
                      />
                      <input
                        aria-label={isTh ? `อีโมจิแถวที่ ${idx + 1}` : `Emoji row ${idx + 1}`}
                        onChange={(e) => updateRow(idx, { emoji: e.target.value })}
                        placeholder={isTh ? "อีโมจิ" : "Emoji"}
                        value={row.emoji ?? ""}
                      />
                      <input
                        aria-label={isTh ? `คำอธิบายแถวที่ ${idx + 1}` : `Description row ${idx + 1}`}
                        onChange={(e) => updateRow(idx, { description: e.target.value })}
                        placeholder={isTh ? "คำอธิบาย (ไม่บังคับ)" : "Description (optional)"}
                        value={row.description ?? ""}
                      />
                      <button
                        aria-label={isTh ? "ลบแถว" : "Remove row"}
                        className="button button-danger button-sm"
                        onClick={() => removeRow(idx)}
                        type="button"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="button button-secondary button-sm"
                  disabled={rows.length >= 25}
                  onClick={addRow}
                  style={{ marginTop: 10 }}
                  type="button"
                >
                  {isTh ? "+ เพิ่มตัวเลือกยศ" : "+ Add Role Option"}
                </button>
              </div>
            ) : (
              <textarea
                name="options_text"
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={
                  isTh
                    ? "123456789012345678 | Valorant | 🎮 | สายยิง\n123456789012345679 | RoV | ⚔️ | ตีป้อม"
                    : "123456789012345678 | Valorant | 🎮 | FPS\n123456789012345679 | Minecraft | 🧱 | Sandbox"
                }
                rows={8}
                value={bulkText}
              />
            )}
          </div>

          <div className="field-full actions">
            <button className="button" type="submit">
              {editingSlug
                ? isTh
                  ? "💾 บันทึกการแก้ไขแผงยศ"
                  : "💾 Save Changes"
                : isTh
                  ? "บันทึกแผงยศ"
                  : "Save Role Panel"}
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
            {panels.map((panel) => {
              const isExpanded = Boolean(expandedPanelIds[panel.id]);
              const channelLabel = panel.channel_id
                ? channelNameMap.get(panel.channel_id) ?? panel.channel_id
                : null;
              return (
                <div className="domain-card" key={panel.id}>
                  <div className="domain-card-header">
                    <div>
                      <code>{panel.slug}</code> <strong>{panel.title}</strong>
                      <div className="sub-meta">
                        {panel.options.length} {isTh ? "ตัวเลือก" : "options"} ·{" "}
                        {panel.max_values === 1
                          ? isTh
                            ? "เลือกได้ 1 ยศ"
                            : "Single-select"
                          : isTh
                            ? `เลือกได้สูงสุด ${panel.max_values} ยศ`
                            : `Max ${panel.max_values}`}
                        {panel.message_id
                          ? isTh
                            ? ` · โพสต์แล้ว${channelLabel ? ` ใน ${channelLabel}` : ""}`
                            : ` · Posted${channelLabel ? ` in ${channelLabel}` : ""}`
                          : isTh
                            ? " · ยังไม่ได้โพสต์"
                            : " · Draft (not posted)"}
                      </div>
                    </div>
                    <div className="header-list">
                      <button
                        className="button button-secondary button-sm"
                        onClick={() => handleEditPanel(panel)}
                        type="button"
                      >
                        ✏️ {isTh ? "แก้ไข" : "Edit"}
                      </button>
                      <button
                        className="button button-secondary button-sm"
                        onClick={() => toggleExpand(panel.id)}
                        type="button"
                      >
                        {isExpanded
                          ? isTh
                            ? "ซ่อนรายชื่อยศ ▲"
                            : "Hide Roles ▲"
                          : isTh
                            ? `ดูยศทั้งหมด (${panel.options.length}) ▼`
                            : `Preview Roles (${panel.options.length}) ▼`}
                      </button>
                      <form action={deleteRolePanelAction}>
                        <input name="id" type="hidden" value={panel.id} />
                        <ConfirmSubmitButton
                          className="button button-danger button-sm"
                          confirmMessage={
                            isTh ? `ยืนยันลบแผงยศ "${panel.slug}"?` : `Delete panel "${panel.slug}"?`
                          }
                        >
                          {isTh ? "ลบแผง" : "Delete"}
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="role-preview-grid">
                      {panel.options.map((opt, idx) => (
                        <span className="header-chip" key={`${panel.id}-${opt.role_id}-${idx}`}>
                          {opt.emoji ? `${opt.emoji} ` : ""}
                          {opt.label}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="role-panel-actions-bar">
                    {panel.message_id && panel.channel_id ? (
                      <form action={updateDiscordRolePanelAction}>
                        <input name="id" type="hidden" value={panel.id} />
                        <button className="button button-secondary button-sm" type="submit">
                          🔄 {isTh ? "อัปเดตแผงเดิมใน Discord" : "Update Existing in Discord"}
                        </button>
                      </form>
                    ) : null}
                    <form
                      action={publishRolePanelAction}
                      className="header-list"
                      style={{ flex: 1, minWidth: 220 }}
                    >
                      <input name="id" type="hidden" value={panel.id} />
                      <input
                        defaultValue={panel.channel_id ?? ""}
                        name="channel_id"
                        placeholder={
                          isTh ? "วาง Channel ID ที่ต้องการโพสต์ใหม่..." : "Target Channel ID..."
                        }
                        required
                        style={{ flex: 1, minWidth: 160 }}
                      />
                      <button className="button button-sm" type="submit">
                        🚀 {isTh ? "โพสต์ใหม่ลง Discord" : "Post New to Discord"}
                      </button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
