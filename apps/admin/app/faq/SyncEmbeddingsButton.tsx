"use client";

import { useState } from "react";

type SyncResponse = {
  error?: string;
  failed?: number;
  generated?: number;
  model?: string;
  skipped?: number;
  total?: number;
};

export function SyncEmbeddingsButton() {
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
        `Synced ${data.generated ?? 0} new, ${data.skipped ?? 0} cached (${data.failed ?? 0} failed) — ${data.model ?? "gemini-embedding-001"}`
      );
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Failed to sync embeddings");
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
      <button
        className="button button-secondary"
        disabled={status === "running"}
        onClick={() => void handleSync()}
        type="button"
      >
        {status === "running" ? "Syncing..." : "Sync Vector Embeddings"}
      </button>
      {message ? (
        <span
          className="muted"
          style={{
            color: status === "error" ? "#9b1c1c" : "#176c38",
            fontSize: "12px"
          }}
        >
          {message}
        </span>
      ) : null}
    </div>
  );
}
