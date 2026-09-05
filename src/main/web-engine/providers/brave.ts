import type { WebSearchRequest, WebSearchResultItem, WebEngineResult, WebProgress } from "../types";
import type { ISearchProvider } from "./interface";

const BRAVE_API_URL = "https://api.search.brave.com/res/v1/web/search";
const SEARCH_TIMEOUT_MS = 10_000;

type BraveWebResult = {
  title: string;
  url: string;
  description?: string;
  age?: string;
  language?: string;
  source?: string;
};

type BraveSearchResponse = {
  web?: {
    results?: BraveWebResult[];
  };
  query?: {
    original: string;
  };
};

export class BraveProvider implements ISearchProvider {
  readonly id = "brave";
  readonly label = "Brave Search";

  private apiKey: string;
  private abortController: AbortController | null = null;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  setApiKey(key: string): void {
    this.apiKey = key;
  }

  get hasApiKey(): boolean {
    return this.apiKey.length > 0;
  }

  cancel(): void {
    this.abortController?.abort();
    this.abortController = null;
  }

  async search(
    request: WebSearchRequest,
    onProgress?: (p: WebProgress) => void,
  ): Promise<WebEngineResult> {
    const query = request.query.trim();
    if (!query) return { ok: false, error: "Search query is empty." };

    if (!this.apiKey) {
      return { ok: false, error: "Brave Search API key is not configured." };
    }

    this.abortController = new AbortController();

    try {
      onProgress?.({ phase: "searching", message: "Searching Brave..." });

      const params = new URLSearchParams({
        q: query,
        count: String(Math.min(request.numResults ?? 10, 20)),
        safesearch: "moderate",
      });

      const url = `${BRAVE_API_URL}?${params.toString()}`;

      const response = await fetch(url, {
        signal: AbortSignal.any([
          this.abortController.signal,
          AbortSignal.timeout(SEARCH_TIMEOUT_MS),
        ]),
        headers: {
          "X-Subscription-Token": this.apiKey,
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        return {
          ok: false,
          error: `Brave Search returned status ${response.status}: ${text.slice(0, 200)}`,
        };
      }

      const data = (await response.json()) as BraveSearchResponse;
      const results = data.web?.results ?? [];

      const items: WebSearchResultItem[] = results
        .filter((r) => r.url && r.title)
        .slice(0, request.numResults ?? 10)
        .map((r, i) => ({
          title: r.title,
          url: r.url,
          snippet: r.description ?? "",
          engine: "brave",
          position: i + 1,
        }));

      return {
        ok: true,
        query,
        results: items,
        totalResults: items.length,
        cached: false,
        provider: "brave",
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { ok: false, error: "Search cancelled." };
      }
      if (err instanceof DOMException && err.name === "TimeoutError") {
        return { ok: false, error: "Brave Search timed out." };
      }
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Brave Search failed: ${msg}` };
    } finally {
      this.abortController = null;
    }
  }
}
