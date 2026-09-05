import type { ParsedDocument } from "../types";

export function parsePdf(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");
  const sections: { heading?: string; text: string }[] = [];
  const headings: string[] = [];
  let currentSection: { heading?: string; text: string } = { text: "" };

  for (const line of lines) {
    // Detect potential headings: short lines that are all caps, end with colon, or are numbered
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentSection.text.trim()) {
        currentSection.text += "\n";
      }
      continue;
    }

    // Check if this looks like a heading
    const isHeading =
      (trimmed.length < 100 && /^[A-Z][A-Z\s\d.-]+$/.test(trimmed)) ||
      /^[A-Z][A-Za-z\s]+:$/.test(trimmed) ||
      /^\d+[\.\)]\s+[A-Z]/.test(trimmed) ||
      /^(Chapter|Section|Part|Appendix|Table of Contents|Abstract|Introduction|Conclusion|References|Index)\b/i.test(trimmed);

    if (isHeading && currentSection.text.trim()) {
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
    metadata: { format: "pdf", source: "extracted" },
    sections,
    headings,
    tables: [],
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
