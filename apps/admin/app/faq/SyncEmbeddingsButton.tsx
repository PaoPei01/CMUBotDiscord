"use client";

import { useState } from "react";

import type { AdminLang } from "../lib/i18n";

type SyncResponse = {
  error?: string;
  failed?: number;
  generated?: number;
  model?: string;
  skipped?: number;
  total?: number;
};

export function SyncEmbeddingsButton({ lang = "th" }: { lang?: AdminLang }) {
  const isTh = lang === "th";
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [message, setMessage] = useState<string>("");

  async function handleSync() {
    setStatus("running");
    setMessage("");

    try {
      const response = await fetch("/api/embeddings/sync", { method: "POST" });
      const data = (await response.json()) as SyncResponse;

      if (!response.ok || data.error) {
        setStatus("error");
        setMessage(data.error ?? `Sync failed (HTTP ${response.status})`);
        return;
      }

      setStatus("done");
      setMessage(
        isTh
          ? `ซิงก์ใหม่ ${data.generated ?? 0} รายการ, ข้ามของเดิม ${data.skipped ?? 0} (ผิดพลาด ${data.failed ?? 0})`
          : `Synced ${data.generated ?? 0} new, ${data.skipped ?? 0} cached (${data.failed ?? 0} failed)`
      );
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : isTh
            ? "ซิงก์ embeddings ไม่สำเร็จ"
            : "Failed to sync embeddings"
      );
    }
  }

  return (
    <div style={{ alignItems: "flex-end", display: "flex", flexDirection: "column", gap: "4px" }}>
      <button
        className="button button-secondary"
        disabled={status === "running"}
        onClick={() => void handleSync()}
        type="button"
      >
        {status === "running"
          ? isTh
            ? "กำลังซิงก์..."
            : "Syncing..."
          : isTh
            ? "ซิงก์ AI Embeddings"
            : "Sync Vector Embeddings"}
      </button>
      {message ? (
        <span
          className={`sync-btn-status${status === "error" ? " sync-btn-status-error" : ""}`}
        >
          {message}
        </span>
      ) : null}
    </div>
  );
}
