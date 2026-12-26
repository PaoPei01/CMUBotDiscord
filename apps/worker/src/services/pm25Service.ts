import type { DiscordEmbed } from "../discord/types.js";
import type { WorkerEnv } from "../env.js";
import { sendChannelMessage } from "./discordRest.js";
import { createSupabaseClient } from "./supabaseClient.js";
import type { GuildVerificationSettings } from "./verificationService.js";

export type Pm25Reading = {
  measuredAt: string;
  pm10: number | null;
  pm25: number;
  rainChancePct?: number | null;
  temperatureC?: number | null;
  usAqi: number | null;
  weatherCode?: number | null;
};

export type Pm25LevelInfo = {
  advice: string;
  color: number;
  emoji: string;
  label: string;
};

const CMU_LATITUDE = 18.8047;
const CMU_LONGITUDE = 98.955;

export function classifyPm25Level(pm25: number): Pm25LevelInfo {
  if (pm25 <= 15) {
    return {
      advice: "อากาศดีมาก เหมาะสำหรับทำกิจกรรมกลางแจ้งและออกกำลังกาย",
      color: 0x38bdf8,
      emoji: "🔵",
      label: "ดีมาก"
    };
  }
  if (pm25 <= 25) {
    return {
      advice: "อากาศดี สามารถทำกิจกรรมกลางแจ้งได้ตามปกติ",
      color: 0x22c55e,
      emoji: "🟢",
      label: "ดี"
    };
  }
  if (pm25 <= 37.5) {
    return {
      advice: "ปานกลาง กลุ่มเสี่ยงควรสังเกตอาการผิดปกติเมื่ออยู่กลางแจ้ง",
      color: 0xeab308,
      emoji: "🟡",
      label: "ปานกลาง"
    };
  }
  if (pm25 <= 75) {
    return {
      advice: "เริ่มมีผลกระทบต่อสุขภาพ ควรสวมหน้ากาก N95 และลดเวลากิจกรรมกลางแจ้ง",
      color: 0xf97316,
      emoji: "🟠",
      label: "เริ่มมีผลกระทบต่อสุขภาพ"
    };
  }
  return {
    advice: "มีผลกระทบต่อสุขภาพ ควรงดกิจกรรมกลางแจ้ง สวมหน้ากาก N95 และเปิดเครื่องฟอกอากาศ",
    color: 0xef4444,
    emoji: "🔴",
    label: "มีผลกระทบต่อสุขภาพ"
  };
}

function describeWeatherCode(code: number | null | undefined): string {
  if (typeof code !== "number") {
    return "สภาพอากาศ มช.";
  }
  if (code === 0) return "☀️ ท้องฟ้าแจ่มใส";
  if (code <= 3) return "⛅ มีเมฆบางส่วน";
  if (code <= 48) return "🌫️ มีหมอก/ฟ้าหลัว";
  if (code <= 67) return "🌧️ มีฝนตก";
  if (code <= 82) return "🌦️ มีฝนฟ้าคะนอง/ฝนโปรย";
  return "⛈️ พายุฝนฟ้าคะนอง";
}

async function fetchCmuWeather(): Promise<{
  rainChancePct: number | null;
  temperatureC: number | null;
  weatherCode: number | null;
}> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${CMU_LATITUDE}&longitude=${CMU_LONGITUDE}` +
      `&current=temperature_2m,weather_code&hourly=precipitation_probability&forecast_days=1&timezone=Asia%2FBangkok`;
    const response = await fetch(url);
    if (!response.ok) {
      return { rainChancePct: null, temperatureC: null, weatherCode: null };
    }
    const data: {
      current?: { temperature_2m?: number; weather_code?: number };
      hourly?: { precipitation_probability?: number[] };
    } = await response.json();
    const probs = data.hourly?.precipitation_probability ?? [];
    const maxRain =
      probs.length > 0 ? Math.max(...probs.filter((n) => typeof n === "number")) : null;
    return {
      rainChancePct: typeof maxRain === "number" && Number.isFinite(maxRain) ? maxRain : null,
      temperatureC:
        typeof data.current?.temperature_2m === "number" ? data.current.temperature_2m : null,
      weatherCode:
        typeof data.current?.weather_code === "number" ? data.current.weather_code : null
    };
  } catch {
    return { rainChancePct: null, temperatureC: null, weatherCode: null };
  }
}

export async function fetchCmuPm25(): Promise<Pm25Reading> {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${CMU_LATITUDE}&longitude=${CMU_LONGITUDE}` +
    `&current=pm2_5,pm10,us_aqi&timezone=Asia%2FBangkok`;

  const [response, weather] = await Promise.all([fetch(url), fetchCmuWeather()]);
  if (!response.ok) {
    throw new Error(`Open-Meteo Air Quality API failed with status ${response.status}`);
  }

  const data: {
    current?: {
      pm10?: number;
      pm2_5?: number;
      time?: string;
      us_aqi?: number;
    };
  } = await response.json();

  const pm25 = data.current?.pm2_5;
  if (typeof pm25 !== "number") {
    throw new Error("Open-Meteo response missing current.pm2_5");
  }

  return {
    measuredAt: data.current?.time ?? new Date().toISOString(),
    pm10: typeof data.current?.pm10 === "number" ? data.current.pm10 : null,
    pm25,
    rainChancePct: weather.rainChancePct,
    temperatureC: weather.temperatureC,
    usAqi: typeof data.current?.us_aqi === "number" ? data.current.us_aqi : null,
    weatherCode: weather.weatherCode
  };
}

