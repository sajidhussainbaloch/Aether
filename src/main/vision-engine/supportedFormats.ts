export const SUPPORTED_FORMATS = [
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "tiff", "svg",
] as const;

export const FORMAT_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  tiff: "image/tiff",
  svg: "image/svg+xml",
  ico: "image/x-icon",
};

export const CONVERT_TARGET = "png";

export const MAX_IMAGE_PIXELS = 4096;
export const DEFAULT_QUALITY = 85;
