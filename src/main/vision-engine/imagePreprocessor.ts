import sharp from "sharp";
import { MAX_IMAGE_PIXELS, DEFAULT_QUALITY, CONVERT_TARGET } from "./supportedFormats";

export type PreprocessedImage = {
  buffer: Buffer;
  mimeType: string;
  originalFormat: string;
  width: number;
  height: number;
  sizeBytes: number;
};

function normalizeFormat(fmt: string): string {
  if (fmt === "jpg") return "jpeg";
  return fmt;
}

const WEB_FORMATS = new Set(["png", "jpeg", "webp", "gif"]);

export async function preprocessImages(
  inputs: Array<{ buffer: Buffer; mimeType: string }>,
  opts?: { maxDimension?: number; stripMetadata?: boolean; quality?: number },
): Promise<PreprocessedImage[]> {
  const maxDim = opts?.maxDimension ?? MAX_IMAGE_PIXELS;
  const quality = opts?.quality ?? DEFAULT_QUALITY;
  const stripMeta = opts?.stripMetadata !== false;

  return Promise.all(
    inputs.map(async (input) => {
      let pipeline = sharp(input.buffer);

      pipeline = pipeline.rotate();

      const meta = await pipeline.metadata();

      if ((meta.width ?? 0) > maxDim || (meta.height ?? 0) > maxDim) {
        pipeline = pipeline.resize({
          width: maxDim,
          height: maxDim,
          fit: "inside",
          withoutEnlargement: true,
        });
      }

      if (stripMeta) {
        pipeline = pipeline.withMetadata({ exif: undefined, icc: undefined });
      }

      const fmt = normalizeFormat(meta.format ?? "png");
      const outputFormat = WEB_FORMATS.has(fmt) ? fmt : CONVERT_TARGET;

      switch (outputFormat) {
        case "jpeg":
          pipeline = pipeline.jpeg({ quality, progressive: true });
          break;
        case "png":
          pipeline = pipeline.png({ compressionLevel: 6, palette: true });
          break;
        case "webp":
          pipeline = pipeline.webp({ quality });
          break;
        case "gif":
          pipeline = pipeline.gif({});
          break;
        default:
          pipeline = pipeline.png({ compressionLevel: 6 });
      }

      const buffer = await pipeline.toBuffer();
      const finalMeta = await sharp(buffer).metadata();

      return {
        buffer,
        mimeType: `image/${outputFormat}`,
        originalFormat: fmt,
        width: finalMeta.width ?? 0,
        height: finalMeta.height ?? 0,
        sizeBytes: buffer.length,
      };
    }),
  );
}
