import type { ParsedDocument, ParsedTable } from "../types";

export function parseCsv(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n").filter((l) => l.trim());
  if (lines.length === 0) {
    return {
      text: "",
      metadata: {},
      sections: [],
      headings: [],
      tables: [],
      codeBlocks: [],
      images: [],
      lineCount: 0,
      charCount: 0,
    };
  }

  const parseRow = (line: string): string[] => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = parseRow(lines[0]);
  const rows = lines.slice(1).map(parseRow);

  const table: ParsedTable = { headers, rows };

  const textLines = [headers.join(" | ")];
  textLines.push(headers.map(() => "---").join(" | "));
  for (const row of rows) {
    textLines.push(row.join(" | "));
  }

  return {
    text: textLines.join("\n"),
    metadata: { format: "csv", rowCount: String(rows.length) },
    sections: [],
    headings: [],
    tables: [table],
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
