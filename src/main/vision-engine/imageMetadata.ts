import sharp from "sharp";

export type ImageMetadata = {
  format: string;
  width: number;
  height: number;
  sizeBytes: number;
  colorSpace?: string;
  dpi?: { x: number; y: number };
  hasAlpha?: boolean;
  exif?: Record<string, unknown>;
};

export async function extractMetadata(buffer: Buffer): Promise<ImageMetadata> {
  const meta = await sharp(buffer).metadata();
  return {
    format: meta.format ?? "unknown",
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    sizeBytes: buffer.length,
    colorSpace: meta.space,
    dpi: meta.density ? { x: meta.density, y: meta.density } : undefined,
    hasAlpha: meta.hasAlpha,
  };
}
