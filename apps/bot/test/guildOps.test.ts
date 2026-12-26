import { parseEnv } from "@campus-qa/shared";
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
    expect(welcome.title).toContain("ยินดีต้อนฮับสู่ Hello CMU จ้าว!");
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

  it("preserves WELCOME_CHANNEL_ID and guildOps env vars in parseEnv", () => {
    const parsed = parseEnv({
      MEMBER_LOG_CHANNEL_ID: "222",
      MESSAGE_LOG_CHANNEL_ID: "333",
      NODE_ENV: "production",
      PORT: "10000",
      UNVERIFIED_ROLE_ID: "555",
      VOICE_LOG_CHANNEL_ID: "444",
      WELCOME_CHANNEL_ID: "1586216863275290685"
    });
    expect(parsed.WELCOME_CHANNEL_ID).toBe("1586216863275290685");
    expect(parsed.MEMBER_LOG_CHANNEL_ID).toBe("222");
    expect(parsed.MESSAGE_LOG_CHANNEL_ID).toBe("333");
    expect(parsed.VOICE_LOG_CHANNEL_ID).toBe("444");
    expect(parsed.UNVERIFIED_ROLE_ID).toBe("555");
    expect(parsed.PORT).toBe("10000");
  });
});
