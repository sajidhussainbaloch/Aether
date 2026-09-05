import type { ParsedDocument } from "../types";

export function parseDocx(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");
  const sections: { heading?: string; level?: number; text: string }[] = [];
  const headings: string[] = [];
  let currentSection: { heading?: string; level?: number; text: string } = { text: "" };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      currentSection.text += "\n";
      continue;
    }

    const isHeading =
      trimmed.length < 120 &&
      (trimmed === trimmed.toUpperCase() ||
        /^[A-Z][A-Za-z\s]{2,60}$/.test(trimmed) ||
        /^\d+[\.\)]\s+[A-Z]/.test(trimmed) ||
        /^(Chapter|Section|Part|Abstract|Introduction|Conclusion|References)\b/i.test(trimmed));

    if (isHeading && currentSection.text.trim().length > 0) {
      sections.push(currentSection);
      currentSection = { heading: trimmed, text: line };
      sections.push(currentSection);
      headings.push(trimmed);
      currentSection = { text: "" };
    } else {
      currentSection.text += line + "\n";
    }
  }

  if (currentSection.text.trim()) sections.push(currentSection);

  return {
    text: content,
    metadata: { format: "docx" },
    sections,
    headings,
    tables: [],
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
