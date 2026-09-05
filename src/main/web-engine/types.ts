export type WebProgressPhase =
  | "searching"
  | "reading"
  | "extracting"
  | "done"
  | "error";

export type WebProgress = {
  phase: WebProgressPhase;
  message?: string;
  percent?: number;
};

export type WebSearchRequest = {
  query: string;
  numResults?: number;
  sessionId?: string;
  braveApiKey?: string;
};

export type WebReadUrlRequest = {
  url: string;
};

export type WebSearchResultItem = {
  title: string;
  url: string;
  snippet: string;
  engine?: string;
  score?: number;
  position?: number;
};

export type WebSearchResponse = {
  ok: true;
  query: string;
  results: WebSearchResultItem[];
  totalResults?: number;
  cached: boolean;
  provider: string;
};

export type WebSearchError = {
  ok: false;
  error: string;
};

export type WebEngineResult = WebSearchResponse | WebSearchError;

export type ExtractedContent = {
  url: string;
  title: string;
  content: string;
  textContent: string;
  excerpt: string;
  byline?: string;
  siteName?: string;
  length: number;
  retrievedAt: number;
  cached: boolean;
};

export type RankedSource = {
  source: WebSearchResultItem;
  content?: ExtractedContent;
  relevanceScore: number;
  qualityScore: number;
  freshnessScore: number;
  authorityScore: number;
  totalScore: number;
};

export type BuiltContext = {
  content: string;
  sources: RankedSource[];
  citations: CitationEntry[];
  query: string;
};

export type CitationEntry = {
  id: number;
  title: string;
  url: string;
  domain: string;
  retrievedAt: number;
};

export type SearchSessionState = {
  id: string;
  queries: string[];
  results: WebSearchResultItem[];
  citations: CitationEntry[];
  pages: Map<string, ExtractedContent>;
  createdAt: number;
  lastAccessedAt: number;
};

export type SearchProviderType = "duckduckgo" | "brave";

export type WebEngineConfig = {
  searchEnabled: boolean;
  searchProvider: SearchProviderType;
  braveApiKey: string;
  maxResults: number;
  maxPagesToFetch: number;
  pageTimeoutMs: number;
  maxConcurrentFetches: number;
  cacheSearchTtlMs: number;
  cachePageTtlMs: number;
};
