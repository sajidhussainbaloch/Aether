import type { LlmProvider } from "./interface";
import { OpenAICompatibleProvider } from "./providers/openai-compatible";
import type { ProviderConfig } from "../aether-backend/types";

export function createLlmProvider(config: ProviderConfig): LlmProvider {
  return new OpenAICompatibleProvider(config);
}
