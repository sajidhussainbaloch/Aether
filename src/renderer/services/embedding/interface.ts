import type { EmbeddingResult } from "./types";

export interface EmbeddingProvider {
  readonly id: string;
  readonly label: string;
  embed(texts: string[]): Promise<EmbeddingResult>;
}
