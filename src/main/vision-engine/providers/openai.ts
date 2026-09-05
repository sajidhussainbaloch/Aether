import type { IVisionProvider } from "./interface";
import type { VisionProviderConfig, VisionResult, VisionProgress } from "../types";

type OpenAiMessage = {
  role: string;
  content: Array<{ type: string; text?: string; image_url?: { url: string; detail: string } }>;
};

type OpenAiResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export class OpenAICompatibleVisionProvider implements IVisionProvider {
  readonly id = "openai-compatible";
  readonly label = "OpenAI Compatible";

  async analyze(
    config: VisionProviderConfig,
    images: Array<{ buffer: Buffer; mimeType: string }>,
    prompt: string | undefined,
    onProgress?: (status: VisionProgress) => void,
  ): Promise<VisionResult> {
    const url = `${config.baseUrl.replace(/\/+$/, "")}/${config.endpoint.replace(/^\/+/, "")}`;
    const apiKey = config.apiKey.trim();
    const authValue = apiKey.startsWith("Bearer ") ? apiKey : `Bearer ${apiKey}`;

    const content: Array<{ type: string; text?: string; image_url?: { url: string; detail: string } }> = [];

    const userPrompt = prompt || "Describe this image in detail. Extract any visible text, identify objects, and describe the scene.";
    content.push({ type: "text", text: userPrompt });

    onProgress?.({ phase: "uploading", message: "Uploading images...", totalImages: images.length });

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const base64 = img.buffer.toString("base64");
      content.push({
        type: "image_url",
        image_url: { url: `data:${img.mimeType};base64,${base64}`, detail: "auto" },
      });
      onProgress?.({ phase: "uploading", imageIndex: i, totalImages: images.length, percent: ((i + 1) / images.length) * 50 });
    }

    onProgress?.({ phase: "analyzing", message: "Analyzing with vision model..." });

    const body: OpenAiMessage = { role: "user", content };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authValue,
      },
      body: JSON.stringify({
        model: config.modelId,
        messages: [body],
        max_tokens: 4096,
        temperature: 0.2,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text().catch(() => "Unknown error");
      return {
        ok: false,
        error: `Vision provider request failed (${response.status}): ${errText.slice(0, 500)}`,
        summary: "", description: "", ocrText: "", tables: [],
        detectedObjects: [], diagrams: [], metadata: {
          format: "", width: 0, height: 0, sizeBytes: 0, preprocessedSizeBytes: 0,
        },
        confidence: 0, provider: config.providerId ?? "openai-compatible", model: config.modelId,
        cached: false,
      };
    }

    const data = (await response.json()) as OpenAiResponse;
    const rawText = data.choices?.[0]?.message?.content ?? "";

    onProgress?.({ phase: "complete", message: "Analysis complete" });

    return this.parseResponse(rawText, config, images);
  }

  private parseResponse(
    raw: string,
    config: VisionProviderConfig,
    images: Array<{ buffer: Buffer; mimeType: string }>,
  ): VisionResult {
    const totalSize = images.reduce((s, i) => s + i.buffer.length, 0);
    const summary = raw.length > 200 ? raw.slice(0, 200) + "..." : raw;

    return {
      ok: true,
      summary,
      description: raw,
      ocrText: "",
      tables: [],
      detectedObjects: [],
      diagrams: [],
      metadata: {
        format: images[0]?.mimeType ?? "unknown",
        width: 0,
        height: 0,
        sizeBytes: totalSize,
        preprocessedSizeBytes: totalSize,
      },
      confidence: 0.9,
      provider: config.providerId ?? "openai-compatible",
      model: config.modelId,
      rawResponse: raw,
      cached: false,
    };
  }
}
