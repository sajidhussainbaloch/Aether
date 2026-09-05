import type { ParsedDocument } from "../types";

export function parseJson(content: string, fileName: string): ParsedDocument {
  const lines = content.split("\n");
  let pretty = content;

  try {
    const parsed = JSON.parse(content);
    pretty = JSON.stringify(parsed, null, 2);
  } catch {
    // use raw
  }

  return {
    text: pretty,
    metadata: { format: "json", fileName },
    sections: [],
    headings: [],
    tables: [],
    codeBlocks: [{ language: "json", code: pretty }],
    images: [],
    lineCount: pretty.split("\n").length,
    charCount: pretty.length,
  };
}
