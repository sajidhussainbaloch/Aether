const GREETINGS = /\b(hi|hello|hey|thanks|thank you|ok|okay|bye|goodbye|sup|howdy)\b/i;

const SEARCH_WORDS = /\b(search|google|bing|lookup|look\s+up)\s*/i;

const SEARCH_MISSPELLINGS = /\b(serch|searh|serach|seach|sesrch|serhc)\s*/i;

const EXPLICIT_SEARCH_PATTERNS = [
  /^(search|google|look\s+up|find|bing)\s+/i,
  /^(what|who|where|when|why|how)\s+(is|are|was|were|does|do|did|can|could|will|would)\s+/i,
  /^(tell\s+me\s+about|show\s+me|find\s+me|get\s+me)\s+/i,
  /^can\s+(you\s+)?(search|find|look\s+up|google|check)\s+/i,
  /^(i\s+)?(want|need)\s+(you\s+to\s+)?(search|find|look\s+up)\s+/i,
  /^((please|try)\s+)?(search|find|look\s+up)\s+/i,
  /^(go\s+search|go\s+look\s+up)\s+/i,
  /^did\s+(you\s+)?(search|find|check|look\s+up)\s+/i,
];

const EXPLICIT_COMMAND_PATTERNS = [
  /^(search|google|look\s+up|find|bing)\s+/i,
  /^can\s+(you\s+)?(search|find|look\s+up|google|check)\s+/i,
  /^(i\s+)?(want|need)\s+(you\s+to\s+)?(search|find|look\s+up)\s+/i,
  /^((please|try)\s+)?(search|find|look\s+up)\s+/i,
  /^(go\s+search|go\s+look\s+up)\s+/i,
  /^did\s+(you\s+)?(search|find|check|look\s+up)\s+/i,
];

const TIME_SENSITIVE_TERMS = [
  "latest", "current", "today", "yesterday", "this week", "this month",
  "recent", "breaking", "news", "update", "forecast", "price",
  "stock", "weather", "score", "results", "election", "poll",
  "covid", "pandemic", "outbreak",
];

const STANDALONE_URL = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const EMBEDDED_URL = /https?:\/\/[^\s/$.?#.][^\s]*/i;

const DOMAIN_PATTERN = /\b[a-zA-Z0-9]([-a-zA-Z0-9]*[a-zA-Z0-9])?\.[a-zA-Z]{2,}(\/[^\s]*)?\b/i;

export function detectSearchIntent(input: string): "search" | "url" | false {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.length < 5) return false;
  if (GREETINGS.test(trimmed)) return false;

  if (STANDALONE_URL.test(trimmed)) return "url";

  if (EMBEDDED_URL.test(trimmed)) return "url";

  if (DOMAIN_PATTERN.test(trimmed)) return "url";

  if (SEARCH_WORDS.test(trimmed)) return "search";

  if (SEARCH_MISSPELLINGS.test(trimmed)) return "search";

  for (const pattern of EXPLICIT_SEARCH_PATTERNS) {
    if (pattern.test(trimmed)) return "search";
  }

  for (const term of TIME_SENSITIVE_TERMS) {
    if (lower.includes(term)) return "search";
  }

  return false;
}

export function detectExplicitSearchIntent(input: string): "search" | "url" | false {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.length < 5) return false;
  if (GREETINGS.test(trimmed)) return false;

  if (STANDALONE_URL.test(trimmed)) return "url";
  if (EMBEDDED_URL.test(trimmed)) return "url";
  if (DOMAIN_PATTERN.test(trimmed)) return "url";

  if (SEARCH_WORDS.test(trimmed)) return "search";
  if (SEARCH_MISSPELLINGS.test(trimmed)) return "search";

  for (const pattern of EXPLICIT_COMMAND_PATTERNS) {
    if (pattern.test(trimmed)) return "search";
  }

  return false;
}

export function extractUrl(input: string): string | null {
  const trimmed = input.trim();
  const httpsMatch = trimmed.match(EMBEDDED_URL);
  if (httpsMatch) return httpsMatch[0];
  const domainMatch = trimmed.match(DOMAIN_PATTERN);
  return domainMatch ? domainMatch[0] : null;
}

type SearchResult = {
  content: string;
  citations: Array<{ title: string; url: string }>;
  sources?: Array<{ title: string; url: string; snippet?: string }>;
};

export async function sendSearchRoutedMessage(
  text: string,
  opts?: {
    onProgress?: (phase: string, message: string) => void;
    signal?: AbortSignal;
    braveApiKey?: string;
    intent?: "search" | "url";
  },
): Promise<SearchResult | null> {
  if (!opts?.intent) {
    const detected = detectSearchIntent(text);
    if (!detected) return null;
  }

  opts?.onProgress?.("searching", "Searching web...");

  if (typeof (window as any).aether?.webSearch !== "function") {
    opts?.onProgress?.("error", "Web search is only available in the Aether Desktop app, not in a browser.");
    return null;
  }

  try {
    const result = await (window as any).aether.webSearch(
      {
        query: text,
        numResults: 5,
        braveApiKey: opts?.braveApiKey ?? "",
      },
      (progress: any) => {
        if (progress.phase === "searching") opts?.onProgress?.("searching", "Searching web...");
        else if (progress.phase === "reading") opts?.onProgress?.("reading", "Reading sources...");
        else if (progress.phase === "extracting") opts?.onProgress?.("extracting", "Analyzing content...");
      },
    );

    if (!result.ok) {
      opts?.onProgress?.("error", `Search failed: ${result.error}`);
      return null;
    }

    const contextContent = result.context?.content;
    const citations: Array<{ title: string; url: string }> =
      result.context?.citations?.map((c: any) => ({ title: c.title, url: c.url })) ?? [];

    if (contextContent && contextContent.length < 8000) {
      return { content: contextContent, citations, sources: citations.map((c) => ({ title: c.title, url: c.url })) };
    }

    if (result.results?.length > 0) {
      const truncatedResults = result.results.slice(0, 5);
      const lines = truncatedResults.map(
        (r: any, i: number) => `${i + 1}. ${r.title}\n   URL: ${r.url}\n   ${(r.snippet || "").slice(0, 300)}`,
      );
      let content = `Web search results for "${text}":\n\n${lines.join("\n\n")}`;
      if (content.length > 6000) content = content.slice(0, 6000);
      const sources = truncatedResults.map((r: any) => ({ title: r.title, url: r.url, snippet: (r.snippet || "").slice(0, 300) }));
      return {
        content,
        citations: truncatedResults.map((r: any) => ({ title: r.title, url: r.url })),
        sources,
      };
    }

    return null;
  } catch (err) {
    opts?.onProgress?.("error", `Search error: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}
