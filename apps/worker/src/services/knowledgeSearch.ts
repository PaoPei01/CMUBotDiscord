import type { SupabaseFetchClient } from "./supabaseClient.js";
import { normalizeSearchText, stripQuestionPrefix } from "../utils/normalizeText.js";

type SourceRow = {
  id: string;
  last_verified_at: string | null;
  name: string;
  url: string | null;
};

type FAQRow = {
  answer_full: string | null;
  answer_short: string;
  audience: string | null;
  category: string;
  faculty_group: string | null;
  id: string;
  priority: string | null;
  question: string;
  source: SourceRow | null;
  source_page: string | null;
  source_quote: string | null;
  status: string;
  valid_from: string | null;
  valid_until: string | null;
};

type AliasRow = {
  alias: string;
  faq_id: string;
};

type KeywordRow = {
  faq_id: string;
  keyword: string;
};

type SearchRpcRow = Omit<FAQRow, "source" | "status"> & {
  source_id: string | null;
  source_last_verified_at: string | null;
  source_name: string | null;
  source_url: string | null;
};

type FullTextRow = SearchRpcRow & {
  rank: number;
};

type QuestionLogInsertRow = {
  id: string;
};

export type KnowledgeSearchMethod =
  | "exact"
  | "alias"
  | "keyword"
  | "full_text"
  | "vector"
  | "fuzzy"
  | "none";

export type VectorSearchOptions = {
  apiKey?: string;
  modelName?: string;
};

type EmbeddingMatchRow = {
  content: string;
  faq_id: string;
  similarity: number;
};

const DEFAULT_VECTOR_MODEL = "gemini-embedding-001";
const VECTOR_SIMILARITY_THRESHOLD = 0.72;

export type KnowledgeSearchResult = {
  answerFull: string | null;
  answerShort: string | null;
  audience: string | null;
  category: string | null;
  confidence: number;
  facultyGroup: string | null;
  faqId: string | null;
  lastVerifiedAt: string | null;
  matchedReason: string | null;
  method: KnowledgeSearchMethod;
  priority: string | null;
  question: string | null;
  sourceName: string | null;
  sourcePage: string | null;
  sourceQuote: string | null;
  sourceUrl: string | null;
  validFrom: string | null;
  validUntil: string | null;
};

const noneResult: KnowledgeSearchResult = {
  answerFull: null,
  answerShort: null,
  audience: null,
  category: null,
  confidence: 0,
  facultyGroup: null,
  faqId: null,
  lastVerifiedAt: null,
  matchedReason: null,
  method: "none",
  priority: null,
  question: null,
  sourceName: null,
  sourcePage: null,
  sourceQuote: null,
  sourceUrl: null,
  validFrom: null,
  validUntil: null
};

function toResult(
  faq: FAQRow,
  method: Exclude<KnowledgeSearchMethod, "none">,
  confidence: number,
  matchedReason: string
): KnowledgeSearchResult {
  return {
    answerFull: faq.answer_full,
    answerShort: faq.answer_short,
    audience: faq.audience,
    category: faq.category,
    confidence,
    facultyGroup: faq.faculty_group,
    faqId: faq.id,
    lastVerifiedAt: faq.source?.last_verified_at ?? null,
    matchedReason,
    method,
    priority: faq.priority,
    question: faq.question,
    sourceName: faq.source?.name ?? null,
    sourcePage: faq.source_page,
    sourceQuote: faq.source_quote,
    sourceUrl: faq.source?.url ?? null,
    validFrom: faq.valid_from,
    validUntil: faq.valid_until
  };
}

function searchRpcRowToFaq(row: SearchRpcRow): FAQRow {
  return {
    answer_full: row.answer_full,
    answer_short: row.answer_short,
    audience: row.audience,
    category: row.category,
    faculty_group: row.faculty_group,
    id: row.id,
    priority: row.priority,
    question: row.question,
    source: row.source_id
      ? {
          id: row.source_id,
          last_verified_at: row.source_last_verified_at,
          name: row.source_name ?? "ไม่ระบุแหล่งข้อมูล",
          url: row.source_url
        }
      : null,
    source_page: row.source_page,
    source_quote: row.source_quote,
    status: "active",
    valid_from: row.valid_from,
    valid_until: row.valid_until
  };
}

