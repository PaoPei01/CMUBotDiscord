import type { VoiceState } from "discord.js";
import { describe, expect, it, vi } from "vitest";

import {
  buildTempVoiceChannelName,
  handleVoiceStateUpdate,
  resolveTriggerMode
} from "../src/services/tempVoiceManager.js";
import type { TempVoiceStore } from "../src/services/tempVoiceStore.js";

function createMockLogger() {
  return {
    debug: vi.fn(),
    error: vi.fn(),
    fatal: vi.fn(),
    info: vi.fn(),
    trace: vi.fn(),
    warn: vi.fn()
  };
}

function createMockStore(overrides: Partial<TempVoiceStore> = {}): TempVoiceStore {
  return {
    deleteTempVoiceChannel: vi.fn().mockResolvedValue(undefined),
    getGuildTempVoiceConfig: vi.fn().mockResolvedValue(null),
    getTempVoiceChannel: vi.fn().mockResolvedValue(null),
    insertTempVoiceChannel: vi.fn().mockResolvedValue(undefined),
    listTempVoiceChannels: vi.fn().mockResolvedValue([]),
    ...overrides
  };
}

describe("tempVoiceManager helpers", () => {
  it("formats Thai/English names and truncates to 100 chars", () => {
    expect(buildTempVoiceChannelName("น้องจิน", "general")).toBe("🔊 ห้องของ น้องจิน");
    expect(buildTempVoiceChannelName("  Midterm   Study ", "study")).toBe(
      "📚 Study | Midterm Study"
    );
    expect(buildTempVoiceChannelName("   ", "general")).toBe("🔊 ห้องของ Member");

    const veryLong = "A".repeat(150);
    expect(buildTempVoiceChannelName(veryLong, "general").length).toBeLessThanOrEqual(100);
    expect(buildTempVoiceChannelName(veryLong, "study").length).toBeLessThanOrEqual(100);
  });

  it("resolves general vs study trigger channels", () => {
    const cfg = { creatorChannelId: "chan-gen", studyChannelId: "chan-study" };
    expect(resolveTriggerMode("chan-gen", cfg)).toBe("general");
    expect(resolveTriggerMode("chan-study", cfg)).toBe("study");
    expect(resolveTriggerMode("chan-other", cfg)).toBeNull();
    expect(resolveTriggerMode(null, cfg)).toBeNull();
  });
});

describe("handleVoiceStateUpdate", () => {
  it("creates a temp voice channel, moves member, and inserts record on creator join", async () => {
    const createdChannel = {
      delete: vi.fn().mockResolvedValue(undefined),
      id: "temp-123"
    };
    const createChannel = vi.fn().mockResolvedValue(createdChannel);
    const setChannel = vi.fn().mockResolvedValue(undefined);
    const insertTempVoiceChannel = vi.fn().mockResolvedValue(undefined);
    const store = createMockStore({ insertTempVoiceChannel });
    const logger = createMockLogger();

    const oldState = {
      channel: null,
      channelId: null,
      guild: { id: "guild-1" }
    } as unknown as VoiceState;

    const newState = {
      channel: { parentId: "cat-1" },
      channelId: "creator-1",
      guild: {
        channels: { create: createChannel },
        id: "guild-1"
      },
      member: {
        displayName: "Jin",
        id: "user-1",
        voice: { setChannel }
      }
    } as unknown as VoiceState;

    await handleVoiceStateUpdate(oldState, newState, {
      fallbackConfig: {
        categoryId: "cat-1",
        creatorChannelId: "creator-1",
        enabled: true,
        studyChannelId: "study-1"
      },
      logger,
      store
    });

    expect(createChannel).toHaveBeenCalledTimes(1);
    expect(setChannel).toHaveBeenCalledWith(createdChannel);
    expect(insertTempVoiceChannel).toHaveBeenCalledWith({
      channelId: "temp-123",
      guildId: "guild-1",
      mode: "general",
      ownerId: "user-1",
      userLimit: 0
    });
  });

  it("deletes empty managed temp voice channel and store record on leave", async () => {
    const deleteChannel = vi.fn().mockResolvedValue(undefined);
    const deleteTempVoiceChannel = vi.fn().mockResolvedValue(undefined);
    const store = createMockStore({
      deleteTempVoiceChannel,
      getTempVoiceChannel: vi.fn().mockResolvedValue({
        channel_id: "temp-123",
        guild_id: "guild-1",
        is_locked: false,
        mode: "general",
        owner_id: "user-1",
        user_limit: 0
      })
    });
    const logger = createMockLogger();

    const oldState = {
      channel: { delete: deleteChannel, members: { size: 0 } },
      channelId: "temp-123",
      guild: { id: "guild-1" }
    } as unknown as VoiceState;
    const newState = {
      channel: null,
      channelId: null,
      guild: { id: "guild-1" }
    } as unknown as VoiceState;

    await handleVoiceStateUpdate(oldState, newState, {
      fallbackConfig: {
        categoryId: null,
        creatorChannelId: null,
        enabled: true,
        studyChannelId: null
      },
      logger,
      store
    });

    expect(deleteChannel).toHaveBeenCalledTimes(1);
    expect(deleteTempVoiceChannel).toHaveBeenCalledWith("temp-123");
  });

  it("does NOT delete a non-empty managed temp voice channel", async () => {
    const deleteChannel = vi.fn().mockResolvedValue(undefined);
    const deleteTempVoiceChannel = vi.fn().mockResolvedValue(undefined);
    const store = createMockStore({
      deleteTempVoiceChannel,
      getTempVoiceChannel: vi.fn().mockResolvedValue({
        channel_id: "temp-123",
        guild_id: "guild-1",
        is_locked: false,
        mode: "general",
        owner_id: "user-1",
        user_limit: 0
      })
    });
    const logger = createMockLogger();

    const oldState = {
      channel: { delete: deleteChannel, members: { size: 2 } },
      channelId: "temp-123",
      guild: { id: "guild-1" }
    } as unknown as VoiceState;
    const newState = {
      channel: null,
      channelId: null,
      guild: { id: "guild-1" }
    } as unknown as VoiceState;

    await handleVoiceStateUpdate(oldState, newState, {
      fallbackConfig: {
        categoryId: null,
        creatorChannelId: null,
        enabled: true,
        studyChannelId: null
      },
      logger,
      store
    });

    expect(deleteChannel).not.toHaveBeenCalled();
    expect(deleteTempVoiceChannel).not.toHaveBeenCalled();
  });

  it("does NOT delete an unmanaged voice channel", async () => {
    const deleteChannel = vi.fn().mockResolvedValue(undefined);
    const deleteTempVoiceChannel = vi.fn().mockResolvedValue(undefined);
    const store = createMockStore({
      deleteTempVoiceChannel,
      getTempVoiceChannel: vi.fn().mockResolvedValue(null)
    });
    const logger = createMockLogger();

    const oldState = {
      channel: { delete: deleteChannel, members: { size: 0 } },
      channelId: "static-1",
      guild: { id: "guild-1" }
    } as unknown as VoiceState;
    const newState = {
      channel: null,
      channelId: null,
      guild: { id: "guild-1" }
    } as unknown as VoiceState;

    await handleVoiceStateUpdate(oldState, newState, {
      fallbackConfig: {
        categoryId: null,
        creatorChannelId: null,
        enabled: true,
        studyChannelId: null
      },
      logger,
      store
    });

    expect(deleteChannel).not.toHaveBeenCalled();
    expect(deleteTempVoiceChannel).not.toHaveBeenCalled();
  });
});
