import type { ParsedDocument } from "../types";

export function parseHtml(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");

  const titleMatch = content.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = titleMatch?.[1]?.trim() || "";

  const bodyMatch = content.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  const bodyContent = bodyMatch?.[1] || content;

  const text = bodyContent
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();

  return {
    text,
    metadata: { title, format: "html" },
    sections: [],
    headings: [],
    tables: [],
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: text.length,
  };
}
