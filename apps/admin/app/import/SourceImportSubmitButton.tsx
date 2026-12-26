"use client";

import { useFormStatus } from "react-dom";

import type { AdminLang } from "../lib/i18n";

export function SourceImportSubmitButton({ lang = "th" }: { lang?: AdminLang }) {
  const isTh = lang === "th";
  const { pending } = useFormStatus();

  return (
    <button className="button" disabled={pending} type="submit">
      {pending
        ? isTh
          ? "กำลังสร้างฉบับร่าง..."
          : "Generating..."
        : isTh
          ? "สร้างฉบับร่าง FAQ ด้วย AI"
          : "Generate draft FAQs"}
    </button>
  );
}
