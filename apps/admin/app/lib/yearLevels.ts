export type YearLevelCode = "y1" | "y2" | "y3" | "y4" | "y5" | "y6" | "grad" | "alumni";

export const YEAR_LEVEL_OPTIONS: readonly {
  code: YearLevelCode;
  label: string;
  labelEn: string;
}[] = [
  { code: "y1", label: "🌱 ปี 1", labelEn: "🌱 Year 1" },
  { code: "y2", label: "🌿 ปี 2", labelEn: "🌿 Year 2" },
  { code: "y3", label: "🌳 ปี 3", labelEn: "🌳 Year 3" },
  { code: "y4", label: "🎓 ปี 4", labelEn: "🎓 Year 4" },
  { code: "y5", label: "🩺 ปี 5", labelEn: "🩺 Year 5" },
  { code: "y6", label: "🏅 ปี 6", labelEn: "🏅 Year 6" },
  { code: "grad", label: "📘 บัณฑิตศึกษา", labelEn: "📘 Graduate" },
  { code: "alumni", label: "🏛️ ศิษย์เก่า มช.", labelEn: "🏛️ CMU Alumni" }
];

const SIX_YEAR_FACULTIES = new Set(["MED", "DENT", "RX", "VET"]);
const FIVE_YEAR_FACULTIES = new Set(["ARCH"]);

export function getYearLevelLabel(
  code: string | null | undefined,
  lang: "th" | "en" = "th"
): string {
  if (!code) {
    return "-";
  }
  const found = YEAR_LEVEL_OPTIONS.find((item) => item.code === code);
  if (!found) {
    return code;
  }
  return lang === "en" ? found.labelEn : found.label;
}

export function getMaxBachelorYear(facultyCode: string | null | undefined): number {
  const normalized = facultyCode?.trim().toUpperCase() ?? "";
  if (SIX_YEAR_FACULTIES.has(normalized)) {
    return 6;
  }
  if (FIVE_YEAR_FACULTIES.has(normalized)) {
    return 5;
  }
  return 4;
}

export function getNextYearLevel(
  current: string | null | undefined,
  facultyCode?: string | null
): YearLevelCode | null {
  if (!current || !/^y[1-6]$/u.test(current)) {
    return null;
  }
  const currentNum = Number.parseInt(current.slice(1), 10);
  const maxYear = getMaxBachelorYear(facultyCode);
  if (currentNum < maxYear) {
    return `y${currentNum + 1}` as YearLevelCode;
  }
  return "alumni";
}

export function getCurrentAcademicYearBE(now: Date = new Date(), promoteMonth = 6): number {
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const beYear = bkk.getUTCFullYear() + 543;
  const month = bkk.getUTCMonth() + 1;
  return month >= promoteMonth ? beYear : beYear - 1;
}
