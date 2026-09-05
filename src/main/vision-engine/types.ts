export type VisionInput = {
  filePath?: string;
  data?: string;
  mimeType?: string;
};

export type VisionAnalysisRequest = {
  images: VisionInput | VisionInput[];
  prompt?: string;
  providerConfig?: VisionProviderConfig;
  options?: {
    maxDimension?: number;
    stripMetadata?: boolean;
    quality?: number;
    useCache?: boolean;
  };
};

export type VisionProgress = {
  phase: "preparing" | "uploading" | "analyzing" | "complete" | "error";
  message?: string;
  imageIndex?: number;
  totalImages?: number;
  percent?: number;
};

export type VisionResult = {
  ok: boolean;
  error?: string;
  summary: string;
  description: string;
  ocrText: string;
  tables: string[];
  detectedObjects: string[];
  diagrams: string[];
  metadata: {
    format: string;
    width: number;
    height: number;
    sizeBytes: number;
    preprocessedSizeBytes: number;
    colorSpace?: string;
    dpi?: { x: number; y: number };
  };
  confidence: number;
  provider: string;
  model: string;
  rawResponse?: string;
  cached: boolean;
};

export type VisionProviderConfig = {
  baseUrl: string;
  endpoint: string;
  apiKey: string;
  modelId: string;
  providerId?: string;
};
