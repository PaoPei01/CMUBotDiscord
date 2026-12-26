import {
  createSupabaseDatabaseService,
  getExistingEmbeddingFaqIds,
  getKnowledgeEntries,
  upsertFaqEmbedding
} from "@campus-qa/database";
import { buildEmbeddingContent } from "@campus-qa/knowledge";

import { assertAdminApiAuth } from "../../../lib/auth";

const DEFAULT_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;

type GeminiEmbedResponse = {
  embedding?: {
    values?: number[];
  };
};

async function generateGeminiEmbedding({
  apiKey,
  modelName,
  text
}: {
  apiKey: string;
  modelName: string;
  text: string;
}): Promise<number[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:embedContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    body: JSON.stringify({
      content: { parts: [{ text }] },
      outputDimensionality: EMBEDDING_DIMENSIONS
    }),
    headers: { "Content-Type": "application/json" },
    method: "POST"
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini embedContent failed (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as GeminiEmbedResponse;
  const values = data.embedding?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("Gemini embedContent response did not include embedding values");
  }

  return values;
}

export async function POST(request: Request): Promise<Response> {
  if (!(await assertAdminApiAuth())) {
    return Response.json({ error: "Admin authentication required" }, { status: 401 });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const modelName = (process.env.EMBEDDING_MODEL ?? "").trim() || DEFAULT_MODEL;

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: "Supabase service configuration is missing" }, { status: 500 });
  }
  if (!geminiApiKey) {
    return Response.json({ error: "GEMINI_API_KEY is missing" }, { status: 500 });
  }

  const force = new URL(request.url).searchParams.get("force") === "1";
  const database = createSupabaseDatabaseService({ serviceRoleKey, supabaseUrl });

  const [entries, existingIds] = await Promise.all([
    getKnowledgeEntries(database),
    force ? Promise.resolve([]) : getExistingEmbeddingFaqIds(database, modelName)
  ]);
  const existingSet = new Set(existingIds);

  let generated = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const entry of entries) {
    if (!force && existingSet.has(entry.faqId)) {
      skipped += 1;
      continue;
    }

    try {
      const content = buildEmbeddingContent(entry);
      const embedding = await generateGeminiEmbedding({
        apiKey: geminiApiKey,
        modelName,
        text: content
      });
      await upsertFaqEmbedding(database, {
        content,
        embedding,
        embeddingModel: modelName,
        faqId: entry.faqId
      });
      generated += 1;
    } catch (error) {
      failed += 1;
      if (errors.length < 5) {
        errors.push(`${entry.faqId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  return Response.json({
    errors,
    failed,
    generated,
    model: modelName,
    skipped,
    total: entries.length
  });
}
