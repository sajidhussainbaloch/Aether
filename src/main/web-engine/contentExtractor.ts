import { parseReadability } from "./readabilityParser";
import type { ExtractedContent } from "./types";

export function extractContent(
  html: string,
  sourceUrl: string,
): ExtractedContent {
  const parsed = parseReadability(html, sourceUrl);

  return {
    url: sourceUrl,
    title: parsed.title,
    content: parsed.content,
    textContent: parsed.textContent,
    excerpt: parsed.excerpt,
    byline: parsed.byline,
    siteName: parsed.siteName,
    length: parsed.textContent.length,
    retrievedAt: Date.now(),
    cached: false,
  };
}