export function buildPm25Embed(reading: Pm25Reading, isScheduled = false): DiscordEmbed {
  const level = classifyPm25Level(reading.pm25);
  const weatherParts: string[] = [];
  if (typeof reading.temperatureC === "number") {
    weatherParts.push(
      `🌡️ **${reading.temperatureC.toFixed(1)}°C** (${describeWeatherCode(reading.weatherCode)})`
    );
  }
  if (typeof reading.rainChancePct === "number") {
    const rainTip = reading.rainChancePct >= 50 ? " • ☔ อย่าลืมพกร่ม/เสื้อกันฝน!" : "";
    weatherParts.push(`🌧️ โอกาสฝนวันนี้สูงสุด **${Math.round(reading.rainChancePct)}%**${rainTip}`);
  }
  const fields: NonNullable<DiscordEmbed["fields"]> = [
    {
      inline: true,
      name: "PM2.5",
      value: `**${reading.pm25.toFixed(1)} µg/m³**`
    },
    {
      inline: true,
      name: "PM10",
      value: reading.pm10 !== null ? `${reading.pm10.toFixed(1)} µg/m³` : "-"
    },
    {
      inline: true,
      name: "US AQI",
      value: reading.usAqi !== null ? `${Math.round(reading.usAqi)}` : "-"
    }
  ];
  if (weatherParts.length > 0) {
    fields.push({
      name: "🌤️ พยากรณ์อากาศ มช. วันนี้",
      value: weatherParts.join("\n")
    });
  }
  fields.push({
    name: "พิกัด / เวลาตรวจวัด",
    value: `มหาวิทยาลัยเชียงใหม่ (สวนสัก) • ${reading.measuredAt} (Asia/Bangkok)`
  });

  return {
    color: level.color,
    description: `${level.emoji} ระดับคุณภาพอากาศ: **${level.label}**\n${level.advice}`,
    fields,
    title: isScheduled
      ? "🌫️ รายงานค่าฝุ่น PM2.5 & อากาศ มช. ประจำเช้านี้"
      : "🌫️ ค่าฝุ่น PM2.5 & อากาศ มช. (ล่าสุด)"
  };
}

export async function runDailyPm25Cron(env: WorkerEnv): Promise<void> {
  if (!env.DISCORD_BOT_TOKEN) {
    console.warn("Skipping daily PM2.5 cron: DISCORD_BOT_TOKEN is not configured");
    return;
  }

  const supabase = createSupabaseClient(env);
  const guilds = await supabase.request<GuildVerificationSettings[]>(
    "guild_settings?pm25_channel_id=not.is.null"
  );

  if (guilds.length === 0) {
    return;
  }

  const reading = await fetchCmuPm25();
  const embed = buildPm25Embed(reading, true);

  for (const guild of guilds) {
    if (!guild.pm25_channel_id) {
      continue;
    }

    const threshold = guild.pm25_alert_threshold ?? 38;
    const alertLine =
      reading.pm25 >= threshold
        ? `⚠️ **แจ้งเตือนฝุ่นเกินเกณฑ์ (${threshold} µg/m³)!** อย่าลืมสวมหน้ากาก N95 ก่อนออกจากหอพักนะครับ`
        : undefined;

    try {
      await sendChannelMessage({
        botToken: env.DISCORD_BOT_TOKEN,
        channelId: guild.pm25_channel_id,
        payload: {
          content: alertLine,
          embeds: [embed]
        }
      });
    } catch (error) {
      console.error("Failed to send daily PM2.5 report", {
        channelId: guild.pm25_channel_id,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }
}
