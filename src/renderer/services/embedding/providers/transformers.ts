import type { EmbeddingResult } from "../types";
import type { EmbeddingProvider } from "../interface";

export class TransformersEmbeddingProvider implements EmbeddingProvider {
  readonly id = "transformers";
  readonly label = "Transformers.js (local)";
  private modelId: string;
  private pipeline: unknown = null;
  private loading = false;

  constructor(modelId = "Xenova/all-MiniLM-L6-v2") {
    this.modelId = modelId;
  }

  async embed(texts: string[]): Promise<EmbeddingResult> {
    try {
      if (!this.pipeline && !this.loading) {
        this.loading = true;
        // @ts-ignore - optional dependency
        const { pipeline } = await import("@xenova/transformers");
        this.pipeline = await pipeline("feature-extraction", this.modelId);
        this.loading = false;
      }

      if (!this.pipeline) {
        return { ok: false, embeddings: [], error: "Model failed to load" };
      }

      const extractor = this.pipeline as (text: string, options: { pooling: string; normalize: boolean }) => Promise<{ data: Float32Array }>;

      const results: number[][] = [];
      for (const text of texts) {
        const output = await extractor(text, { pooling: "mean", normalize: true });
        results.push(Array.from(output.data));
      }

      return { ok: true, embeddings: results };
    } catch (err) {
      return { ok: false, embeddings: [], error: err instanceof Error ? err.message : "Embedding failed" };
    }
  }
}
