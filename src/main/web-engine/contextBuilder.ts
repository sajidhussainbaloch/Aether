import type { RankedSource, BuiltContext, CitationEntry } from "./types";
import { buildCitations, formatCitationsAsText } from "./citationEngine";
import { rankSources } from "./sourceRanker";
import type { WebSearchResultItem, ExtractedContent } from "./types";

export function buildContext(
  query: string,
  results: WebSearchResultItem[],
  contentMap: Map<string, ExtractedContent>,
  opts?: { maxSources?: number },
): BuiltContext {
  const maxSources = opts?.maxSources ?? 5;

  const ranked = rankSources(results, contentMap);
  const topSources = ranked.slice(0, maxSources);
  const citations = buildCitations(topSources);

  const content = formatSearchContext(query, topSources, citations);

  return { content, sources: topSources, citations, query };
}

function formatSearchContext(
  query: string,
  sources: RankedSource[],
  citations: CitationEntry[],
): string {
  const parts: string[] = [];

  parts.push(`Web search results for "${query}":`);
  parts.push("");

  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    const citation = citations[i];
    const id = citation?.id ?? i + 1;

    parts.push(`Source [${id}]: ${src.source.title}`);
    parts.push(`URL: ${src.source.url}`);

    if (src.source.snippet) {
      parts.push(`Summary: ${src.source.snippet}`);
    }

    if (src.content?.textContent) {
      const excerpt = src.content.textContent.slice(0, 2000);
      parts.push(`Content: ${excerpt}`);
    }

    parts.push("");
  }

  if (citations.length > 0) {
    parts.push("---");
    parts.push("References:");
    for (const c of citations) {
      parts.push(`[${c.id}] ${c.title} — ${c.url}`);
    }
  }

  return parts.join("\n");
}
