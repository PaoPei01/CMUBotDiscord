import { describe, expect, it } from "vitest";

import {
  buildVoicePanelPayload,
  handleVoiceComponentSync,
  handleVoicePanelCommand
} from "../src/handlers/voicePanelHandler.js";

describe("voicePanelHandler", () => {
  it("builds a control panel embed with 4 voice control buttons", () => {
    const panel = buildVoicePanelPayload();
    const buttons = panel.components[0]?.components ?? [];
    expect(panel.embeds).toHaveLength(1);
    expect(buttons).toHaveLength(4);
    expect(buttons.map((b) => b.custom_id)).toEqual([
      "voice:lock",
      "voice:unlock",
      "voice:limit",
      "voice:rename"
    ]);
  });

  it("restricts /voice-panel to Administrator permission", async () => {
    const denied = handleVoicePanelCommand({
      application_id: "app-1",
      id: "i1",
      member: { permissions: "0" },
      token: "t1",
      type: 2
    });
    const deniedBody: { data: { flags?: number } } = await denied.json();
    expect(deniedBody.data.flags).toBe(64);

    const allowed = handleVoicePanelCommand({
      application_id: "app-1",
      id: "i2",
      member: { permissions: "8" },
      token: "t2",
      type: 2
    });
    const allowedBody: { data: { embeds?: unknown[] }; type: number } = await allowed.json();
    expect(allowedBody.type).toBe(4);
    expect(allowedBody.data.embeds).toHaveLength(1);
  });

  it("opens modals for voice:limit and voice:rename, and defers lock/unlock", async () => {
    const limitModal = handleVoiceComponentSync({
      application_id: "app-1",
      data: { custom_id: "voice:limit" },
      id: "i3",
      token: "t3",
      type: 3
    });
    expect(limitModal).not.toBeNull();
    const limitBody: { data: { custom_id: string }; type: number } | undefined =
      await limitModal?.json();
    expect(limitBody?.type).toBe(9);
    expect(limitBody?.data.custom_id).toBe("voice:modal_limit");

    const renameModal = handleVoiceComponentSync({
      application_id: "app-1",
      data: { custom_id: "voice:rename" },
      id: "i4",
      token: "t4",
      type: 3
    });
    expect(renameModal).not.toBeNull();
    const renameBody: { data: { custom_id: string }; type: number } | undefined =
      await renameModal?.json();
    expect(renameBody?.type).toBe(9);
    expect(renameBody?.data.custom_id).toBe("voice:modal_rename");

    expect(
      handleVoiceComponentSync({
        application_id: "app-1",
        data: { custom_id: "voice:lock" },
        id: "i5",
        token: "t5",
        type: 3
      })
    ).toBeNull();
    expect(
      handleVoiceComponentSync({
        application_id: "app-1",
        data: { custom_id: "voice:unlock" },
        id: "i6",
        token: "t6",
        type: 3
      })
    ).toBeNull();
  });
});
