import type { AdminLang } from "./i18n";

export function formatVerificationStatus(status: string, lang: AdminLang): string {
  const th: Record<string, string> = {
    approved: "อนุมัติแล้ว",
    pending: "รอตรวจสอบ",
    rejected: "ถูกปฏิเสธ/เพิกถอน"
  };
  const en: Record<string, string> = {
    approved: "Approved",
    pending: "Pending",
    rejected: "Rejected"
  };
  return (lang === "th" ? th : en)[status] ?? status;
}

export function formatUserType(userType: string, lang: AdminLang): string {
  if (userType === "dek_cmu") {
    return "Dek CMU";
  }
  if (userType === "outsider") {
    return lang === "th" ? "บุคคลภายนอก" : "Outsider";
  }
  return userType;
}

export function formatVerifyMethod(method: string, lang: AdminLang): string {
  const th: Record<string, string> = {
    cmu_otp: "OTP อีเมล",
    manual_admin: "แอดมินตรวจ",
    outsider_auto: "อัตโนมัติ"
  };
  const en: Record<string, string> = {
    cmu_otp: "Email OTP",
    manual_admin: "Manual Review",
    outsider_auto: "Auto"
  };
  return (lang === "th" ? th : en)[method] ?? method;
}

export function formatFaqStatus(status: string, lang: AdminLang): string {
  const th: Record<string, string> = {
    active: "เปิดใช้งาน",
    draft: "ฉบับร่าง",
    duplicate: "ซ้ำกัน",
    expired: "หมดอายุ",
    inactive: "ปิดใช้งาน",
    approved: "อนุมัติแล้ว",
    pending: "รอตรวจ",
    rejected: "ปฏิเสธแล้ว"
  };
  const en: Record<string, string> = {
    active: "Active",
    draft: "Draft",
    duplicate: "Duplicate",
    expired: "Expired",
    inactive: "Inactive",
    approved: "Approved",
    pending: "Pending",
    rejected: "Rejected"
  };
  return (lang === "th" ? th : en)[status] ?? status;
}

export function formatSearchMethod(method: string | null | undefined, lang: AdminLang): string {
  if (!method) {
    return "-";
  }
  const th: Record<string, string> = {
    alias: "Alias",
    full_text: "ค้นคำเต็ม",
    fuzzy: "คล้ายเคียง",
    keyword: "คีย์เวิร์ด",
    none: "ไม่พบ",
    vector: "AI Vector"
  };
  const en: Record<string, string> = {
    alias: "Alias",
    full_text: "Full-text",
    fuzzy: "Fuzzy",
    keyword: "Keyword",
    none: "None",
    vector: "Vector"
  };
  return (lang === "th" ? th : en)[method] ?? method;
}

export function formatPriority(priority: string | number, lang: AdminLang): string {
  const key = String(priority).toLowerCase();
  const th: Record<string, string> = {
    high: "สูง",
    low: "ต่ำ",
    medium: "ปานกลาง"
  };
  const en: Record<string, string> = {
    high: "High",
    low: "Low",
    medium: "Medium"
  };
  return (lang === "th" ? th : en)[key] ?? String(priority);
}
