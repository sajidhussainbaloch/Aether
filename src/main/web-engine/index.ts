import { SearchRouter } from "./searchRouter";
import { WebCache } from "./cache";
import { planQuery } from "./queryPlanner";
import { downloadPages } from "./pageDownloader";
import { extractContent } from "./contentExtractor";
import { buildContext } from "./contextBuilder";
import type {
  WebSearchRequest,
  WebReadUrlRequest,
  WebEngineResult,
  WebProgress,
  ExtractedContent,
  BuiltContext,
} from "./types";

let cache: WebCache;
let searchRouter: SearchRouter;
let cancelSignal: AbortController | null = null;

export function initialize(userDataPath: string, braveApiKey?: string): void {
  cache = new WebCache({
    maxEntries: 100,
    searchTtlMs: 300_000,
    pageTtlMs: 900_000,
  });
  searchRouter = new SearchRouter(cache, braveApiKey);
}

export async function webSearch(
  request: WebSearchRequest,
  onProgress?: (p: WebProgress) => void,
): Promise<WebEngineResult & { context?: BuiltContext }> {
  const planned = planQuery(request.query);

  if (planned.isUrl && planned.url) {
    onProgress?.({ phase: "reading", message: "Reading page..." });
    const pageResult = await readUrlInternal({ url: planned.url }, onProgress);
    if (pageResult.ok && pageResult.content) {
      const contentMap = new Map<string, ExtractedContent>([[planned.url, pageResult.content]]);
      const context = buildContext(request.query, [], contentMap);
      return {
        ok: true,
        query: request.query,
        results: [{
          title: pageResult.content.title,
          url: planned.url,
          snippet: pageResult.content.excerpt,
        }],
        cached: pageResult.cached,
        provider: "read_url",
        context,
      };
    }
    return pageResult;
  }

  cancelSignal?.abort();
  cancelSignal = new AbortController();

  try {
    onProgress?.({ phase: "searching", message: "Searching web..." });

    const searchResult = await searchRouter.search(request, onProgress);
    if (!searchResult.ok) return searchResult;

    const ctx = buildContext(request.query, searchResult.results, new Map());
    return { ...searchResult, context: ctx };
  } finally {
    cancelSignal = null;
  }
}

async function readUrlInternal(
  request: WebReadUrlRequest,
  onProgress?: (p: WebProgress) => void,
): Promise<WebEngineResult & { content?: ExtractedContent }> {
  const cached = cache.getPage(request.url);
  if (cached) {
    return {
      ok: true,
      query: request.url,
      results: [{
        title: cached.title,
        url: request.url,
        snippet: cached.excerpt,
      }],
      cached: true,
      provider: "cache",
      content: cached,
    };
  }

  const result = await downloadPages([request.url], {
    maxConcurrent: 1,
    timeoutMs: 8_000,
  });

  if (result.pages.length === 0) {
    return {
      ok: false,
      error: result.errors[0]?.error ?? "Failed to fetch URL",
    };
  }

  const page = result.pages[0];
  const content = extractContent(page.html, page.url);
  cache.setPage(page.url, content);

  return {
    ok: true,
    query: request.url,
    results: [{
      title: content.title,
      url: page.url,
      snippet: content.excerpt,
    }],
    cached: false,
    provider: "read_url",
    content,
  };
}

export async function readUrl(
  request: WebReadUrlRequest,
  onProgress?: (p: WebProgress) => void,
): Promise<WebEngineResult & { content?: ExtractedContent }> {
  onProgress?.({ phase: "reading", message: "Reading page..." });
  const result = await readUrlInternal(request, onProgress);
  if (result.ok) {
    const cached = cache.getPage(request.url);
    return { ...result, content: cached ?? undefined };
  }
  return result;
}

export function cancelSearch(): void {
  cancelSignal?.abort();
  cancelSignal = null;
  searchRouter?.cancel();
}

export function clearCache(): void {
  cache?.clear();
}
