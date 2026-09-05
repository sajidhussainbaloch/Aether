import type { EmbeddingResult, EmbeddingProviderConfig } from "../types";
import type { EmbeddingProvider } from "../interface";

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  readonly id: string;
  readonly label: string;
  private config: EmbeddingProviderConfig;

  constructor(config: EmbeddingProviderConfig) {
    this.id = config.id;
    this.label = config.label;
    this.config = config;
  }

  async embed(texts: string[]): Promise<EmbeddingResult> {
    try {
      const trimmedKey = this.config.apiKey.trim();
      const authValue = trimmedKey.startsWith("Bearer ") ? trimmedKey : `Bearer ${trimmedKey}`;

      const response = await window.aether.httpRequest({
        url: `${this.config.baseUrl}${this.config.endpoint}`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authValue,
        },
        body: JSON.stringify({
          model: this.config.model,
          input: texts,
        }),
      });

      if (!response.ok) {
        return { ok: false, embeddings: [], error: `HTTP ${response.status}: ${response.text.slice(0, 200)}` };
      }

      const data = JSON.parse(response.text) as {
        data?: Array<{ embedding: number[] }>;
      };

      if (!data.data || !Array.isArray(data.data)) {
        return { ok: false, embeddings: [], error: "Unexpected API response format" };
      }

      return { ok: true, embeddings: data.data.map((d) => d.embedding) };
    } catch (err) {
      return { ok: false, embeddings: [], error: err instanceof Error ? err.message : "Embedding request failed" };
    }
  }
}
