import type { WorkerEnv } from "../env.js";
import { archiveThreadChannel, sendChannelMessage } from "./discordRest.js";
import { createSupabaseClient } from "./supabaseClient.js";

export const PARTNER_LISTING_ARCHIVE_DAYS = 60;
export const PARTNER_ARCHIVE_BATCH_LIMIT = 20;

export type PartnerListingArchiveRow = {
  created_at: string;
  forum_thread_id: string | null;
  id: string;
  listing_type: "sheet" | "dorm";
  title: string;
};

export type PartnerArchiveResult = {
  archivedCount: number;
  checkedCount: number;
  errors: string[];
};

export async function runPartnerListingArchiveCron(
  env: WorkerEnv,
  nowMs: number = Date.now()
): Promise<PartnerArchiveResult> {
  const supabase = createSupabaseClient(env);
  const cutoffIso = new Date(
    nowMs - PARTNER_LISTING_ARCHIVE_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  const rows = await supabase.request<PartnerListingArchiveRow[]>(
    `partner_listings?status=eq.active&created_at=lte.${encodeURIComponent(cutoffIso)}&select=id,listing_type,title,forum_thread_id,created_at&order=created_at.asc&limit=${PARTNER_ARCHIVE_BATCH_LIMIT}`
  );

  let archivedCount = 0;
  const errors: string[] = [];

  for (const row of rows) {
    try {
      if (row.forum_thread_id && env.DISCORD_BOT_TOKEN) {
        const label = row.listing_type === "sheet" ? "ประกาศชีทสรุป" : "ประกาศหอพัก/รูมเมท";
        try {
          await sendChannelMessage({
            botToken: env.DISCORD_BOT_TOKEN,
            channelId: row.forum_thread_id,
            payload: {
              content: `🗂️ ปิดเก็บกระทู้อัตโนมัติเนื่องจาก${label}นี้มีอายุเกิน **${PARTNER_LISTING_ARCHIVE_DAYS} วัน** แล้วครับ หากยังมีของหรือห้องว่างอยู่สามารถลงประกาศใหม่ได้ทุกเมื่อเลย!`
            }
          });
        } catch {
          // Thread may already be deleted or archived; proceed to archive/close status.
        }

        try {
          await archiveThreadChannel({
            botToken: env.DISCORD_BOT_TOKEN,
            threadId: row.forum_thread_id
          });
        } catch (threadErr) {
          errors.push(
            `thread ${row.forum_thread_id}: ${threadErr instanceof Error ? threadErr.message : String(threadErr)}`
          );
        }
      }

      await supabase.request(`partner_listings?id=eq.${encodeURIComponent(row.id)}`, {
        body: JSON.stringify({ status: "closed" }),
        headers: { Prefer: "return=minimal" },
        method: "PATCH"
      });
      archivedCount += 1;
    } catch (error) {
      errors.push(
        `listing ${row.id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  return {
    archivedCount,
    checkedCount: rows.length,
    errors
  };
}
