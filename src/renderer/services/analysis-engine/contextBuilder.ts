import type { Chunk, ParsedDocument } from "./types";

export type ContextBuildOptions = {
  maxChars?: number;
  includeMetadata?: boolean;
  format?: "markdown" | "plain";
};

const DEFAULT_OPTS: Required<ContextBuildOptions> = {
  maxChars: 12000,
  includeMetadata: true,
  format: "markdown",
};

/**
 * Build a prompt-ready context string from parsed document + retrieved chunks.
 * Injects document overview, relevant headings, code blocks, and retrieved excerpts.
 */
export function buildAnalysisContext(
  document: ParsedDocument,
  retrievedChunks: { chunk: Chunk; score: number }[],
  options?: ContextBuildOptions,
): string {
  const opts = { ...DEFAULT_OPTS, ...options };
  const parts: string[] = [];

  // Document overview
  parts.push("## Document Overview");
  parts.push(`- Lines: ${document.lineCount}`);
  parts.push(`- Characters: ${document.charCount}`);
  if (document.metadata.language) parts.push(`- Language: ${document.metadata.language}`);
  if (document.metadata.format) parts.push(`- Format: ${document.metadata.format}`);
  if (document.metadata.definitions) parts.push(`- Definitions: ${document.metadata.definitions}`);

  // Headings / structure
  if (document.headings.length > 0) {
    parts.push("");
    parts.push("## Structure");
    for (const h of document.headings.slice(0, 30)) {
      parts.push(`- ${h}`);
    }
    if (document.headings.length > 30) {
      parts.push(`- ... and ${document.headings.length - 30} more`);
    }
  }

  // Tables
  if (document.tables.length > 0) {
    parts.push("");
    parts.push(`## Tables (${document.tables.length})`);
    for (const t of document.tables.slice(0, 3)) {
      parts.push(`  ${t.headers.join(" | ")}`);
      parts.push(`  ${t.headers.map(() => "---").join(" | ")}`);
      for (const row of t.rows.slice(0, 10)) {
        parts.push(`  ${row.join(" | ")}`);
      }
      if (t.rows.length > 10) parts.push(`  ... ${t.rows.length - 10} more rows`);
    }
    if (document.tables.length > 3) {
      parts.push(`  ... and ${document.tables.length - 3} more tables`);
    }
  }

  // Code blocks
  if (document.codeBlocks.length > 0) {
    parts.push("");
    parts.push("## Code");
    for (const b of document.codeBlocks.slice(0, 5)) {
      parts.push(`\`\`\`${b.language || ""}`);
      const lines = b.code.split("\n");
      parts.push(lines.slice(0, 50).join("\n"));
      if (lines.length > 50) parts.push(`... (${lines.length - 50} more lines)`);
      parts.push("```");
    }
    if (document.codeBlocks.length > 5) {
      parts.push(`... and ${document.codeBlocks.length - 5} more code blocks`);
    }
  }

  // Retrieved excerpts
  if (retrievedChunks.length > 0) {
    parts.push("");
    parts.push("## Relevant Excerpts");
    for (const { chunk, score } of retrievedChunks) {
      const label = chunk.metadata.heading
        ? `(from "${chunk.metadata.heading}")`
        : `(relevance: ${(score * 100).toFixed(0)}%)`;
      parts.push(`> ${label}`);
      parts.push(">");
      const excerptLines = chunk.text.split("\n");
      for (const line of excerptLines.slice(0, 20)) {
        parts.push(`> ${line}`);
      }
      if (excerptLines.length > 20) parts.push(`> ... (${excerptLines.length - 20} more lines)`);
      parts.push("");
    }
  }

  let result = parts.join("\n");

  if (opts.maxChars && result.length > opts.maxChars) {
    result = result.slice(0, opts.maxChars) + "\n\n[Context truncated due to length limit]";
  }

  return result;
}
