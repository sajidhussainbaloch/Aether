import type { WebSearchResultItem, ExtractedContent, RankedSource } from "./types";

export function rankSources(
  results: WebSearchResultItem[],
  contentMap: Map<string, ExtractedContent>,
): RankedSource[] {
  const ranked: RankedSource[] = results.map((source) => {
    const content = contentMap.get(source.url);
    const relevanceScore = scoreRelevance(source);
    const qualityScore = scoreQuality(source, content);
    const freshnessScore = scoreFreshness(source);
    const authorityScore = scoreAuthority(source);
    const totalScore =
      relevanceScore * 0.35 +
      qualityScore * 0.30 +
      freshnessScore * 0.15 +
      authorityScore * 0.20;

    return {
      source,
      content,
      relevanceScore,
      qualityScore,
      freshnessScore,
      authorityScore,
      totalScore,
    };
  });

  ranked.sort((a, b) => b.totalScore - a.totalScore);
  return ranked;
}

function scoreRelevance(source: WebSearchResultItem): number {
  let score = 0.5;
  const snippetLen = source.snippet.length;
  if (snippetLen > 100) score += 0.2;
  if (snippetLen > 200) score += 0.1;
  if (source.position && source.position <= 3) score += 0.2;
  return Math.min(score, 1);
}

function scoreQuality(_source: WebSearchResultItem, content?: ExtractedContent): number {
  if (!content) return 0.5;
  let score = 0.5;
  if (content.length > 500) score += 0.15;
  if (content.length > 2000) score += 0.15;
  if (content.byline) score += 0.1;
  if (content.title) score += 0.1;
  return Math.min(score, 1);
}

function scoreFreshness(_source: WebSearchResultItem): number {
  return 0.5;
}

function scoreAuthority(source: WebSearchResultItem): number {
  try {
    const hostname = new URL(source.url).hostname;
    const trusted = [
      "wikipedia.org", "github.com", "stackoverflow.com",
      "developer.mozilla.org", "arxiv.org", "scholar.google.com",
      "reuters.com", "ap.org", "bbc.com", "nature.com",
      "ieee.org", "acm.org", "sciencedirect.com",
    ];
    for (const domain of trusted) {
      if (hostname === domain || hostname.endsWith("." + domain)) {
        return 0.9;
      }
    }
    if (hostname.endsWith(".edu") || hostname.endsWith(".gov")) {
      return 0.85;
    }
  } catch {
    return 0.5;
  }
  return 0.5;
}
