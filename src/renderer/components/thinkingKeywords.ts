export const THINKING_KEYWORDS = [
  "Musing",
  "Pondering",
  "Sleuthing",
  "Considering",
  "Exploring",
  "Analyzing",
  "Reasoning",
  "Deliberating",
];

export const SEARCH_KEYWORDS = [
  "Searching the web",
  "Looking that up",
  "Researching",
  "Finding sources",
  "Checking the web",
];

export const TOOL_KEYWORDS: Record<string, string> = {
  web_search: "Searching the web",
  read_url: "Reading webpage",
  analyze_file: "Analyzing file",
  analyze_image: "Analyzing image",
  bash: "Running command",
  file_edit: "Editing file",
  write_file: "Writing file",
  diagram: "Creating diagram",
  generate_pptx: "Generating presentation",
  generate_pdf: "Generating PDF",
  generate_xlsx: "Generating spreadsheet",
  generate_docx: "Generating document",
};

export type ThinkingPhase = "thinking" | "searching" | "tool_call" | "done";

let keywordIndex = 0;
let lastKeywordTime = 0;

export function getRotatingKeyword(): string {
  const now = Date.now();
  if (now - lastKeywordTime > 2500) {
    keywordIndex = (keywordIndex + 1) % THINKING_KEYWORDS.length;
    lastKeywordTime = now;
  }
  return THINKING_KEYWORDS[keywordIndex % THINKING_KEYWORDS.length];
}

export function resetKeywordRotation(): void {
  keywordIndex = 0;
  lastKeywordTime = 0;
}

export function getSearchKeyword(): string {
  return SEARCH_KEYWORDS[Math.floor(Math.random() * SEARCH_KEYWORDS.length)];
}

export function getToolKeyword(toolName: string): string {
  return TOOL_KEYWORDS[toolName] ?? "Working";
}

export function formatThinkingDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
