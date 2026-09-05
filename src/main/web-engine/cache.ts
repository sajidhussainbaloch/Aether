import { createHash } from "node:crypto";
import type { WebSearchResultItem, ExtractedContent } from "./types";

type CacheEntry<T> = { data: T; expiresAt: number };

export class WebCache {
  private searchCache = new Map<string, CacheEntry<{ results: WebSearchResultItem[]; totalResults?: number }>>();
  private pageCache = new Map<string, CacheEntry<ExtractedContent>>();
  private maxEntries: number;
  private searchTtlMs: number;
  private pageTtlMs: number;

  constructor(opts?: { maxEntries?: number; searchTtlMs?: number; pageTtlMs?: number }) {
    this.maxEntries = opts?.maxEntries ?? 100;
    this.searchTtlMs = opts?.searchTtlMs ?? 300_000;
    this.pageTtlMs = opts?.pageTtlMs ?? 900_000;
  }

  private hash(input: string): string {
    return createHash("sha256").update(input).digest("hex").slice(0, 16);
  }

  private prune<T>(map: Map<string, CacheEntry<T>>): void {
    if (map.size <= this.maxEntries) return;
    const entries = [...map.entries()].sort(
      (a, b) => a[1].expiresAt - b[1].expiresAt,
    );
    const toRemove = map.size - this.maxEntries;
    for (let i = 0; i < toRemove; i++) {
      map.delete(entries[i][0]);
    }
  }

  getSearch(query: string, numResults: number): { results: WebSearchResultItem[]; totalResults?: number } | null {
    const key = `search:${this.hash(query)}:${numResults}`;
    const entry = this.searchCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.searchCache.delete(key);
      return null;
    }
    return entry.data;
  }

  setSearch(
    query: string,
    numResults: number,
    data: { results: WebSearchResultItem[]; totalResults?: number },
  ): void {
    const key = `search:${this.hash(query)}:${numResults}`;
    this.searchCache.set(key, { data, expiresAt: Date.now() + this.searchTtlMs });
    this.prune(this.searchCache);
  }

  getPage(url: string): ExtractedContent | null {
    const key = `page:${this.hash(url)}`;
    const entry = this.pageCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.pageCache.delete(key);
      return null;
    }
    return entry.data;
  }

  setPage(url: string, data: ExtractedContent): void {
    const key = `page:${this.hash(url)}`;
    this.pageCache.set(key, { data, expiresAt: Date.now() + this.pageTtlMs });
    this.prune(this.pageCache);
  }

  clear(): void {
    this.searchCache.clear();
    this.pageCache.clear();
  }

  get size(): number {
    return this.searchCache.size + this.pageCache.size;
  }
}
