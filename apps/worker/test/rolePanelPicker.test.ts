import { describe, expect, it } from "vitest";

import {
  buildPersonalRolePickerPayload,
  buildRolePanelPayload,
  type RolePanelRecord
} from "../src/services/rolePanelService.js";

const samplePanel: RolePanelRecord = {
  channel_id: "1375656355989426238",
  color: 0x7c3aed,
  description: "เลือกเกมที่เล่น",
  guild_id: "1347892298624794727",
  id: "panel-1",
  max_values: 3,
  message_id: "msg-1",
  options: [
    { label: "🔫 Valorant", role_id: "role-val" },
    { label: "🧱 Minecraft", role_id: "role-mc" },
    { label: "🛡 RoV", role_id: "role-rov" }
  ],
  slug: "games-online",
  title: "🎮 เกมออนไลน์"
};

describe("Role Panel Personal Picker", () => {
  it("renders a public button (rolepanel:open:<id>) on the channel panel", () => {
    const payload = buildRolePanelPayload(samplePanel);
    const row = payload.components[0];
    expect(row?.components[0]).toMatchObject({
      custom_id: "rolepanel:open:panel-1",
      style: 1,
      type: 2
    });
  });

  it("pre-selects (default: true) all roles the member currently holds", () => {
    const picker = buildPersonalRolePickerPayload(samplePanel, ["role-val", "role-rov", "other"]);
    const select = picker.components[0]?.components[0];
    expect(select && select.type === 3 ? select.options : []).toEqual([
      { default: true, description: undefined, label: "🔫 Valorant", value: "role-val" },
      { default: false, description: undefined, label: "🧱 Minecraft", value: "role-mc" },
      { default: true, description: undefined, label: "🛡 RoV", value: "role-rov" }
    ]);
    expect(picker.content).toContain("2/3");
  });

  it("caps pre-selected defaults to 1 on single-select panels even if member holds >1 role", () => {
    const singlePanel: RolePanelRecord = { ...samplePanel, max_values: 1 };
    const picker = buildPersonalRolePickerPayload(singlePanel, ["role-val", "role-mc"]);
    const select = picker.components[0]?.components[0];
    const defaults =
      select && select.type === 3 ? select.options.filter((opt) => opt.default) : [];
    expect(defaults).toHaveLength(1);
    expect(defaults[0]?.value).toBe("role-val");
  });
});
