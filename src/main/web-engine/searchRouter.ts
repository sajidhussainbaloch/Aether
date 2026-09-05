import type { WebSearchRequest, WebSearchResultItem, WebEngineResult, WebProgress } from "./types";
import { DuckDuckGoProvider } from "./providers/duckduckgo";
import { BraveProvider } from "./providers/brave";
import { WebCache } from "./cache";

export class SearchRouter {
  private primary: DuckDuckGoProvider;
  private fallback: BraveProvider;
  private cache: WebCache;

  constructor(cache: WebCache, braveApiKey?: string) {
    this.primary = new DuckDuckGoProvider();
    this.fallback = new BraveProvider(braveApiKey ?? "");
    this.cache = cache;
  }

  setBraveApiKey(key: string): void {
    this.fallback.setApiKey(key);
  }

  cancel(): void {
    this.primary.cancel();
    this.fallback.cancel();
  }

  async search(
    request: WebSearchRequest,
    onProgress?: (p: WebProgress) => void,
  ): Promise<WebEngineResult> {
    const numResults = request.numResults ?? 10;

    const cached = this.cache.getSearch(request.query, numResults);
    if (cached) {
      return {
        ok: true,
        query: request.query,
        results: cached.results,
        totalResults: cached.totalResults,
        cached: true,
        provider: "cache",
      };
    }

    // Try DuckDuckGo first
    const result = await this.primary.search(request, onProgress);

    // If DDG fails and Brave API key is available, try Brave as fallback
    if (!result.ok && (request.braveApiKey || this.fallback.hasApiKey)) {
      if (request.braveApiKey) {
        this.fallback.setApiKey(request.braveApiKey);
      }
      const fallbackResult = await this.fallback.search(request, onProgress);
      if (fallbackResult.ok) {
        this.cache.setSearch(request.query, numResults, {
          results: fallbackResult.results,
          totalResults: fallbackResult.totalResults,
        });
      }
      return fallbackResult;
    }

    if (result.ok) {
      this.cache.setSearch(request.query, numResults, {
        results: result.results,
        totalResults: result.totalResults,
      });
    }

    return result;
  }
}
