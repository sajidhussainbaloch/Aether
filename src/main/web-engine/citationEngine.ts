import type { CitationEntry, RankedSource } from "./types";

let nextId = 1;

export function buildCitations(sources: RankedSource[]): CitationEntry[] {
  const seen = new Set<string>();
  const entries: CitationEntry[] = [];

  for (const src of sources) {
    const url = src.source.url;
    if (seen.has(url)) continue;
    seen.add(url);

    try {
      const domain = new URL(url).hostname.replace(/^www\./, "");
      entries.push({
        id: nextId++,
        title: src.source.title || src.content?.title || url,
        url,
        domain,
        retrievedAt: Date.now(),
      });
    } catch {
      entries.push({
        id: nextId++,
        title: src.source.title || url,
        url,
        domain: url,
        retrievedAt: Date.now(),
      });
    }
  }

  return entries;
}

export function resetCitationIds(): void {
  nextId = 1;
}

export function formatCitationsAsText(citations: CitationEntry[]): string {
  if (citations.length === 0) return "";
  return (
    "\n\n**Sources:**\n" +
    citations.map((c) => `[${c.id}] ${c.title} — ${c.url}`).join("\n")
  );
}
