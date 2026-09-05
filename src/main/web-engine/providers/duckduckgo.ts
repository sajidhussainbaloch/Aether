import { parse } from "node-html-parser";
import type { WebSearchRequest, WebSearchResultItem, WebEngineResult, WebProgress } from "../types";
import type { ISearchProvider } from "./interface";

const DDG_HTML_URL = "https://html.duckduckgo.com/html";
const SEARCH_TIMEOUT_MS = 5_000;

export class DuckDuckGoProvider implements ISearchProvider {
  readonly id = "duckduckgo";
  readonly label = "DuckDuckGo";

  private abortController: AbortController | null = null;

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

    this.abortController = new AbortController();

    try {
      onProgress?.({ phase: "searching", message: "Searching DuckDuckGo..." });

      const params = new URLSearchParams({ q: query });
      const url = `${DDG_HTML_URL}?${params.toString()}`;

      const response = await fetch(url, {
        signal: AbortSignal.any([
          this.abortController.signal,
          AbortSignal.timeout(SEARCH_TIMEOUT_MS),
        ]),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (!response.ok) {
        return {
          ok: false,
          error: `DuckDuckGo returned status ${response.status}`,
        };
      }

      const html = await response.text();
      const items = this.parseResults(html, query);

      return {
        ok: true,
        query,
        results: items,
        totalResults: items.length,
        cached: false,
        provider: "duckduckgo",
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { ok: false, error: "Search cancelled." };
      }
      if (err instanceof DOMException && err.name === "TimeoutError") {
        return { ok: false, error: "DuckDuckGo search timed out." };
      }
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `DuckDuckGo search failed: ${msg}` };
    } finally {
      this.abortController = null;
    }
  }

  private parseResults(html: string, query: string): WebSearchResultItem[] {
    const root = parse(html);
    const items: WebSearchResultItem[] = [];
    const seen = new Set<string>();

    const resultElements = root.querySelectorAll(".result");

    for (const el of resultElements) {
      const titleEl = el.querySelector(".result__title a, .result__a");
      const snippetEl = el.querySelector(".result__snippet");
      const urlEl = el.querySelector(".result__url");

      const title = titleEl?.textContent?.trim() ?? "";
      let url = titleEl?.getAttribute("href") ?? "";
      const snippet = snippetEl?.textContent?.trim() ?? "";

      if (!title || !url) continue;

      if (url.startsWith("//")) url = `https:${url}`;
      if (url.startsWith("/")) url = `https://duckduckgo.com${url}`;

      const cleanUrl = this.extractDdgRedirect(url);
      if (seen.has(cleanUrl)) continue;
      seen.add(cleanUrl);

      items.push({
        title,
        url: cleanUrl,
        snippet: this.cleanSnippet(snippet),
        engine: "duckduckgo",
        position: items.length + 1,
      });

      if (items.length >= 10) break;
    }

    return items;
  }

  private extractDdgRedirect(url: string): string {
    try {
      const parsed = new URL(url);
      if (parsed.hostname === "duckduckgo.com" && parsed.searchParams.has("uddg")) {
        return parsed.searchParams.get("uddg") ?? url;
      }
      if (parsed.hostname === "duckduckgo.com" && parsed.searchParams.has("ru")) {
        return parsed.searchParams.get("ru") ?? url;
      }
    } catch {
      // fall through
    }
    return url;
  }

  private cleanSnippet(snippet: string): string {
    return snippet
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
}
