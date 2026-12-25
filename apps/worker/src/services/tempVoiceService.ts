import type { SupabaseFetchClient } from "./supabaseClient.js";

export type TempVoiceRecord = {
  channel_id: string;
  created_at: string;
  guild_id: string;
  is_locked: boolean;
  mode: "general" | "study";
  owner_id: string;
  user_limit: number;
};

export async function getOwnedTempVoiceChannel(
  supabase: SupabaseFetchClient,
  guildId: string,
  ownerId: string
): Promise<TempVoiceRecord | null> {
  const rows = await supabase.request<TempVoiceRecord[]>(
    `temp_voice_channels?guild_id=eq.${encodeURIComponent(guildId)}&owner_id=eq.${encodeURIComponent(ownerId)}&order=created_at.desc&limit=1`
  );
  return rows[0] ?? null;
}

export async function updateTempVoiceState(
  supabase: SupabaseFetchClient,
  channelId: string,
  patch: { is_locked?: boolean; user_limit?: number }
): Promise<void> {
  await supabase.request(`temp_voice_channels?channel_id=eq.${encodeURIComponent(channelId)}`, {
    body: JSON.stringify({
      ...patch,
      updated_at: new Date().toISOString()
    }),
    headers: { Prefer: "return=minimal" },
    method: "PATCH"
  });
}
