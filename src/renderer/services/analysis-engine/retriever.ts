import type { Chunk } from "./types";

/**
 * BM25-like scoring for keyword retrieval.
 * Scores each chunk by term frequency in query vs chunk text.
 */
export function retrieveRelevant(
  query: string,
  chunks: Chunk[],
  topK: number = 5,
): { chunk: Chunk; score: number }[] {
  if (!query.trim() || chunks.length === 0) return [];

  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) return [];

  const scored: { chunk: Chunk; score: number }[] = [];

  const avgDocLen =
    chunks.reduce((sum, c) => sum + tokenize(c.text).length, 0) / chunks.length;

  const N = chunks.length;
  const k1 = 1.5;
  const b = 0.75;

  // Pre-compute IDF per term
  const idfCache = new Map<string, number>();
  for (const term of queryTerms) {
    if (idfCache.has(term)) continue;
    const df = chunks.filter((c) => tokenize(c.text).includes(term)).length;
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    idfCache.set(term, idf);
  }

  for (const chunk of chunks) {
    const docTerms = tokenize(chunk.text);
    const docLen = docTerms.length;
    let score = 0;

    for (const term of queryTerms) {
      const tf = docTerms.filter((t) => t === term).length;
      const idf = idfCache.get(term) || 0;
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLen / avgDocLen))));
    }

    scored.push({ chunk, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).filter((s) => s.score > 0);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_$#@]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
  "of", "with", "by", "from", "as", "is", "was", "are", "were", "be",
  "been", "being", "have", "has", "had", "do", "does", "did", "will",
  "would", "could", "should", "may", "might", "shall", "can", "need",
  "this", "that", "these", "those", "it", "its", "they", "them", "their",
  "we", "us", "our", "you", "your", "he", "she", "him", "her", "his",
  "not", "no", "nor", "so", "if", "then", "than", "too", "very", "just",
  "about", "above", "after", "again", "all", "also", "any", "because",
  "before", "between", "both", "each", "few", "more", "most", "other",
  "some", "such", "only", "own", "same", "into", "over", "under", "up",
  "out", "off", "down", "here", "there", "when", "where", "why", "how",
  "what", "which", "who", "whom",
]);
