import type { IVisionProvider } from "./providers/interface";
import type { VisionProviderConfig } from "./types";
import { OpenAICompatibleVisionProvider } from "./providers/openai";

const openaiProvider = new OpenAICompatibleVisionProvider();

export function getVisionProvider(_config: VisionProviderConfig): IVisionProvider {
  return openaiProvider;
}
