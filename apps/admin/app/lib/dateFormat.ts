import type { AdminLang } from "./i18n";

const BANGKOK_TZ = "Asia/Bangkok";

export function formatBangkokDateTime(
  value: string | null | undefined,
  lang: AdminLang
): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const locale = lang === "th" ? "th-TH" : "en-US";
  return date.toLocaleString(locale, { timeZone: BANGKOK_TZ });
}

export function formatBangkokDate(
  value: string | null | undefined,
  lang: AdminLang
): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const locale = lang === "th" ? "th-TH" : "en-US";
  return date.toLocaleDateString(locale, { timeZone: BANGKOK_TZ });
}
