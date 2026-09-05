import type { ParsedDocument, Chunk } from "./types";

type CacheEntry = {
  document: ParsedDocument;
  chunks: Chunk[];
  cachedAt: number;
};

export class AnalysisCache {
  private store = new Map<string, CacheEntry>();
  private maxEntries: number;
  private ttlMs: number;

  constructor(maxEntries = 50, ttlMinutes = 30) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMinutes * 60 * 1000;
  }

  get(key: string): { document: ParsedDocument; chunks: Chunk[] } | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() - entry.cachedAt > this.ttlMs) {
      this.store.delete(key);
      return undefined;
    }

    return { document: entry.document, chunks: entry.chunks };
  }

  set(key: string, document: ParsedDocument, chunks: Chunk[]): void {
    if (this.store.size >= this.maxEntries) {
      // Evict oldest
      let oldestKey: string | undefined;
      let oldestTime = Infinity;
      for (const [k, v] of this.store) {
        if (v.cachedAt < oldestTime) {
          oldestTime = v.cachedAt;
          oldestKey = k;
        }
      }
      if (oldestKey) this.store.delete(oldestKey);
    }

    this.store.set(key, {
      document,
      chunks,
      cachedAt: Date.now(),
    });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}
