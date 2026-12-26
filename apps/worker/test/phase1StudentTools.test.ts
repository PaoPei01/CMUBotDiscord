import { describe, expect, it } from "vitest";

import { buildBusEmbed, normalizeBusRoute } from "../src/handlers/busHandler.js";
import { buildEatResponsePayload, pickFoodSpot } from "../src/handlers/eatHandler.js";
import { calculateCmuGpa, parseCoursesInput } from "../src/handlers/gpaHandler.js";
import { buildPm25Embed } from "../src/services/pm25Service.js";

describe("Phase 1 CMU Smart Student Tools", () => {
  it("normalizes and renders CMU purple bus routes", () => {
    expect(normalizeBusRoute("3")).toBe("3");
    expect(normalizeBusRoute("invalid")).toBe("all");
    const embed = buildBusEmbed("3");
    expect(embed.title).toContain("สาย 3");
    expect(embed.fields?.[0]?.value).toContain("คณะแพทยศาสตร์");
  });

  it("picks CMU food spots by zone and budget and builds reroll + maps buttons", () => {
    const spot = pickFoodSpot("faihin", "low", undefined, () => 0);
    expect(spot).not.toBeNull();
    expect(spot?.zone).toBe("faihin");
    expect(spot?.budget).toBe("low");

    const payload = buildEatResponsePayload("faihin", "low", spot);
    expect(payload.embeds[0]?.description).toContain(spot!.name);
    expect(payload.components[0]?.components).toHaveLength(2);
  });

  it("calculates CMU GPA, cumulative GPAX, and target GPAX accurately", () => {
    const parsed = parseCoursesInput("3:A, 3:B+, 2:A, 3:B");
    expect(parsed.invalidTokens).toEqual([]);
    expect(parsed.courses).toHaveLength(4);

    const result = calculateCmuGpa({
      coursesRaw: "3:A, 3:B+, 2:A, 3:B",
      nextCredits: 18,
      prevCredits: 60,
      prevGpax: 3.4,
      targetGpax: 3.5
    });
    // (3*4 + 3*3.5 + 2*4 + 3*3) = 39.5 / 11 = 3.5909...
    expect(result.termCredits).toBe(11);
    expect(result.termGpa).toBeCloseTo(3.5909, 3);
    expect(result.cumulativeCredits).toBe(71);
    expect(result.cumulativeGpax).toBeCloseTo((60 * 3.4 + 39.5) / 71, 4);
    expect(result.requiredNextGpa).not.toBeNull();
  });

  it("includes weather and rain chance inside PM2.5 embed when available", () => {
    const embed = buildPm25Embed(
      {
        measuredAt: "2026-12-26T09:00",
        pm10: 42,
        pm25: 22.5,
        rainChancePct: 70,
        temperatureC: 28.4,
        usAqi: 72,
        weatherCode: 61
      },
      false
    );
    const weatherField = embed.fields?.find((f) => f.name.includes("พยากรณ์อากาศ"));
    expect(weatherField?.value).toContain("28.4°C");
    expect(weatherField?.value).toContain("70%");
    expect(weatherField?.value).toContain("พกร่ม");
  });
});
