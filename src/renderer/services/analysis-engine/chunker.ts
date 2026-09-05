import type { ParsedDocument, Chunk } from "./types";

export type ChunkOptions = {
  maxTokens?: number;
  overlapTokens?: number;
  /**
   * Token-estimate multiplier (chars per token).
   * ~4 is a good default for English/prose; ~2 for code/dense text.
   */
  charsPerToken?: number;
};

const DEFAULT_OPTIONS: Required<ChunkOptions> = {
  maxTokens: 800,
  overlapTokens: 100,
  charsPerToken: 4,
};

function estimateTokens(text: string, charsPerToken: number): number {
  return Math.ceil(text.length / charsPerToken);
}

/**
 * Intelligently split a ParsedDocument into overlapping chunks.
 * - Preserves section boundaries (headings).
 * - Splits large sections into paragraph-sized pieces.
 * - Each chunk includes the nearest ancestor heading as metadata.
 */
export function chunkDocument(
  doc: ParsedDocument,
  options?: ChunkOptions,
): Chunk[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const chunks: Chunk[] = [];

  let currentText = "";
  let currentHeading: string | undefined;
  let currentLineStart = 0;
  let currentLineCount = 0;
  let chunkIndex = 0;

  const lines = doc.text.split("\n");

  function flushChunk() {
    if (!currentText.trim()) return;
    chunks.push({
      id: `chunk-${chunkIndex}`,
      text: currentText.trim(),
      index: chunkIndex,
      metadata: {
        heading: currentHeading,
        lineStart: currentLineStart,
        lineEnd: currentLineStart + currentLineCount - 1,
      },
    });
    chunkIndex++;
  }

  // Process section by section
  const { sections } = doc;

  if (sections.length === 0) {
    // No sections — do paragraph-level chunking
    return chunkLines(lines, opts);
  }

  for (const section of sections) {
    if (section.heading !== undefined) {
      // Heading is its own line
      currentHeading = section.heading;
    }

    const sectionLines = section.text.split("\n");
    const sectionIsLarge = estimateTokens(section.text, opts.charsPerToken) > opts.maxTokens;

    if (sectionIsLarge) {
      // Flush any accumulated text before breaking this section
      flushChunk();
      currentText = "";
      currentLineCount = 0;
      currentLineStart = chunks.reduce((sum, c) => sum, 0); // approximate

      // Sub-chunk the section by paragraphs
      const subChunks = chunkLines(sectionLines, opts, currentHeading);
      for (const sub of subChunks) {
        sub.metadata.heading = currentHeading;
        chunks.push(sub);
      }
      currentLineStart += sectionLines.length;
    } else {
      // Accumulate
      if (currentText) currentText += "\n";
      currentText += section.text;
      currentLineCount += sectionLines.length;

      if (estimateTokens(currentText, opts.charsPerToken) >= opts.maxTokens) {
        flushChunk();
        currentText = "";
        currentLineCount = 0;
        currentLineStart = lines.length; // rough
      }
    }
  }

  flushChunk();

  // Re-number indices and assign IDs
  return chunks.map((c, i) => ({
    ...c,
    id: `chunk-${i}`,
    index: i,
  }));
}

function chunkLines(
  lines: string[],
  opts: Required<ChunkOptions>,
  heading?: string,
): Chunk[] {
  const chunks: Chunk[] = [];
  let buffer: string[] = [];
  let tokenEstimate = 0;

  function flush() {
    if (buffer.length === 0) return;
    const text = buffer.join("\n");
    chunks.push({
      id: "",
      text,
      index: chunks.length,
      metadata: { heading },
    });
  }

  for (const line of lines) {
    const lineTokens = estimateTokens(line, opts.charsPerToken);
    if (tokenEstimate + lineTokens > opts.maxTokens && buffer.length > 0) {
      flush();
      // Overlap: re-add last few lines
      const overlapLines: string[] = [];
      let overlapTokens = 0;
      for (let i = buffer.length - 1; i >= 0; i--) {
        const t = estimateTokens(buffer[i], opts.charsPerToken);
        if (overlapTokens + t > opts.overlapTokens) break;
        overlapLines.unshift(buffer[i]);
        overlapTokens += t;
      }
      buffer = [...overlapLines];
      tokenEstimate = overlapTokens;
    }
    buffer.push(line);
    tokenEstimate += lineTokens;
  }

  flush();

  return chunks.map((c, i) => ({
    ...c,
    id: `subchunk-${i}`,
    index: i,
  }));
}
