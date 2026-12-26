import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkerEnv } from "../src/env.js";
import {
  buildTicketPanelPayload,
  handleTicketActionAsync,
  handleTicketComponentSync,
  handleTicketModalAsync,
  handleTicketPanelCommand
} from "../src/handlers/ticketHandler.js";

afterEach(() => {
  vi.unstubAllGlobals();
});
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
    expect(panel.components[0]?.components).toHaveLength(5);

    const partnerModal = handleTicketComponentSync({
      application_id: "app-1",
      data: { custom_id: "ticket:open:partner" },
      id: "i-partner",
      token: "t-partner",
      type: 3
    });
    const partnerBody = (await partnerModal?.json()) as {
      data: { custom_id: string; title: string };
      type: number;
    };
    expect(partnerBody.type).toBe(9);
    expect(partnerBody.data.custom_id).toBe("ticket:modal:partner");
    expect(partnerBody.data.title.length).toBeLessThanOrEqual(45);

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

  it("requires confirmation before closing a ticket and blocks non-staff claim or duplicate open tickets", async () => {
    const confirmResp = handleTicketComponentSync({
      application_id: "app-1",
      data: { custom_id: "ticket:close" },
      id: "i3",
      token: "t3",
      type: 3
    });
    const confirmBody = (await confirmResp?.json()) as {
      data: { components: Array<{ components: Array<{ custom_id?: string }> }>; flags?: number };
    };
    expect(confirmBody.data.flags).toBe(64);
    expect(confirmBody.data.components[0]?.components[0]?.custom_id).toBe("ticket:close_confirm");

    const env: WorkerEnv = {
      DISCORD_APPLICATION_ID: "app-1",
      DISCORD_BOT_TOKEN: "bot-tok",
      DISCORD_PUBLIC_KEY: "pub-1",
      SUPABASE_SERVICE_ROLE_KEY: "srk",
      SUPABASE_URL: "https://example.supabase.co"
    };

    const claimMock = vi
      .fn()
      // 1. getTicketByChannelId
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              category: "general",
              channel_id: "ch-1",
              claimed_by: null,
              guild_id: "g1",
              id: "tk-1",
              opener_id: "u1",
              status: "open",
              subject: "test",
              ticket_number: 1
            }
          ]),
          { status: 200 }
        )
      )
      // 2. getGuildSettings
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ guild_id: "g1", staff_role_id: "r-staff" }]), { status: 200 })
      )
      // 3. editOriginalInteractionResponse
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", claimMock);

    await handleTicketActionAsync(
      {
        application_id: "app-1",
        channel_id: "ch-1",
        data: { custom_id: "ticket:claim" },
        guild_id: "g1",
        id: "i4",
        member: { permissions: "0", roles: [], user: { id: "u1" } },
        token: "t4",
        type: 3
      },
      env
    );

    const claimReply = claimMock.mock.calls[2] as [string, RequestInit];
    expect(typeof claimReply[1].body === "string" ? claimReply[1].body : "").toContain(
      "เฉพาะทีมงาน"
    );

    // Duplicate open ticket guard
    const dupMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              category: "general",
              channel_id: "ch-existing",
              guild_id: "g1",
              id: "tk-existing",
              opener_id: "u1",
              status: "open",
              subject: "existing",
              ticket_number: 7
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", dupMock);

    await handleTicketModalAsync(
      {
        application_id: "app-1",
        data: {
          components: [
            { components: [{ custom_id: "subject", type: 4, value: "อีกเรื่อง" }], type: 1 },
            { components: [{ custom_id: "details", type: 4, value: "รายละเอียดทดสอบ" }], type: 1 }
          ],
          custom_id: "ticket:modal:general"
        },
        guild_id: "g1",
        id: "i5",
        member: { user: { id: "u1" } },
        token: "t5",
        type: 5
      },
      env
    );

    const dupReply = dupMock.mock.calls[1] as [string, RequestInit];
    expect(typeof dupReply[1].body === "string" ? dupReply[1].body : "").toContain("ch-existing");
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
