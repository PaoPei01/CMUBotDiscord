import type { AdminFAQInput } from "@campus-qa/database";

function requiredString(formData: FormData, key: string): string {
  const value = formData.get(key);

  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${key} is required`);
  }

  return value.trim();
}

function optionalString(formData: FormData, key: string): string | null {
  const value = formData.get(key);

  if (typeof value !== "string" || value.trim().length === 0) {
    return null;
  }

  return value.trim();
}

function splitLines(value: string | null): string[] {
  if (!value) {
    return [];
  }

  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function normalizeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (/^(javascript|data|vbscript):/iu.test(trimmed)) {
    return null;
  }
  let normalized = trimmed
    .replace(/^https\/\//iu, "https://")
    .replace(/^http\/\//iu, "http://");
  if (!/^https?:\/\//iu.test(normalized)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/iu.test(normalized)) {
      normalized = `https://${normalized}`;
    } else {
      return null;
    }
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function parseFaqForm(formData: FormData): AdminFAQInput {
  const status = requiredString(formData, "status");

  if (
    status !== "active" &&
    status !== "draft" &&
    status !== "expired" &&
    status !== "inactive"
  ) {
    throw new Error("status must be active, draft, expired, or inactive");
  }

  return {
    aliases: splitLines(optionalString(formData, "aliases")),
    answer: requiredString(formData, "answer"),
    category: requiredString(formData, "category"),
    keywords: splitLines(optionalString(formData, "keywords")),
    lastVerifiedAt: optionalString(formData, "lastVerifiedAt"),
    question: requiredString(formData, "question"),
    sourceName: requiredString(formData, "sourceName"),
    sourceUrl: normalizeExternalUrl(optionalString(formData, "sourceUrl")),
    status
  };
}
