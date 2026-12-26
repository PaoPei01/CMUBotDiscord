import { describe, expect, it } from "vitest";

import {
  buildLeaveEmbed,
  buildMessageDeleteEmbed,
  buildMessageUpdateEmbed,
  buildWelcomeEmbed
} from "../src/services/guildOps.js";

describe("guildOps embeds", () => {
  it("builds welcome and leave embeds", () => {
    const welcome = buildWelcomeEmbed({
      displayName: "Miru",
      guild: { memberCount: 2173 } as never,
      id: "123456"
    }).toJSON();
    expect(welcome.title).toContain("ยินดีต้อนฮับจ้าว");
    expect(welcome.description).toContain("<@123456>");
    expect(welcome.footer?.text).toContain("2173");

    const leave = buildLeaveEmbed({
      id: "123456",
      user: { username: "miru.kub" } as never
    }).toJSON();
    expect(leave.title).toContain("ออกจากเซิร์ฟเวอร์");
    expect(leave.description).toContain("@miru.kub");
  });

  it("builds message delete and update audit embeds", () => {
    const del = buildMessageDeleteEmbed({
      author: { id: "u1" } as never,
      channelId: "c1",
      content: "ข้อความทดสอบ",
      id: "m1"
    }).toJSON();
    expect(del.title).toContain("ถูกลบ");
    expect(del.fields?.[2]?.value).toBe("ข้อความทดสอบ");

    const same = buildMessageUpdateEmbed(
      { author: { id: "u1" } as never, channelId: "c1", content: "same", id: "m2" },
      { content: "same" }
    );
    expect(same).toBeNull();

    const edited = buildMessageUpdateEmbed(
      { author: { id: "u1" } as never, channelId: "c1", content: "old", id: "m2" },
      { content: "new" }
    )?.toJSON();
    expect(edited?.title).toContain("ถูกแก้ไข");
    expect(edited?.fields?.[2]?.value).toBe("old");
    expect(edited?.fields?.[3]?.value).toBe("new");
  });
});
