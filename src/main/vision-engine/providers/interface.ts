import type { VisionProviderConfig, VisionResult, VisionProgress } from "../types";

export interface IVisionProvider {
  readonly id: string;
  readonly label: string;
  analyze(
    config: VisionProviderConfig,
    images: Array<{ buffer: Buffer; mimeType: string }>,
    prompt: string | undefined,
    onProgress?: (status: VisionProgress) => void
  ): Promise<VisionResult>;
}
