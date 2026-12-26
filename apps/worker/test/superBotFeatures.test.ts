import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkerEnv } from "../src/env.js";
import { getCampusEmbeds } from "../src/handlers/campusHandler.js";
import {
  buildCalendarEmbed,
  formatCountdownLabel,
  getDaysUntilDate,
  runDailyCalendarReminderCron
} from "../src/services/calendarService.js";
import { buildRolePanelPayload, computeRoleDiff } from "../src/services/rolePanelService.js";
import { getBangkokWeekKey, runWeeklyDigestCron } from "../src/services/weeklyDigestService.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("rolePanelService", () => {
  it("computes add/remove diffs scoped strictly to panel role IDs", () => {
    const diff = computeRoleDiff({
      currentRoles: ["r-interest-1", "r-faculty-eng"],
      panelRoleIds: ["r-interest-1", "r-interest-2", "r-interest-3"],
      selectedRoleIds: ["r-interest-2", "r-unrelated"]
    });
    expect(diff.toAdd).toEqual(["r-interest-2"]);
    expect(diff.toRemove).toEqual(["r-interest-1"]);
  });

  it("builds valid Discord select menu payloads for self-role panels", () => {
    const payload = buildRolePanelPayload({
      channel_id: null,
      color: 0x7c3aed,
      description: "เลือกเกมที่เล่น",
      guild_id: "g1",
      id: "panel-1",
      max_values: 5,
      message_id: null,
      options: [
        { emoji: "🎮", label: "Valorant", role_id: "r1" },
        { emoji: "⚔️", label: "RoV", role_id: "r2" }
      ],
      slug: "games",
      title: "👾 เลือกยศเกม"
    });
    expect(payload.embeds[0]?.title).toBe("👾 เลือกยศเกม");
    const select = payload.components[0]?.components[0];
    expect(select?.type).toBe(3);
    expect(select?.custom_id).toBe("rolepanel:select:panel-1");
  });
});

describe("calendarService & weeklyDigestService & campusHandler", () => {
  const env: WorkerEnv = {
    DISCORD_APPLICATION_ID: "app-1",
    DISCORD_BOT_TOKEN: "bot-tok",
    DISCORD_PUBLIC_KEY: "pub-1",
    SUPABASE_SERVICE_ROLE_KEY: "srk",
    SUPABASE_URL: "https://example.supabase.co"
  };

  it("computes Bangkok countdown labels and builds calendar embed", () => {
    const dec26 = new Date("2026-12-26T02:00:00Z"); // 09:00 BKK
    expect(getDaysUntilDate("2026-12-26", dec26)).toBe(0);
    expect(getDaysUntilDate("2026-12-29", dec26)).toBe(3);
    expect(formatCountdownLabel(0)).toContain("วันนี้");
    expect(formatCountdownLabel(3)).toContain("3 วัน");

    const embed = buildCalendarEmbed(
      [
        {
          category: "exam",
          description: "เตรียมบัตร นศ.",
          end_date: "2027-01-05",
          event_date: "2026-12-29",
          guild_id: "g1",
          id: "e1",
          is_active: true,
          last_notified_offset: null,
          notify_days_before: [3, 1, 0],
          source_url: "https://www.reg.cmu.ac.th",
          title: "สอบกลางภาค"
        }
      ],
      dec26
    );
    expect(embed.fields[0]?.name).toBe("สอบกลางภาค");
    expect(embed.fields[0]?.value).toContain("อีก 3 วัน");
  });

  it("sends reminder embed when event matches notify_days_before offset", async () => {
    const dec26 = new Date("2026-12-26T02:00:00Z");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ calendar_channel_id: "ch-cal", guild_id: "g1" }]), {
          status: 200
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              category: "reg",
              description: "เปิดลงทะเบียนผ่าน REG",
              end_date: null,
              event_date: "2026-12-29",
              guild_id: "g1",
              id: "ev-1",
              is_active: true,
              last_notified_offset: null,
              notify_days_before: [3, 1, 0],
              source_url: null,
              title: "ลงทะเบียนเรียน"
            }
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await runDailyCalendarReminderCron(env, dec26);
    expect(res.sentCount).toBe(1);
  });

  it("runs weekly digest strictly on Monday in Bangkok timezone", async () => {
    // Saturday 2026-12-26 09:00 BKK
    expect(getBangkokWeekKey(new Date("2026-12-26T02:00:00Z")).isMonday).toBe(false);
    // Monday 2026-12-28 09:00 BKK
    expect(getBangkokWeekKey(new Date("2026-12-28T02:00:00Z")).isMonday).toBe(true);

    const satRes = await runWeeklyDigestCron(env, new Date("2026-12-26T02:00:00Z"));
    expect(satRes.sentCount).toBe(0);
  });

  it("returns topic-specific or full CMU campus embeds", () => {
    expect(getCampusEmbeds("emergency")).toHaveLength(1);
    expect(getCampusEmbeds("emergency")[0]?.fields[0]?.value).toContain("191");
    expect(getCampusEmbeds("all")).toHaveLength(4);
  });
});
