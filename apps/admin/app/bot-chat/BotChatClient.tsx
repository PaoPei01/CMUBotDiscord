"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { AdminLang } from "../lib/i18n";

type ChannelItem = {
  categoryId: string | null;
  categoryName: string;
  id: string;
  isForum?: boolean;
  name: string;
  type: number;
};

type ChatMessage = {
  attachments: Array<{ contentType: string | null; filename: string; id: string; url: string }>;
  author: {
    avatarUrl: string | null;
    bot: boolean;
    displayName: string;
    id: string;
    isSelfBot: boolean;
    username: string;
  };
  components: Array<{
    components?: Array<{ label?: string; style?: number; type: number; url?: string }>;
    type: number;
  }>;
  content: string;
  embeds: Array<{
    color?: number;
    description?: string;
    fields?: Array<{ inline?: boolean; name: string; value: string }>;
    footer?: { text: string };
    image?: { url: string };
    title?: string;
  }>;
  id: string;
  pinned: boolean;
  replyToId: string | null;
  timestamp: string;
};

type LinkButton = {
  label: string;
  url: string;
};

const COLOR_PRESETS = [
  { hex: "#7c3aed", label: "CMU Purple" },
  { hex: "#2563eb", label: "Info Blue" },
  { hex: "#16a34a", label: "Success Green" },
  { hex: "#f59e0b", label: "Warning Amber" },
  { hex: "#ef4444", label: "Alert Red" }
];

function intToHex(color: number | undefined): string {
  if (typeof color !== "number") {
    return "#7c3aed";
  }
  return `#${color.toString(16).padStart(6, "0")}`;
}

