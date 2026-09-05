import type { ParsedDocument } from "../types";

export function parseText(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");
  return {
    text: content,
    metadata: {},
    sections: [],
    headings: [],
    tables: [],
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
