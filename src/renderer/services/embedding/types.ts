export type EmbeddingProviderConfig = {
  id: string;
  label: string;
  baseUrl: string;
  endpoint: string;
  apiKey: string;
  model: string;
  dimensions?: number;
};

export type EmbeddingResult = {
  ok: boolean;
  embeddings: number[][];
  error?: string;
};
