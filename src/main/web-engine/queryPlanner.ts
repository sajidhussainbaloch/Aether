const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export type PlannedQuery = {
  original: string;
  normalized: string;
  isUrl: boolean;
  url?: string;
};

export function planQuery(input: string, _context?: string[]): PlannedQuery {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(URL_REGEX);

  if (urlMatch) {
    return {
      original: trimmed,
      normalized: trimmed,
      isUrl: true,
      url: trimmed,
    };
  }

  let normalized = trimmed
    .replace(/^(search\s+(the\s+)?web\s+(for\s+)?)/i, "")
    .replace(/^(look\s+up\s+)/i, "")
    .replace(/^(google\s+)/i, "")
    .replace(/^(find\s+)/i, "")
    .replace(/^(what\s+is\s+)/i, "")
    .replace(/^(who\s+is\s+)/i, "")
    .replace(/^(where\s+is\s+)/i, "")
    .replace(/^(how\s+(to|do|can)\s+)/i, "")
    .replace(/[?"']+/g, "")
    .trim();

  if (!normalized) normalized = trimmed;

  return {
    original: trimmed,
    normalized,
    isUrl: false,
  };
}
