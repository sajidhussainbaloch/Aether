import type { ParserFn, ParsedDocument } from "./types";

const registry = new Map<string, ParserFn>();
const extensionIndex = new Map<string, string>();

export function registerParser(id: string, extensions: string[], parser: ParserFn): void {
  registry.set(id, parser);
  for (const ext of extensions) {
    extensionIndex.set(ext.toLowerCase(), id);
  }
}

export function getParserForFile(fileName: string): ParserFn | undefined {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (!ext) return undefined;
  const parserId = extensionIndex.get(ext);
  if (!parserId) return undefined;
  return registry.get(parserId);
}

export function parseFile(content: string, fileName: string): ParsedDocument {
  const parser = getParserForFile(fileName);

  if (!parser) {
    return {
      text: content,
      metadata: { fileName, parser: "fallback" },
      sections: [],
      headings: [],
      tables: [],
      codeBlocks: [],
      images: [],
      lineCount: content.split("\n").length,
      charCount: content.length,
    };
  }

  try {
    return parser(content, fileName);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      text: content,
      metadata: { fileName, parser: "fallback", error: msg },
      sections: [],
      headings: [],
      tables: [],
      codeBlocks: [],
      images: [],
      lineCount: content.split("\n").length,
      charCount: content.length,
    };
  }
}

export function getSupportedExtensions(): string[] {
  return Array.from(extensionIndex.keys()).sort();
}

export function hasParserFor(fileName: string): boolean {
  return getParserForFile(fileName) !== undefined;
}
