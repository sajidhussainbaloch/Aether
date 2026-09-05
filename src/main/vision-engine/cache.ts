import type { VisionResult } from "./types";
import crypto from "node:crypto";

type CacheEntry = {
  hash: string;
  result: VisionResult;
  timestamp: number;
};

const cache = new Map<string, CacheEntry>();
const MAX_SIZE = 50;
const TTL_MS = 30 * 60 * 1000;

export function computeImageHash(buffers: Buffer[]): string {
  const hash = crypto.createHash("sha256");
  for (const buf of buffers) {
    hash.update(buf.slice(0, 4096));
  }
  return hash.digest("hex").slice(0, 16);
}

export function getCached(hash: string): VisionResult | undefined {
  const entry = cache.get(hash);
  if (!entry) return undefined;
  if (Date.now() - entry.timestamp > TTL_MS) {
    cache.delete(hash);
    return undefined;
  }
  return entry.result;
}

export function setCached(hash: string, result: VisionResult): void {
  if (cache.size >= MAX_SIZE) {
    const oldest = cache.entries().next();
    if (oldest.value) cache.delete(oldest.value[0]);
  }
  cache.set(hash, { hash, result, timestamp: Date.now() });
}

export function clearCache(): void {
  cache.clear();
}

export function getCacheSize(): number {
  return cache.size;
}
