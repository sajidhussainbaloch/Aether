import type { ParsedDocument, ParsedSection, ParsedTable, ParsedCodeBlock } from "../types";

export function parseMarkdown(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");
  const sections: ParsedSection[] = [];
  const headings: string[] = [];
  const tables: ParsedTable[] = [];
  const codeBlocks: ParsedCodeBlock[] = [];
  let currentSection: ParsedSection = { text: "" };
  let inCodeBlock = false;
  let codeLang = "";
  let codeAccum: string[] = [];
  let inTable = false;
  let tableHeaders: string[] = [];
  let tableRows: string[][] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("```")) {
      if (inCodeBlock) {
        codeAccum.push(line);
        codeBlocks.push({ language: codeLang || undefined, code: codeAccum.join("\n") });
        codeAccum = [];
        inCodeBlock = false;
        codeLang = "";
      } else {
        if (currentSection.text.trim()) sections.push(currentSection);
        codeLang = line.slice(3).trim();
        codeAccum = [line];
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeAccum.push(line);
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+)/);
    if (headingMatch) {
      if (currentSection.text.trim()) sections.push(currentSection);
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      currentSection = { heading: text, level, text: line };
      sections.push(currentSection);
      headings.push(text);
      currentSection = { text: "" };
      continue;
    }

    if (line.startsWith("|") && line.endsWith("|")) {
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (!inTable) {
        tableHeaders = cells;
        tableRows = [];
        inTable = true;
      } else if (cells.every((c) => /^[-:]+$/.test(c))) {
        // separator row, skip
      } else {
        tableRows.push(cells);
      }
      currentSection.text += line + "\n";
      continue;
    }

    if (inTable && !line.startsWith("|")) {
      tables.push({ headers: tableHeaders, rows: tableRows });
      inTable = false;
    }

    currentSection.text += line + "\n";
  }

  if (currentSection.text.trim()) sections.push(currentSection);
  if (inTable && tableHeaders.length) tables.push({ headers: tableHeaders, rows: tableRows });

  return {
    text: content,
    metadata: { format: "markdown" },
    sections,
    headings,
    tables,
    codeBlocks,
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