function renderDiscordMarkdown(
  text: string,
  channelNameMap: Map<string, string>,
  keyPrefix = "md"
): ReactNode[] {
  const tokenRegex = /(\*\*[\s\S]+?\*\*|\*[^*\n]+\*|`[^`\n]+`|<#\d{10,25}>)/gu;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key}>
          {renderDiscordMarkdown(part.slice(2, -2), channelNameMap, `${key}-b`)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={key}>
          {renderDiscordMarkdown(part.slice(1, -1), channelNameMap, `${key}-i`)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code className="discord-inline-code" key={key}>
          {part.slice(1, -1)}
        </code>
      );
    }
    const chMatch = part.match(/^<#(\d{10,25})>$/u);
    if (chMatch) {
      const chName = channelNameMap.get(chMatch[1]!) ?? chMatch[1]!;
      return (
        <span className="discord-mention" key={key}>
          #{chName}
        </span>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function BotChatClient({ lang }: { lang: AdminLang }) {
  const isTh = lang === "th";
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [channelQuery, setChannelQuery] = useState("");
  const [selectedChannelId, setSelectedChannelId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [statusBanner, setStatusBanner] = useState<{ text: string; type: "error" | "success" } | null>(null);

  const [mode, setMode] = useState<"chat" | "embed">("chat");
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [autoPin, setAutoPin] = useState(false);
  const [sending, setSending] = useState(false);
  const [threadName, setThreadName] = useState("");
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(false);

  // Embed Builder fields
  const [embedTitle, setEmbedTitle] = useState("");
  const [embedDescription, setEmbedDescription] = useState("");
  const [embedColor, setEmbedColor] = useState("#7c3aed");
  const [embedFooter, setEmbedFooter] = useState("Hello CMU (Unofficial) • ช้างน้อย CMU");
  const [embedImageUrl, setEmbedImageUrl] = useState("");
  const [buttons, setButtons] = useState<LinkButton[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadChannels = useCallback(async () => {
    setLoadingChannels(true);
    try {
      const response = await fetch("/api/bot-chat/channels");
      if (!response.ok) {
        setStatusBanner({
          text: isTh ? "โหลดรายชื่อห้องไม่สำเร็จ" : "Failed to load channels",
          type: "error"
        });
        return;
      }
      const data = (await response.json()) as { channels: ChannelItem[] };
      setChannels(data.channels ?? []);
      setSelectedChannelId((prev) => prev || data.channels?.[0]?.id || "");
    } catch {
      setStatusBanner({
        text: isTh ? "เชื่อมต่อเซิร์ฟเวอร์เพื่อโหลดรายชื่อห้องไม่สำเร็จ" : "Network error while loading channels",
        type: "error"
      });
    } finally {
      setLoadingChannels(false);
    }
  }, [isTh]);

  const loadMessages = useCallback(async (channelId: string, silent = false) => {
    if (!channelId) {
      return;
    }
    if (!silent) {
      setLoadingMessages(true);
    }
    try {
      const response = await fetch(
        `/api/bot-chat/messages?channelId=${encodeURIComponent(channelId)}`,
        { cache: "no-store" }
      );
      if (!response.ok) {
        if (!silent) {
          setStatusBanner({
            text: isTh ? "โหลดข้อความในห้องไม่สำเร็จ" : "Failed to load channel messages",
            type: "error"
          });
        }
        return;
      }
      const data = (await response.json()) as { messages: ChatMessage[] };
      setMessages(data.messages ?? []);
    } finally {
      if (!silent) {
        setLoadingMessages(false);
      }
    }
  }, [isTh]);

  useEffect(() => {
    void loadChannels();
  }, [loadChannels]);

  const filteredChannels = useMemo(() => {
    const q = channelQuery.trim().toLowerCase();
    if (!q) {
      return channels;
    }
    return channels.filter(
      (ch) =>
        ch.name.toLowerCase().includes(q) || ch.categoryName.toLowerCase().includes(q)
    );
  }, [channels, channelQuery]);

  const groupedChannels = useMemo(() => {
    const groups = new Map<string, ChannelItem[]>();
    for (const ch of filteredChannels) {
      const list = groups.get(ch.categoryName) ?? [];
      list.push(ch);
      groups.set(ch.categoryName, list);
    }
    return Array.from(groups.entries());
  }, [filteredChannels]);

  const selectedChannel = channels.find((ch) => ch.id === selectedChannelId);
  const isSelectedForum = Boolean(selectedChannel?.isForum);

  const channelNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ch of channels) {
      map.set(ch.id, ch.name);
    }
    return map;
  }, [channels]);

  useEffect(() => {
    if (!selectedChannelId || isSelectedForum) {
      setMessages([]);
      return;
    }
    void loadMessages(selectedChannelId);
    if (!autoRefresh) {
      return;
    }
    const timer = window.setInterval(() => {
      void loadMessages(selectedChannelId, true);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [selectedChannelId, isSelectedForum, autoRefresh, loadMessages]);

  async function handleSend() {
    if (!selectedChannelId) {
      return;
    }
    const combinedText = `${content} ${embedDescription}`.toLowerCase();
    if (combinedText.includes("@everyone") || combinedText.includes("@here")) {
      const ok = window.confirm(
        isTh
          ? "ข้อความนี้มีการแท็ก @everyone หรือ @here ซึ่งจะแจ้งเตือนสมาชิกทั้งเซิร์ฟเวอร์ ยืนยันส่งในนามช้างน้อย CMU หรือไม่?"
          : "This message mentions @everyone or @here. Send to the whole server as ช้างน้อย CMU?"
      );
      if (!ok) {
        return;
      }
    }

    setSending(true);
    setStatusBanner(null);

    try {
      if (editingMsg) {
        const res = await fetch(`/api/bot-chat/messages/${encodeURIComponent(editingMsg.id)}`, {
          body: JSON.stringify({ channelId: selectedChannelId, content }),
          headers: { "Content-Type": "application/json" },
          method: "PATCH"
        });
        if (!res.ok) {
          throw new Error(isTh ? "แก้ไขข้อความไม่สำเร็จ" : "Failed to edit message");
        }
        setEditingMsg(null);
        setContent("");
        setStatusBanner({ text: isTh ? "แก้ไขข้อความเรียบร้อย" : "Message updated", type: "success" });
        await loadMessages(selectedChannelId, true);
        return;
      }

      if (isSelectedForum && !threadName.trim()) {
        throw new Error(isTh ? "กรุณาระบุชื่อกระทู้ฟอรั่ม" : "Please enter a forum thread title");
      }

      const form = new FormData();
      form.append("channelId", selectedChannelId);
      form.append("content", content);
      if (isSelectedForum) {
        form.append("isForumThread", "true");
        form.append("threadName", threadName.trim());
      }
      if (replyTo && !isSelectedForum) {
        form.append("replyToId", replyTo.id);
      }
      form.append("autoPin", autoPin && !isSelectedForum ? "true" : "false");

      if (mode === "embed") {
        form.append("embedTitle", embedTitle);
        form.append("embedDescription", embedDescription);
        form.append("embedColor", embedColor);
        form.append("embedFooter", embedFooter);
        form.append("embedImageUrl", embedImageUrl);
        form.append("buttons", JSON.stringify(buttons));
      }

      for (const file of files) {
        form.append("files", file);
      }

      const res = await fetch("/api/bot-chat/send", {
        body: form,
        method: "POST"
      });
      const json = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? (isTh ? "ส่งข้อความไม่สำเร็จ" : "Failed to send message"));
      }

      setContent("");
      setThreadName("");
      setReplyTo(null);
      setFiles([]);
      setAutoPin(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      if (mode === "embed") {
        setEmbedTitle("");
        setEmbedDescription("");
        setEmbedImageUrl("");
        setButtons([]);
      }
      setStatusBanner({
        text: isSelectedForum
          ? isTh
            ? "สร้างกระทู้ใหม่ในนาม ช้างน้อย CMU เรียบร้อยแล้ว!"
            : "Forum thread created as ช้างน้อย CMU!"
          : isTh
            ? "ส่งข้อความในนาม ช้างน้อย CMU เรียบร้อยแล้ว!"
            : "Sent as ช้างน้อย CMU!",
        type: "success"
      });
      if (!isSelectedForum) {
        await loadMessages(selectedChannelId, true);
      }
    } catch (error) {
      setStatusBanner({
        text: error instanceof Error ? error.message : "Error",
        type: "error"
      });
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(messageId: string) {
    if (!selectedChannelId) {
      return;
    }
    if (
      !window.confirm(
        isTh ? "ยืนยันลบข้อความนี้จากห้อง Discord?" : "Delete this message from Discord?"
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/bot-chat/messages/${encodeURIComponent(messageId)}?channelId=${encodeURIComponent(selectedChannelId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
        setStatusBanner({ text: isTh ? "ลบข้อความเรียบร้อย" : "Message deleted", type: "success" });
      } else {
        setStatusBanner({ text: isTh ? "ลบข้อความไม่สำเร็จ" : "Failed to delete message", type: "error" });
      }
    } catch {
      setStatusBanner({ text: isTh ? "เกิดข้อผิดพลาดระหว่างลบข้อความ" : "Network error deleting message", type: "error" });
    }
  }

  async function handleTogglePin(msg: ChatMessage) {
    if (!selectedChannelId) {
      return;
    }
    try {
      const res = await fetch("/api/bot-chat/pins", {
        body: JSON.stringify({
          channelId: selectedChannelId,
          messageId: msg.id,
          pin: !msg.pinned
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST"
      });
      if (res.ok) {
        setStatusBanner({
          text: msg.pinned
            ? isTh ? "ยกเลิกปักหมุดข้อความแล้ว" : "Message unpinned"
            : isTh ? "ปักหมุดข้อความแล้ว" : "Message pinned",
          type: "success"
        });
        await loadMessages(selectedChannelId, true);
      } else {
        setStatusBanner({
          text: isTh ? "เปลี่ยนสถานะการปักหมุดไม่สำเร็จ" : "Failed to update pin status",
          type: "error"
        });
      }
    } catch {
      setStatusBanner({
        text: isTh ? "เกิดข้อผิดพลาดระหว่างเปลี่ยนสถานะปักหมุด" : "Network error updating pin status",
        type: "error"
      });
    }
  }

  return (
    <div className="botchat-grid">
      <button
        className="botchat-mobile-channel-toggle button button-secondary"
        onClick={() => setMobileChannelsOpen((prev) => !prev)}
        type="button"
      >
        <span>
          {selectedChannel?.isForum ? "🗂" : "#"}{" "}
          {selectedChannel?.name ?? (isTh ? "เลือกห้องแชท" : "Select a channel")}
        </span>
        <span>{mobileChannelsOpen ? "▲" : "▾"}</span>
      </button>

      {/* Left: Channel Selector */}
      <aside className={`panel botchat-channels${mobileChannelsOpen ? " botchat-channels-open" : ""}`}>
        <input
          onChange={(e) => setChannelQuery(e.target.value)}
          placeholder={isTh ? "ค้นหาห้องแชท / ฟอรั่ม..." : "Search channels / forums..."}
          type="search"
          value={channelQuery}
        />
        <div className="botchat-channel-list">
          {loadingChannels && channels.length === 0 ? (
            <p className="muted" style={{ fontSize: 13, padding: "12px 6px" }}>
              {isTh ? "กำลังโหลดรายชื่อห้อง..." : "Loading channels..."}
            </p>
          ) : groupedChannels.length === 0 ? (
            <p className="muted" style={{ fontSize: 13, padding: "12px 6px" }}>
              {isTh ? "ไม่พบห้องที่ค้นหา" : "No matching channels"}
            </p>
          ) : (
            groupedChannels.map(([categoryName, items]) => (
            <div key={categoryName} style={{ marginTop: 10 }}>
              <div className="nav-group-label" style={{ paddingLeft: 6 }}>
                {categoryName}
              </div>
              {items.map((ch) => (
                <button
                  className={`botchat-channel-btn${selectedChannelId === ch.id ? " botchat-channel-active" : ""}`}
                  key={ch.id}
                  onClick={() => {
                    setSelectedChannelId(ch.id);
                    setReplyTo(null);
                    setEditingMsg(null);
                    setMobileChannelsOpen(false);
                  }}
                  type="button"
                >
                  <span>{ch.isForum ? "🗂" : "#"}</span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{ch.name}</span>
                </button>
              ))}
            </div>
          ))
          )}
        </div>
      </aside>

      {/* Right: Message Feed + Composer */}
      <section className="panel botchat-main">
        <div className="botchat-topbar">
          <div>
            <strong style={{ fontSize: 16 }}>
              # {selectedChannel?.name ?? (isTh ? "เลือกห้องแชท" : "Select a channel")}
            </strong>
            <div className="sub-meta">
              {selectedChannel?.categoryName ?? ""} ·{" "}
              {isTh ? "ส่งในนาม ช้างน้อย CMU" : "Sending as ช้างน้อย CMU"}
            </div>
          </div>
          <div className="header-list">
            <label className="checkbox-row" style={{ fontSize: 12.5 }}>
              <input
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                type="checkbox"
              />
              <span>{isTh ? "รีเฟรชอัตโนมัติ (8 วิ)" : "Auto-refresh (8s)"}</span>
            </label>
            <button
              className="button button-secondary button-sm"
              onClick={() => void loadMessages(selectedChannelId)}
              type="button"
            >
              ↻ {isTh ? "รีเฟรช" : "Refresh"}
            </button>
          </div>
        </div>

        {statusBanner ? (
          <div className={`message message-${statusBanner.type}`} style={{ marginBottom: 12 }}>
            {statusBanner.text}
          </div>
        ) : null}

        <div className="botchat-feed">
          {isSelectedForum ? (
            <div className="botchat-forum-hint">
              <strong>
                {isTh
                  ? "🗂 ห้องนี้เป็นฟอรั่ม (Forum Channel)"
                  : "🗂 This is a Forum Channel"}
              </strong>
              <p className="muted" style={{ marginTop: 6 }}>
                {isTh
                  ? "กรอกชื่อกระทู้และเนื้อหาด้านล่าง เพื่อสร้างกระทู้ใหม่ในนาม ช้างน้อย CMU ได้ทันทีครับ"
                  : "Enter a thread title and message below to start a new forum thread as ช้างน้อย CMU."}
              </p>
            </div>
          ) : loadingMessages ? (
            <p className="muted">{isTh ? "กำลังโหลดข้อความ..." : "Loading messages..."}</p>
          ) : messages.length === 0 ? (
            <p className="muted">{isTh ? "ยังไม่มีข้อความในห้องนี้" : "No messages yet."}</p>
          ) : (
            messages.map((msg) => (
              <div className={`botchat-msg${msg.author.isSelfBot ? " botchat-msg-self" : ""}`} key={msg.id}>
                <div className="botchat-avatar">
                  {msg.author.avatarUrl ? (
                    <img alt={msg.author.displayName} src={msg.author.avatarUrl} />
                  ) : (
                    <span>{(msg.author.displayName || "?").slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <div className="botchat-msg-body">
                  <div className="botchat-msg-meta">
                    <strong>{msg.author.displayName}</strong>
                    {msg.author.bot ? <span className="bot-tag">APP</span> : null}
                    {msg.pinned ? <span className="header-chip">📌</span> : null}
                    <span className="sub-meta">
                      {new Date(msg.timestamp).toLocaleString(isTh ? "th-TH" : "en-US")}
                    </span>
                  </div>
                  {msg.content ? (
                    <div className="botchat-msg-text">
                      {renderDiscordMarkdown(msg.content, channelNameMap)}
                    </div>
                  ) : null}
                  {msg.embeds.map((embed, idx) => (
                    <div
                      className="discord-embed-preview"
                      key={idx}
                      style={{ borderLeftColor: intToHex(embed.color) }}
                    >
                      {embed.title ? <div className="discord-embed-title">{embed.title}</div> : null}
                      {embed.description ? (
                        <div className="discord-embed-desc">
                          {renderDiscordMarkdown(embed.description, channelNameMap)}
                        </div>
                      ) : null}
                      {embed.image?.url ? (
                        <img
                          alt="embed"
                          className="discord-embed-img"
                          src={embed.image.url}
                        />
                      ) : null}
                      {embed.footer?.text ? (
                        <div className="discord-embed-footer">{embed.footer.text}</div>
                      ) : null}
                    </div>
                  ))}
                  {msg.attachments.length > 0 ? (
                    <div className="botchat-attachments">
                      {msg.attachments.map((att) => (
                        <a
                          className="header-chip"
                          href={att.url}
                          key={att.id}
                          rel="noreferrer"
                          target="_blank"
                        >
                          📎 {att.filename}
                        </a>
                      ))}
                    </div>
                  ) : null}
                  <div className="botchat-msg-actions">
                    <button
                      onClick={() => {
                        setReplyTo(msg);
                        setEditingMsg(null);
                      }}
                      type="button"
                    >
                      ↩ {isTh ? "ตอบกลับ" : "Reply"}
                    </button>
                    <button onClick={() => void handleTogglePin(msg)} type="button">
                      📌 {msg.pinned ? (isTh ? "ถอนหมุด" : "Unpin") : isTh ? "ปักหมุด" : "Pin"}
                    </button>
                    {msg.author.isSelfBot ? (
                      <>
                        <button
                          onClick={() => {
                            setEditingMsg(msg);
                            setReplyTo(null);
                            setMode("chat");
                            setContent(msg.content);
                          }}
                          type="button"
                        >
                          ✏️ {isTh ? "แก้ไข" : "Edit"}
                        </button>
                        <button
                          className="botchat-action-danger"
                          onClick={() => void handleDelete(msg.id)}
                          type="button"
                        >
                          🗑 {isTh ? "ลบ" : "Delete"}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Composer */}
        <div className="botchat-composer">
          <div className="tabs-bar" style={{ marginBottom: 10 }}>
            <button
              className={`tab-link${mode === "chat" ? " tab-link-active" : ""}`}
              onClick={() => setMode("chat")}
              type="button"
            >
              💬 {isTh ? "แชทปกติ" : "Quick Chat"}
            </button>
            <button
              className={`tab-link${mode === "embed" ? " tab-link-active" : ""}`}
              onClick={() => {
                setEditingMsg(null);
                setMode("embed");
              }}
              type="button"
            >
              📢 {isTh ? "ประกาศ Embed + ปุ่มลิงก์" : "Embed Builder"}
            </button>
          </div>

          {replyTo ? (
            <div className="botchat-reply-bar">
              <span>
                ↩ {isTh ? "กำลังตอบกลับ" : "Replying to"} <strong>{replyTo.author.displayName}</strong>:{" "}
                {replyTo.content.slice(0, 60)}
              </span>
              <button
                aria-label={isTh ? "ยกเลิกการตอบกลับ" : "Cancel reply"}
                onClick={() => setReplyTo(null)}
                type="button"
              >
                ✕
              </button>
            </div>
          ) : null}
          {editingMsg ? (
            <div className="botchat-reply-bar">
              <span>
                ✏️ {isTh ? "กำลังแก้ไขข้อความของบอท" : "Editing bot message"}
              </span>
              <button
                aria-label={isTh ? "ยกเลิกการแก้ไข" : "Cancel edit"}
                onClick={() => {
                  setEditingMsg(null);
                  setContent("");
                }}
                type="button"
              >
                ✕
              </button>
            </div>
          ) : null}

          {isSelectedForum ? (
            <label className="field" style={{ marginBottom: 10 }}>
              {isTh ? "ชื่อกระทู้ใหม่ (Forum Thread Title)" : "New Forum Thread Title"}
              <input
                maxLength={100}
                onChange={(e) => setThreadName(e.target.value)}
                placeholder={isTh ? "เช่น 🛡️ นโยบายชุมชน & การยืนยันตัวตน" : "Thread title..."}
                value={threadName}
              />
            </label>
          ) : null}

          <textarea
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              isTh
                ? "พิมพ์ข้อความในนาม ช้างน้อย CMU (รองรับ Markdown, **ตัวหนา**, <#channelId>, @everyone)..."
                : "Type message as ช้างน้อย CMU (supports Markdown)..."
            }
            rows={mode === "embed" ? 2 : 3}
            style={{ minHeight: 72 }}
            value={content}
          />

          {mode === "embed" ? (
            <div className="botchat-embed-editor">
              <div className="form-grid">
                <label className="field">
                  {isTh ? "หัวข้อประกาศ (Title)" : "Embed Title"}
                  <input
                    onChange={(e) => setEmbedTitle(e.target.value)}
                    placeholder={isTh ? "เช่น 📢 ประกาศสำคัญจากทีมงาน" : "Announcement Title"}
                    value={embedTitle}
                  />
                </label>
                <label className="field">
                  {isTh ? "สีแถบซ้าย" : "Accent Color"}
                  <div className="header-list">
                    <input
                      onChange={(e) => setEmbedColor(e.target.value)}
                      style={{ height: 38, padding: 2, width: 48 }}
                      type="color"
                      value={embedColor}
                    />
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        aria-label={preset.label}
                        key={preset.hex}
                        onClick={() => setEmbedColor(preset.hex)}
                        style={{
                          background: preset.hex,
                          border: embedColor === preset.hex ? "2px solid var(--text-primary)" : "0",
                          borderRadius: "50%",
                          cursor: "pointer",
                          height: 22,
                          width: 22
                        }}
                        title={preset.label}
                        type="button"
                      />
                    ))}
                  </div>
                </label>
                <label className="field field-full">
                  {isTh ? "เนื้อหา Embed (Description)" : "Embed Description"}
                  <textarea
                    onChange={(e) => setEmbedDescription(e.target.value)}
                    placeholder={isTh ? "รายละเอียดประกาศ..." : "Details..."}
                    rows={3}
                    style={{ minHeight: 84 }}
                    value={embedDescription}
                  />
                </label>
                <label className="field">
                  {isTh ? "รูปแบนเนอร์ URL (ถ้ามี)" : "Banner Image URL (optional)"}
                  <input
                    aria-label={isTh ? "URL รูปแบนเนอร์ Embed" : "Embed banner image URL"}
                    onChange={(e) => setEmbedImageUrl(e.target.value)}
                    placeholder="https://example.com/banner.png"
                    type="url"
                    value={embedImageUrl}
                  />
                </label>
                <label className="field">
                  {isTh ? "ข้อความท้าย (Footer)" : "Footer"}
                  <input
                    onChange={(e) => setEmbedFooter(e.target.value)}
                    value={embedFooter}
                  />
                </label>
              </div>

              <div style={{ marginTop: 10 }}>
                <div className="header-list" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                  <span className="muted" style={{ fontSize: 12.5 }}>
                    {isTh ? "ปุ่มลิงก์ด้านล่าง (สูงสุด 5 ปุ่ม)" : "Link Buttons (max 5)"}
                  </span>
                  {buttons.length < 5 ? (
                    <button
                      className="button button-secondary button-sm"
                      onClick={() => setButtons((prev) => [...prev, { label: "", url: "" }])}
                      type="button"
                    >
                      + {isTh ? "เพิ่มปุ่มลิงก์" : "Add button"}
                    </button>
                  ) : null}
                </div>
                {buttons.map((btn, idx) => (
                  <div className="header-list" key={idx} style={{ marginBottom: 6 }}>
                    <input
                      aria-label={isTh ? `ชื่อปุ่มลิงก์ที่ ${idx + 1}` : `Link button ${idx + 1} label`}
                      onChange={(e) =>
                        setButtons((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                      placeholder={isTh ? "ชื่อปุ่ม" : "Label"}
                      style={{ flex: 1, minWidth: 120 }}
                      value={btn.label}
                    />
                    <input
                      aria-label={isTh ? `URL ปุ่มลิงก์ที่ ${idx + 1}` : `Link button ${idx + 1} URL`}
                      onChange={(e) =>
                        setButtons((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item))
                        )
                      }
                      placeholder="https://paolearn.salapaostudio.com"
                      style={{ flex: 2, minWidth: 180 }}
                      type="url"
                      value={btn.url}
                    />
                    <button
                      aria-label={isTh ? `ลบปุ่มลิงก์ที่ ${idx + 1}` : `Remove link button ${idx + 1}`}
                      className="button button-danger button-sm"
                      onClick={() => setButtons((prev) => prev.filter((_, i) => i !== idx))}
                      type="button"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              {embedTitle || embedDescription || embedImageUrl ? (
                <div style={{ marginTop: 12 }}>
                  <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>
                    {isTh ? "ตัวอย่างก่อนส่ง (Live Preview):" : "Live Preview:"}
                  </div>
                  <div className="discord-embed-preview" style={{ borderLeftColor: embedColor }}>
                    {embedTitle ? <div className="discord-embed-title">{embedTitle}</div> : null}
                    {embedDescription ? (
                      <div className="discord-embed-desc">
                        {renderDiscordMarkdown(embedDescription, channelNameMap)}
                      </div>
                    ) : null}
                    {embedImageUrl ? (
                      <img alt="preview" className="discord-embed-img" src={embedImageUrl} />
                    ) : null}
                    {embedFooter ? (
                      <div className="discord-embed-footer">{embedFooter}</div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="botchat-send-row">
            <div className="header-list">
              {!editingMsg ? (
                <>
                  <input
                    className="botchat-file-hidden"
                    id="botchat-file-input"
                    multiple
                    onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                    ref={fileInputRef}
                    type="file"
                  />
                  <label className="botchat-upload-btn" htmlFor="botchat-file-input">
                    📎{" "}
                    {files.length > 0
                      ? isTh
                        ? `แนบแล้ว ${files.length} ไฟล์`
                        : `${files.length} file(s) selected`
                      : isTh
                        ? "แนบรูปภาพ / ไฟล์"
                        : "Attach files"}
                  </label>
                  {files.length > 0 ? (
                    <button
                      className="button button-secondary button-sm"
                      onClick={() => {
                        setFiles([]);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                      type="button"
                    >
                      ✕
                    </button>
                  ) : null}
                  {!isSelectedForum ? (
                    <label className="checkbox-row" style={{ fontSize: 12.5 }}>
                      <input
                        checked={autoPin}
                        onChange={(e) => setAutoPin(e.target.checked)}
                        type="checkbox"
                      />
                      <span>{isTh ? "ปักหมุดอัตโนมัติ" : "Auto-pin"}</span>
                    </label>
                  ) : null}
                </>
              ) : null}
            </div>
            <button
              className="button"
              disabled={sending || !selectedChannelId || (isSelectedForum && !threadName.trim())}
              onClick={() => void handleSend()}
              type="button"
            >
              {sending
                ? isTh
                  ? "กำลังส่ง..."
                  : "Sending..."
                : editingMsg
                  ? isTh
                    ? "บันทึกการแก้ไข"
                    : "Save edit"
                  : isSelectedForum
                    ? isTh
                      ? "🗂 สร้างกระทู้ในนามบอท"
                      : "🗂 Create Forum Thread"
                    : isTh
                      ? "🚀 ส่งในนามบอท"
                      : "🚀 Send as Bot"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
