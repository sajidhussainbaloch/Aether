import type { ParsedDocument } from "../types";

export function parseXml(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");

  const text = content
    .replace(/<\?xml[^>]*\?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    text,
    metadata: { format: "xml", rootTag: extractRootTag(content) },
    sections: [],
    headings: [],
    tables: [],
    codeBlocks: [{ language: "xml", code: content }],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}

function extractRootTag(content: string): string {
  const match = content.match(/<(\w+)[\s>]/);
  return match?.[1] || "unknown";
}
