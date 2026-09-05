import type { Chunk } from "./types";
import { retrieveRelevant } from "./retriever";
import type { EmbeddingProvider } from "../embedding/interface";

export type RagOptions = {
  topK?: number;
  minScore?: number;
  useEmbeddings?: boolean;
};

export class RagService {
  private embeddingProvider: EmbeddingProvider | null;

  constructor(embeddingProvider?: EmbeddingProvider | null) {
    this.embeddingProvider = embeddingProvider ?? null;
  }

  setEmbeddingProvider(provider: EmbeddingProvider | null): void {
    this.embeddingProvider = provider;
  }

  async retrieve(
    query: string,
    chunks: Chunk[],
    options?: RagOptions,
  ): Promise<{ chunk: Chunk; score: number }[]> {
    const opts: Required<RagOptions> = {
      topK: options?.topK ?? 5,
      minScore: options?.minScore ?? 0,
      useEmbeddings: options?.useEmbeddings ?? !!this.embeddingProvider,
    };

    // Always run BM25 as a baseline
    const bm25Results = retrieveRelevant(query, chunks, opts.topK * 2);

    if (!opts.useEmbeddings || !this.embeddingProvider) {
      return bm25Results.filter((r) => r.score >= opts.minScore);
    }

    // Hybrid: re-rank BM25 results with embeddings
    try {
      const embedResult = await this.embeddingProvider.embed([
        query,
        ...bm25Results.map((r) => r.chunk.text),
      ]);

      if (!embedResult.ok || embedResult.embeddings.length === 0) {
        return bm25Results.filter((r) => r.score >= opts.minScore);
      }

      const [queryEmbedding, ...chunkEmbeddings] = embedResult.embeddings;

      const reranked = bm25Results.map((result, i) => {
        const semanticScore = cosineSimilarity(queryEmbedding, chunkEmbeddings[i]);
        const bm25Norm = 1 - 1 / (1 + result.score);
        const blended = bm25Norm * 0.3 + semanticScore * 0.7;
        return { chunk: result.chunk, score: blended };
      });

      reranked.sort((a, b) => b.score - a.score);
      return reranked.slice(0, opts.topK).filter((r) => r.score >= opts.minScore);
    } catch {
      return bm25Results.filter((r) => r.score >= opts.minScore);
    }
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}
