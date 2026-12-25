export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/gu, " ").trim();
}

export function stripQuestionPrefix(value: string): string {
  return normalizeWhitespace(value).replace(/^(?:ถาม\s*[:：]?\s+)/u, "").trim();
}

export function normalizeSearchText(value: string): string {
  const cleaned = stripQuestionPrefix(
    value.normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/gu, "")
  );
  return normalizeWhitespace(cleaned).toLocaleLowerCase("en-US");
}
