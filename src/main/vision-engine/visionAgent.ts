import type { VisionAnalysisRequest, VisionResult, VisionProgress } from "./types";
import { preprocessImages } from "./imagePreprocessor";
import { extractMetadata } from "./imageMetadata";
import { computeImageHash, getCached, setCached } from "./cache";
import { getVisionProvider } from "./visionRouter";
import { readFile } from "node:fs/promises";

async function loadInputs(
  input: VisionAnalysisRequest["images"],
  onProgress?: (status: VisionProgress) => void,
): Promise<Array<{ buffer: Buffer; mimeType: string }>> {
  const inputs = Array.isArray(input) ? input : [input];
  const results: Array<{ buffer: Buffer; mimeType: string }> = [];

  for (let i = 0; i < inputs.length; i++) {
    const item = inputs[i];
    onProgress?.({ phase: "preparing", imageIndex: i, totalImages: inputs.length, message: `Loading image ${i + 1}/${inputs.length}` });

    if (item.filePath) {
      const buffer = await readFile(item.filePath);
      const ext = item.filePath.split(".").pop()?.toLowerCase() ?? "png";
      const mimeMap: Record<string, string> = {
        png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
        gif: "image/gif", webp: "image/webp", bmp: "image/bmp",
        tiff: "image/tiff", svg: "image/svg+xml",
      };
      results.push({ buffer, mimeType: item.mimeType ?? mimeMap[ext] ?? "image/png" });
    } else if (item.data) {
      const buffer = Buffer.from(item.data, "base64");
      results.push({ buffer, mimeType: item.mimeType ?? "image/png" });
    }
  }

  return results;
}

export async function analyzeImages(
  request: VisionAnalysisRequest,
  onProgress?: (status: VisionProgress) => void,
): Promise<VisionResult> {
  try {
    onProgress?.({ phase: "preparing", message: "Reading images..." });

    const rawImages = await loadInputs(request.images, onProgress);
    if (rawImages.length === 0) {
      return {
        ok: false, error: "No valid images provided.",
        summary: "", description: "", ocrText: "", tables: [],
        detectedObjects: [], diagrams: [], metadata: {
          format: "", width: 0, height: 0, sizeBytes: 0, preprocessedSizeBytes: 0,
        },
        confidence: 0, provider: "", model: "", cached: false,
      };
    }

    onProgress?.({ phase: "preparing", message: "Preprocessing images..." });

    const processed = await preprocessImages(rawImages, request.options);

    const meta = await extractMetadata(processed[0].buffer);

    const hash = computeImageHash(processed.map((p) => p.buffer));
    if (request.options?.useCache !== false) {
      const cached = getCached(hash);
      if (cached) return { ...cached, cached: true };
    }

    if (!request.providerConfig) {
      return {
        ok: false, error: "No vision provider configuration provided.",
        summary: "", description: "", ocrText: "", tables: [],
        detectedObjects: [], diagrams: [], metadata: {
          format: meta.format, width: meta.width, height: meta.height,
          sizeBytes: rawImages.reduce((s, i) => s + i.buffer.length, 0),
          preprocessedSizeBytes: processed.reduce((s, p) => s + p.sizeBytes, 0),
          colorSpace: meta.colorSpace, dpi: meta.dpi,
        },
        confidence: 0, provider: "", model: "", cached: false,
      };
    }

    onProgress?.({ phase: "analyzing", message: "Analyzing with vision model..." });

    const provider = getVisionProvider(request.providerConfig);
    const result = await provider.analyze(
      request.providerConfig,
      processed.map((p) => ({ buffer: p.buffer, mimeType: p.mimeType })),
      request.prompt,
      onProgress,
    );

    result.metadata = {
      ...result.metadata,
      format: meta.format,
      width: meta.width,
      height: meta.height,
      sizeBytes: rawImages.reduce((s, i) => s + i.buffer.length, 0),
      preprocessedSizeBytes: processed.reduce((s, p) => s + p.sizeBytes, 0),
      colorSpace: meta.colorSpace,
      dpi: meta.dpi,
    };

    setCached(hash, result);

    onProgress?.({ phase: "complete", message: "Analysis complete" });
    return result;

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    onProgress?.({ phase: "error", message: msg });
    return {
      ok: false, error: msg,
      summary: "", description: "", ocrText: "", tables: [],
      detectedObjects: [], diagrams: [], metadata: {
        format: "", width: 0, height: 0, sizeBytes: 0, preprocessedSizeBytes: 0,
      },
      confidence: 0, provider: "", model: "", cached: false,
    };
  }
}
