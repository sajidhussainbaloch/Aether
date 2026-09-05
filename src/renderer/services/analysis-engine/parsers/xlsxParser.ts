import type { ParsedDocument, ParsedTable } from "../types";

export function parseXlsx(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");
  const tables: ParsedTable[] = [];

  // XLSX text is tab-separated rows, blank lines separate sheets
  const sheetBlocks = content.split(/\n\n+/).filter((b) => b.trim());

  for (const block of sheetBlocks) {
    const rows = block.split("\n").filter((r) => r.trim());
    if (rows.length < 2) continue;
    const headers = rows[0].split("\t");
    const dataRows = rows.slice(1).map((r) => r.split("\t"));
    tables.push({ headers, rows: dataRows });
  }

  return {
    text: content,
    metadata: { format: "xlsx", sheets: String(tables.length) },
    sections: [],
    headings: [],
    tables,
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
