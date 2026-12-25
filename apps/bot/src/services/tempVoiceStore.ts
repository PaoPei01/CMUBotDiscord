export type TempVoiceMode = "general" | "study";

export type GuildTempVoiceSettings = {
  temp_voice_category_id: string | null;
  temp_voice_creator_channel_id: string | null;
  temp_voice_study_channel_id: string | null;
};

export type TempVoiceChannelRow = {
  channel_id: string;
  created_at?: string;
  guild_id: string;
  is_locked: boolean;
  mode: TempVoiceMode;
  owner_id: string;
  user_limit: number;
};

export type TempVoiceStore = {
  deleteTempVoiceChannel(channelId: string): Promise<void>;
  getGuildTempVoiceConfig(guildId: string): Promise<GuildTempVoiceSettings | null>;
  getTempVoiceChannel(channelId: string): Promise<TempVoiceChannelRow | null>;
  insertTempVoiceChannel(input: {
    channelId: string;
    guildId: string;
    mode: TempVoiceMode;
    ownerId: string;
    userLimit: number;
  }): Promise<void>;
  listTempVoiceChannels(guildId: string): Promise<TempVoiceChannelRow[]>;
};

const CONFIG_CACHE_TTL_MS = 60_000;

export function createSupabaseTempVoiceStore({
  serviceRoleKey,
  supabaseUrl
}: {
  serviceRoleKey: string;
  supabaseUrl: string;
}): TempVoiceStore {
  const baseUrl = supabaseUrl.replace(/\/$/u, "");
  const configCache = new Map<
    string,
    { expiresAt: number; value: GuildTempVoiceSettings | null }
  >();

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("apikey", serviceRoleKey);
    headers.set("Authorization", `Bearer ${serviceRoleKey}`);
    headers.set("Content-Type", "application/json");

    const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...init,
      headers
    });

    if (!response.ok) {
      throw new Error(`Supabase temp voice request failed with status ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    if (!text.trim()) {
      return undefined as T;
    }

    return JSON.parse(text) as T;
  }

  return {
    async getGuildTempVoiceConfig(guildId: string): Promise<GuildTempVoiceSettings | null> {
      const cached = configCache.get(guildId);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
      }

      const rows = await request<GuildTempVoiceSettings[]>(
        `guild_settings?guild_id=eq.${encodeURIComponent(guildId)}&select=temp_voice_category_id,temp_voice_creator_channel_id,temp_voice_study_channel_id&limit=1`
      );
      const value = rows[0] ?? null;
      configCache.set(guildId, {
        expiresAt: Date.now() + CONFIG_CACHE_TTL_MS,
        value
      });
      return value;
    },

    async insertTempVoiceChannel(input): Promise<void> {
      await request("temp_voice_channels", {
        body: JSON.stringify({
          channel_id: input.channelId,
          guild_id: input.guildId,
          is_locked: false,
          mode: input.mode,
          owner_id: input.ownerId,
          user_limit: input.userLimit
        }),
        headers: { Prefer: "return=minimal" },
        method: "POST"
      });
    },

    async getTempVoiceChannel(channelId: string): Promise<TempVoiceChannelRow | null> {
      const rows = await request<TempVoiceChannelRow[]>(
        `temp_voice_channels?channel_id=eq.${encodeURIComponent(channelId)}&limit=1`
      );
      return rows[0] ?? null;
    },

    async listTempVoiceChannels(guildId: string): Promise<TempVoiceChannelRow[]> {
      return request<TempVoiceChannelRow[]>(
        `temp_voice_channels?guild_id=eq.${encodeURIComponent(guildId)}`
      );
    },

    async deleteTempVoiceChannel(channelId: string): Promise<void> {
      await request(`temp_voice_channels?channel_id=eq.${encodeURIComponent(channelId)}`, {
        headers: { Prefer: "return=minimal" },
        method: "DELETE"
      });
    }
  };
}
