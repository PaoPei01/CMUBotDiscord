export interface EmbeddingProvider {
  readonly modelName: string;
  embed(text: string): Promise<number[]>;
}

export type GeminiEmbeddingProviderOptions = {
  apiKey: string;
  modelName?: string;
  outputDimensionality?: number;
};

type GeminiEmbedResponse = {
  embedding?: {
    values?: number[];
  };
  error?: {
    message?: string;
  };
};

export const DEFAULT_GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
export const DEFAULT_EMBEDDING_DIMENSIONS = 768;

export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly modelName: string;
  private readonly outputDimensionality: number;

  constructor(private readonly options: GeminiEmbeddingProviderOptions) {
    this.modelName = options.modelName?.trim() || DEFAULT_GEMINI_EMBEDDING_MODEL;
    this.outputDimensionality = options.outputDimensionality ?? DEFAULT_EMBEDDING_DIMENSIONS;
  }

  async embed(text: string): Promise<number[]> {
    if (!this.options.apiKey) {
      throw new Error("GEMINI_API_KEY is required to generate embeddings");
    }

    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error("Embedding text must not be empty");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelName)}:embedContent?key=${encodeURIComponent(this.options.apiKey)}`;
    const response = await fetch(url, {
      body: JSON.stringify({
        content: {
          parts: [{ text: trimmed }]
        },
        outputDimensionality: this.outputDimensionality
      }),
      headers: {
        "Content-Type": "application/json"
      },
      method: "POST"
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `Gemini embedContent failed (${response.status}): ${errText.slice(0, 300)}`
      );
    }

    const data = (await response.json()) as GeminiEmbedResponse;
    const values = data.embedding?.values;

    if (!Array.isArray(values) || values.length === 0) {
      throw new Error("Gemini embedContent response did not include embedding values");
    }

    return values;
  }
}
