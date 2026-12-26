import { describe, expect, it } from "vitest";

import type { DiscordInteraction } from "../src/discord/types.js";
import { attachEphemeralHint, evaluateChannelGuard } from "../src/services/channelGuard.js";

const ENV = {
  BOT_GENERAL_CHANNEL_ID: "1586246027395072031",
  PM25_CHANNEL_ID: "1586225140449021962",
  SALAPAO_DORM_FORUM_ID: "1586231126907822261",
  SALAPAO_SHEET_FORUM_ID: "1586231112047530115",
  VOCAB_CHANNEL_ID: "1586231138387496970"
};

function makeInteraction(channelId: string, parentId?: string): DiscordInteraction {
  return {
    application_id: "app-1",
    ...(parentId ? { channel: { id: channelId, parent_id: parentId } } : {}),
    channel_id: channelId,
    id: "int-1",
    token: "tok-1",
    type: 2
  };
}

describe("channelGuard", () => {
  it("hard-blocks /vocab outside vocab and bot-general channels", () => {
    const decision = evaluateChannelGuard("vocab", makeInteraction("999999999"), ENV);
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.message).toContain("<#1586231138387496970>");
      expect(decision.message).toContain("<#1586246027395072031>");
    }
  });

  it("allows /vocab publicly inside vocab channel and bot-general channel", () => {
    expect(evaluateChannelGuard("vocab", makeInteraction(ENV.VOCAB_CHANNEL_ID), ENV)).toEqual({
      allowed: true,
      ephemeral: false
    });
    expect(evaluateChannelGuard("vocab", makeInteraction(ENV.BOT_GENERAL_CHANNEL_ID), ENV)).toEqual({
      allowed: true,
      ephemeral: false
    });
  });

  it("switches general utility commands to auto-ephemeral outside bot-general channel", () => {
    for (const cmd of ["ask", "bus", "eat", "calendar", "campus", "review", "split"] as const) {
      const outside = evaluateChannelGuard(cmd, makeInteraction("111111111"), ENV);
      expect(outside.allowed).toBe(true);
      if (outside.allowed) {
        expect(outside.ephemeral).toBe(true);
        expect(outside.redirectHint).toContain("<#1586246027395072031>");
      }

      const inside = evaluateChannelGuard(cmd, makeInteraction(ENV.BOT_GENERAL_CHANNEL_ID), ENV);
      expect(inside).toEqual({ allowed: true, ephemeral: false });
    }
  });

  it("allows /pm25 publicly in pm25 channel and bot-general channel, auto-ephemeral elsewhere", () => {
    expect(evaluateChannelGuard("pm25", makeInteraction(ENV.PM25_CHANNEL_ID), ENV)).toEqual({
      allowed: true,
      ephemeral: false
    });
    expect(evaluateChannelGuard("pm25", makeInteraction(ENV.BOT_GENERAL_CHANNEL_ID), ENV)).toEqual({
      allowed: true,
      ephemeral: false
    });
    const outside = evaluateChannelGuard("pm25", makeInteraction("222222222"), ENV);
    expect(outside.allowed).toBe(true);
    if (outside.allowed) {
      expect(outside.ephemeral).toBe(true);
      expect(outside.redirectHint).toContain("<#1586225140449021962>");
    }
  });

  it("allows /sheet and /dorm publicly inside forum threads via parent_id", () => {
    expect(
      evaluateChannelGuard("sheet", makeInteraction("thread-1", ENV.SALAPAO_SHEET_FORUM_ID), ENV)
    ).toEqual({ allowed: true, ephemeral: false });
    expect(
      evaluateChannelGuard("dorm", makeInteraction("thread-2", ENV.SALAPAO_DORM_FORUM_ID), ENV)
    ).toEqual({ allowed: true, ephemeral: false });
  });

  it("defaults to public when channel env vars are unset", () => {
    expect(evaluateChannelGuard("vocab", makeInteraction("999"), {})).toEqual({
      allowed: true,
      ephemeral: false
    });
    expect(evaluateChannelGuard("ask", makeInteraction("999"), {})).toEqual({
      allowed: true,
      ephemeral: false
    });
  });

  it("attaches ephemeral hint cleanly to payload content", () => {
    expect(attachEphemeralHint({ embeds: [] }, "hint")).toEqual({
      content: "hint",
      embeds: []
    });
    expect(attachEphemeralHint({ content: "hello" }, "hint")).toEqual({
      content: "hello\n\nhint"
    });
    expect(attachEphemeralHint({ content: "hello" }, undefined)).toEqual({
      content: "hello"
    });
  });
});