function isExpired(validUntil: string | null): boolean {
  return validUntil ? new Date(validUntil).getTime() < Date.now() : false;
}

function searchableText(faq: FAQRow, aliases: AliasRow[], keywords: KeywordRow[]): string {
  return normalizeSearchText(
    [
      faq.category,
      faq.question,
      faq.answer_short,
      faq.answer_full,
      faq.source_quote,
      ...aliases.filter((alias) => alias.faq_id === faq.id).map((alias) => alias.alias),
      ...keywords.filter((keyword) => keyword.faq_id === faq.id).map((keyword) => keyword.keyword)
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function uniqueTokens(value: string): string[] {
  return [...new Set(normalizeSearchText(value).split(" ").filter((token) => token.length >= 2))];
}

function tokenOverlapConfidence(question: string, text: string): number {
  const tokens = uniqueTokens(question);

  if (tokens.length === 0) {
    return 0;
  }

  const matched = tokens.filter((token) => text.includes(token)).length;
  const ratio = matched / tokens.length;

  if (ratio < 0.55) {
    return 0;
  }

  return Math.min(85, Math.max(70, Math.round(70 + ratio * 15)));
}

function levenshteinDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 0; leftIndex < left.length; leftIndex += 1) {
    const current = [leftIndex + 1];

    for (let rightIndex = 0; rightIndex < right.length; rightIndex += 1) {
      const substitutionCost = left[leftIndex] === right[rightIndex] ? 0 : 1;
      current[rightIndex + 1] = Math.min(
        current[rightIndex]! + 1,
        previous[rightIndex + 1]! + 1,
        previous[rightIndex]! + substitutionCost
      );
    }

    previous.splice(0, previous.length, ...current);
  }

  return previous[right.length] ?? 0;
}

function fuzzyConfidence(question: string, candidates: string[]): { confidence: number; value: string | null } {
  const normalizedQuestion = normalizeSearchText(question);
  let best = { confidence: 0, value: null as string | null };

  for (const candidate of candidates) {
    const normalizedCandidate = normalizeSearchText(candidate);

    if (!normalizedCandidate) {
      continue;
    }

    const maxLength = Math.max(normalizedQuestion.length, normalizedCandidate.length);
    const distance = levenshteinDistance(normalizedQuestion, normalizedCandidate);
    const similarity = maxLength === 0 ? 0 : 1 - distance / maxLength;
    const confidence = Math.round(60 + Math.max(0, similarity - 0.55) * (15 / 0.3));

    if (similarity >= 0.55 && confidence > best.confidence) {
      best = {
        confidence: Math.min(75, Math.max(60, confidence)),
        value: candidate
      };
    }
  }

  return best;
}

async function searchRpc(
  client: SupabaseFetchClient,
  rpcName: string,
  question: string
): Promise<SearchRpcRow | null> {
  try {
    const [match] = await client.request<SearchRpcRow[]>(`rpc/${rpcName}`, {
      body: JSON.stringify({
        search_query: question
      }),
      method: "POST"
    });

    return match ?? null;
  } catch {
    return null;
  }
}

async function fullTextRpc(
  client: SupabaseFetchClient,
  question: string
): Promise<FullTextRow | null> {
  try {
    const [match] = await client.request<FullTextRow[]>("rpc/search_active_faqs_full_text", {
      body: JSON.stringify({
        match_count: 5,
        search_query: question
      }),
      method: "POST"
    });

    return match ?? null;
  } catch {
    return null;
  }
}

async function loadFuzzyFallbackData(client: SupabaseFetchClient): Promise<{
  aliases: AliasRow[];
  faqs: FAQRow[];
  keywords: KeywordRow[];
}> {
  const faqs = await client.request<FAQRow[]>(
    "faqs?select=*,source:sources(id,name,url,last_verified_at)&status=eq.active"
  );
  const activeFaqs = faqs.filter((faq) => faq.status === "active" && !isExpired(faq.valid_until));

  if (activeFaqs.length === 0) {
    return {
      aliases: [],
      faqs: [],
      keywords: []
    };
  }

  const encodedIds = activeFaqs.map((faq) => `"${faq.id}"`).join(",");
  const [aliases, keywords] = await Promise.all([
    client.request<AliasRow[]>(
      `faq_aliases?select=faq_id,alias&faq_id=in.(${encodedIds})`
    ),
    client.request<KeywordRow[]>(
      `faq_keywords?select=faq_id,keyword&faq_id=in.(${encodedIds})`
    )
  ]);

  return {
    aliases,
    faqs: activeFaqs,
    keywords
  };
}

async function embedQueryText(
  text: string,
  options: { apiKey: string; modelName: string }
): Promise<number[] | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.modelName)}:embedContent?key=${encodeURIComponent(options.apiKey)}`;
  const response = await fetch(url, {
    body: JSON.stringify({
      content: { parts: [{ text }] },
      outputDimensionality: 768
    }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
    signal: AbortSignal.timeout(10_000)
  });

  if (!response.ok) {
    return null;
  }

  const data: { embedding?: { values?: number[] } } = await response.json();
  const values = data.embedding?.values;
  return Array.isArray(values) && values.length > 0 ? values : null;
}

async function vectorSearch(
  client: SupabaseFetchClient,
  question: string,
  options?: VectorSearchOptions
): Promise<KnowledgeSearchResult | null> {
  if (!options?.apiKey) {
    return null;
  }

  const modelName = options.modelName?.trim() || DEFAULT_VECTOR_MODEL;

  try {
    const embedding = await embedQueryText(question, {
      apiKey: options.apiKey,
      modelName
    });
    if (!embedding) {
      return null;
    }

    const matches = await client.request<EmbeddingMatchRow[]>("rpc/match_faq_embeddings", {
      body: JSON.stringify({
        match_count: 3,
        match_embedding_model: modelName,
        query_embedding: `[${embedding.join(",")}]`
      }),
      method: "POST"
    });

    const top = matches[0];
    if (!top || top.similarity < VECTOR_SIMILARITY_THRESHOLD) {
      return null;
    }

    const faqs = await client.request<FAQRow[]>(
      `faqs?id=eq.${encodeURIComponent(top.faq_id)}&select=*,source:sources(id,name,url,last_verified_at)&status=eq.active&limit=1`
    );
    const faq = faqs[0];
    if (!faq || faq.status !== "active" || isExpired(faq.valid_until)) {
      return null;
    }

    const confidence = Math.min(88, Math.max(72, Math.round(top.similarity * 92)));
    return toResult(
      faq,
      "vector",
      confidence,
      `Vector similarity (${modelName}): ${top.similarity.toFixed(3)}`
    );
  } catch {
    return null;
  }
}

export async function searchKnowledge(
  client: SupabaseFetchClient,
  question: string,
  embeddingOptions?: VectorSearchOptions
): Promise<KnowledgeSearchResult> {
  const cleanedQuestion = stripQuestionPrefix(question);
  const normalizedQuestion = normalizeSearchText(cleanedQuestion);

  if (!normalizedQuestion) {
    return noneResult;
  }

  const [exactMatch, aliasMatch, fullTextMatch, keywordMatch] = await Promise.all([
    searchRpc(client, "search_active_faq_exact", cleanedQuestion),
    searchRpc(client, "search_active_faq_alias", cleanedQuestion),
    fullTextRpc(client, cleanedQuestion),
    searchRpc(client, "search_active_faq_keyword", cleanedQuestion)
  ]);

  if (exactMatch) {
    return toResult(searchRpcRowToFaq(exactMatch), "exact", 95, "Exact question match");
  }

  if (aliasMatch) {
    return toResult(searchRpcRowToFaq(aliasMatch), "alias", 90, "Alias match");
  }

  if (fullTextMatch) {
    const confidence = Math.min(85, Math.max(70, Math.round(70 + fullTextMatch.rank * 100)));
    return toResult(
      searchRpcRowToFaq(fullTextMatch),
      "full_text",
      confidence,
      `PostgreSQL full-text rank: ${fullTextMatch.rank.toFixed(4)}`
    );
  }

  // Prefer semantic vector search BEFORE broad single-keyword matching so queries like
  // "รถม่วงสาย 5 ผ่านคณะไหนบ้าง" match the Line 4-6 FAQ rather than a generic "รถม่วง" keyword.
  const vectorMatch = await vectorSearch(client, cleanedQuestion, embeddingOptions);
  if (vectorMatch) {
    return vectorMatch;
  }

  if (keywordMatch) {
    return toResult(searchRpcRowToFaq(keywordMatch), "keyword", 80, "Keyword match");
  }

  const { aliases, faqs, keywords } = await loadFuzzyFallbackData(client).catch(() => ({
    aliases: [],
    faqs: [],
    keywords: []
  }));
  if (faqs.length === 0) {
    return noneResult;
  }

  const fullTextScores = faqs
    .map((faq) => ({
      confidence: tokenOverlapConfidence(
        question,
        searchableText(faq, aliases, keywords)
      ),
      faq
    }))
    .filter((entry) => entry.confidence > 0)
    .sort((left, right) => right.confidence - left.confidence);

  if (fullTextScores[0]) {
    return toResult(
      fullTextScores[0].faq,
      "full_text",
      fullTextScores[0].confidence,
      "Deterministic token overlap fallback"
    );
  }

  const fuzzyScores = faqs
    .map((faq) => {
      const candidates = [
        faq.question,
        ...aliases.filter((alias) => alias.faq_id === faq.id).map((alias) => alias.alias),
        ...keywords.filter((keyword) => keyword.faq_id === faq.id).map((keyword) => keyword.keyword)
      ];
      return {
        faq,
        ...fuzzyConfidence(question, candidates)
      };
    })
    .filter((entry) => entry.confidence >= 60)
    .sort((left, right) => right.confidence - left.confidence);

  if (fuzzyScores[0]) {
    return toResult(
      fuzzyScores[0].faq,
      "fuzzy",
      fuzzyScores[0].confidence,
      fuzzyScores[0].value ? `Fuzzy match: ${fuzzyScores[0].value}` : "Fuzzy match"
    );
  }

  return noneResult;
}

export async function logQuestion(
  client: SupabaseFetchClient,
  input: {
    confidence: number;
    discordGuildId: string | null;
    discordUserId: string | null;
    matchedFaqId: string | null;
    method: string;
    responseTimeMs: number;
    userQuestion: string;
  }
): Promise<string | null> {
  try {
    const [row] = await client.request<QuestionLogInsertRow[]>("question_logs?select=id", {
      body: JSON.stringify({
        confidence: input.confidence,
        discord_guild_id: input.discordGuildId,
        discord_user_id: input.discordUserId,
        matched_faq_id: input.matchedFaqId,
        method: input.method,
        response_time_ms: input.responseTimeMs,
        user_question: input.userQuestion
      }),
      headers: {
        Prefer: "return=representation"
      },
      method: "POST"
    });

    return row?.id ?? null;
  } catch {
    // Question logging must not block the Discord response.
    return null;
  }
}

export async function saveFeedback(
  client: SupabaseFetchClient,
  input: {
    discordUserId: string | null;
    questionLogId: string;
    vote: "up" | "down";
  }
): Promise<void> {
  if (input.discordUserId) {
    // Update existing vote from same user or insert new one (enforced by unique index)
    const updated = await client.request<Array<{ id: string }>>(
      `feedback?question_log_id=eq.${encodeURIComponent(input.questionLogId)}&discord_user_id=eq.${encodeURIComponent(input.discordUserId)}`,
      {
        body: JSON.stringify({ vote: input.vote }),
        headers: { Prefer: "return=representation" },
        method: "PATCH"
      }
    );
    if (Array.isArray(updated) && updated.length > 0) {
      return;
    }
  }
  await client.request("feedback", {
    body: JSON.stringify({
      discord_user_id: input.discordUserId,
      question_log_id: input.questionLogId,
      vote: input.vote
    }),
    headers: { Prefer: "return=minimal" },
    method: "POST"
  });
}
