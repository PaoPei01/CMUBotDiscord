import type { DiscordChannelMessage } from "./discordRest.js";
import type { SupabaseFetchClient } from "./supabaseClient.js";

export type TicketCategory = "general" | "partner" | "report" | "verify";

export type TicketRecord = {
  category: string;
  channel_id: string;
  claimed_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  created_at: string;
  guild_id: string;
  id: string;
  opener_id: string;
  status: "open" | "closed";
  subject: string;
  ticket_number: number;
  transcript_markdown: string | null;
};

export function sanitizeTicketChannelName(category: string, userId: string): string {
  const safeCategory = category.toLowerCase().replace(/[^a-z0-9]/gu, "").slice(0, 12) || "ticket";
  const suffix = userId.slice(-4);
  return `ticket-${safeCategory}-${suffix}`;
}

export function buildTranscriptMarkdown({
  channelName,
  messages,
  ticket
}: {
  channelName: string;
  messages: DiscordChannelMessage[];
  ticket: Pick<TicketRecord, "category" | "opener_id" | "subject" | "ticket_number">;
}): string {
  const chronological = [...messages].reverse();
  const header = [
    `# Ticket #${ticket.ticket_number} (${channelName})`,
    `- **Category:** ${ticket.category}`,
    `- **Opener:** ${ticket.opener_id}`,
    `- **Subject:** ${ticket.subject}`,
    `- **Exported At:** ${new Date().toISOString()}`,
    "",
    "---",
    ""
  ];

  const lines = chronological.map((msg) => {
    const time = msg.timestamp.slice(0, 19).replace("T", " ");
    const tag = msg.author.bot ? "[BOT]" : "";
    const body = msg.content.trim() || "(embed / attachment)";
    return `[${time}] **${msg.author.username}**${tag}: ${body}`;
  });

  return [...header, ...lines].join("\n");
}

export async function createTicketRecord(
  supabase: SupabaseFetchClient,
  input: {
    category: TicketCategory;
    channelId: string;
    guildId: string;
    openerId: string;
    subject: string;
  }
): Promise<TicketRecord> {
  const rows = await supabase.request<TicketRecord[]>("tickets", {
    body: JSON.stringify({
      category: input.category,
      channel_id: input.channelId,
      guild_id: input.guildId,
      opener_id: input.openerId,
      status: "open",
      subject: input.subject
    }),
    headers: {
      Prefer: "return=representation"
    },
    method: "POST"
  });

  const created = rows[0];
  if (!created) {
    throw new Error("Ticket creation returned no row");
  }
  return created;
}

export async function getTicketByChannelId(
  supabase: SupabaseFetchClient,
  channelId: string
): Promise<TicketRecord | null> {
  const rows = await supabase.request<TicketRecord[]>(
    `tickets?channel_id=eq.${encodeURIComponent(channelId)}&limit=1`
  );
  return rows[0] ?? null;
}

export async function findOpenTicketByOpener(
  supabase: SupabaseFetchClient,
  guildId: string,
  openerId: string
): Promise<TicketRecord | null> {
  const rows = await supabase.request<TicketRecord[]>(
    `tickets?guild_id=eq.${encodeURIComponent(guildId)}&opener_id=eq.${encodeURIComponent(openerId)}&status=eq.open&order=created_at.desc&limit=1`
  );
  return rows[0] ?? null;
}

export async function claimTicketRecord(
  supabase: SupabaseFetchClient,
  ticketId: string,
  staffUserId: string
): Promise<void> {
  await supabase.request(`tickets?id=eq.${encodeURIComponent(ticketId)}`, {
    body: JSON.stringify({ claimed_by: staffUserId }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}

export async function closeTicketRecord(
  supabase: SupabaseFetchClient,
  input: {
    closedBy: string;
    ticketId: string;
    transcriptMarkdown: string;
  }
): Promise<void> {
  await supabase.request(`tickets?id=eq.${encodeURIComponent(input.ticketId)}`, {
    body: JSON.stringify({
      closed_at: new Date().toISOString(),
      closed_by: input.closedBy,
      status: "closed",
      transcript_markdown: input.transcriptMarkdown
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}
