import { describe, expect, it } from "vitest";
import { isCalendarQuestion } from "../src/handlers/askHandler.js";
import { evaluateChannelGuard } from "../src/services/channelGuard.js";

describe("audit regression checks", () => {
  it("does not misroute how-to registration questions to calendar fallback", () => {
    expect(isCalendarQuestion("ลงทะเบียนเรียน มช ยังไง")).toBe(false);
    expect(isCalendarQuestion("วิธีลงทะเบียนเรียน มช")).toBe(false);
    expect(isCalendarQuestion("ขั้นตอนถอน W ทำไง")).toBe(false);
    expect(isCalendarQuestion("เปิดเทอมวันไหน")).toBe(true);
    expect(isCalendarQuestion("กำหนดการลงทะเบียน")).toBe(true);
    expect(isCalendarQuestion("ปฏิทินการศึกษา มช")).toBe(true);
  });

  it("allows admins to bypass channel guard for testing inside #เทสระบบ", () => {
    const decision = evaluateChannelGuard(
      "vocab",
      {
        application_id: "app-1",
        channel_id: "1357768185193173224",
        id: "int-1",
        member: { permissions: "8", user: { id: "admin-1" } },
        token: "tok-1",
        type: 2
      },
      {
        BOT_GENERAL_CHANNEL_ID: "1586246027395072031",
        VOCAB_CHANNEL_ID: "1586231138387496970"
      }
    );
    expect(decision).toEqual({ allowed: true, ephemeral: false });
  });

  it("allows /study publicly inside any GuildVoice text chat", () => {
    const decision = evaluateChannelGuard(
      "study",
      {
        application_id: "app-1",
        channel: { type: 2 },
        channel_id: "vc-999",
        id: "int-2",
        member: { permissions: "0", user: { id: "member-1" } },
        token: "tok-2",
        type: 2
      },
      {
        BOT_GENERAL_CHANNEL_ID: "1586246027395072031"
      }
    );
    expect(decision).toEqual({ allowed: true, ephemeral: false });
  });
});
