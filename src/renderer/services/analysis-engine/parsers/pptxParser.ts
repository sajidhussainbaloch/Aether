import type { ParsedDocument, ParsedSection } from "../types";

export function parsePptx(content: string, _fileName: string): ParsedDocument {
  const lines = content.split("\n");
  const sections: ParsedSection[] = [];
  const headings: string[] = [];
  let currentSlide = "";

  for (const line of lines) {
    const trimmed = line.trim();
    const slideMatch = trimmed.match(/^--- Slide (\d+) ---$/);
    if (slideMatch) {
      if (currentSlide.trim()) {
        sections.push({ heading: `Slide ${slideMatch[1]}`, level: 2, text: currentSlide.trim() });
      }
      headings.push(`Slide ${slideMatch[1]}`);
      currentSlide = "";
    } else {
      currentSlide += line + "\n";
    }
  }

  if (currentSlide.trim()) {
    sections.push({ heading: `Slide ${sections.length + 1}`, level: 2, text: currentSlide.trim() });
  }

  return {
    text: content,
    metadata: { format: "pptx", slides: String(sections.length) },
    sections,
    headings,
    tables: [],
    codeBlocks: [],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
