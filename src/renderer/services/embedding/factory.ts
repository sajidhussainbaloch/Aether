import type { EmbeddingProvider } from "./interface";
import type { EmbeddingProviderConfig } from "./types";
import { OpenAIEmbeddingProvider } from "./providers/openai";
import { TransformersEmbeddingProvider } from "./providers/transformers";

export function createEmbeddingProvider(config: EmbeddingProviderConfig): EmbeddingProvider {
  switch (config.id) {
    case "transformers":
      return new TransformersEmbeddingProvider(config.model);
    default:
      return new OpenAIEmbeddingProvider(config);
  }
}
