import { defaultChunkingOptions } from "@campus-qa/knowledge";

import type { AdminLang } from "../lib/i18n";
import { submitKnowledgeImportAction } from "./actions";
import { SourceImportFormClient } from "./SourceImportFormClient";

export function SourceImportForm({ lang = "th" }: { lang?: AdminLang }) {
  return (
    <SourceImportFormClient
      action={submitKnowledgeImportAction}
      chunkSizeWords={defaultChunkingOptions.chunkSizeWords}
      lang={lang}
      overlapWords={defaultChunkingOptions.overlapWords}
    />
  );
}
