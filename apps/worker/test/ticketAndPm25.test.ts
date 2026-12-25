import { describe, expect, it } from "vitest";

import {
  buildTicketPanelPayload,
  handleTicketComponentSync,
  handleTicketPanelCommand
} from "../src/handlers/ticketHandler.js";
import { buildPm25Embed, classifyPm25Level } from "../src/services/pm25Service.js";
import {
  buildTranscriptMarkdown,
  sanitizeTicketChannelName
} from "../src/services/ticketService.js";

describe("ticketService & ticketHandler", () => {
  it("sanitizes ticket channel names cleanly", () => {
    expect(sanitizeTicketChannelName("Report!", "1234567890")).toBe("ticket-report-7890");
    expect(sanitizeTicketChannelName("general", "9999")).toBe("ticket-general-9999");
  });

  it("builds chronological markdown transcripts", () => {
    const markdown = buildTranscriptMarkdown({
      channelName: "ticket-general-1234",
      messages: [
        {
          author: { id: "staff-1", username: "AdminPun" },
          content: "จัดการให้เรียบร้อยแล้วครับ",
          id: "m2",
          timestamp: "2026-12-25T10:05:00.000Z"
        },
        {
          author: { id: "user-1", username: "DekCMU" },
          content: "ขอเปลี่ยนยศคณะหน่อยครับ",
          id: "m1",
          timestamp: "2026-12-25T10:00:00.000Z"
        }
      ],
      ticket: {
        category: "general",
        opener_id: "user-1",
        subject: "ขอเปลี่ยนคณะ",
        ticket_number: 12
      }
    });

    expect(markdown).toContain("# Ticket #12");
    expect(markdown.indexOf("DekCMU")).toBeLessThan(markdown.indexOf("AdminPun"));
  });

  it("restricts /ticket-panel to Administrator and opens modals for ticket buttons", async () => {
    const panel = buildTicketPanelPayload();
    expect(panel.components[0]?.components).toHaveLength(3);

    const denied = handleTicketPanelCommand({
      application_id: "app-1",
      id: "i1",
      member: { permissions: "0" },
      token: "t1",
      type: 2
    });
    const deniedBody: { data: { flags?: number } } = await denied.json();
    expect(deniedBody.data.flags).toBe(64);

    const modal = handleTicketComponentSync({
      application_id: "app-1",
      data: { custom_id: "ticket:open:report" },
      id: "i2",
      token: "t2",
      type: 3
    });
    expect(modal).not.toBeNull();
    const modalBody: { data: { custom_id: string }; type: number } | undefined = await modal?.json();
    expect(modalBody?.type).toBe(9);
    expect(modalBody?.data.custom_id).toBe("ticket:modal:report");
  });
});

describe("pm25Service", () => {
  it("classifies Thai PCD PM2.5 levels accurately", () => {
    expect(classifyPm25Level(12).label).toBe("ดีมาก");
    expect(classifyPm25Level(22).label).toBe("ดี");
    expect(classifyPm25Level(32).label).toBe("ปานกลาง");
    expect(classifyPm25Level(55).label).toBe("เริ่มมีผลกระทบต่อสุขภาพ");
    expect(classifyPm25Level(95).label).toBe("มีผลกระทบต่อสุขภาพ");
  });

  it("builds a rich Discord embed for CMU PM2.5 readings", () => {
    const embed = buildPm25Embed(
      {
        measuredAt: "2026-12-25T08:00",
        pm10: 62.4,
        pm25: 44.2,
        usAqi: 122
      },
      true
    );

    expect(embed.title).toContain("ประจำเช้านี้");
    expect(embed.fields[0]?.value).toContain("44.2");
    expect(embed.color).toBe(0xf97316);
  });
});
