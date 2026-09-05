import type { TimelineStatus } from "../services/aether-backend/types";

export const TIMELINE_TITLES: Record<string, { present: string; past: string; badge: string }> = {
  "tool:web_search":        { present: "Searching the web",       past: "Searched the web",       badge: "search" },
  "tool:read_url":          { present: "Reading webpage",        past: "Read webpage",           badge: "search" },
  "tool:analyze_image":     { present: "Analyzing Image",        past: "Analyzed Image",         badge: "eye" },
  "tool:analyze_file":      { present: "Analyzing File",         past: "Analyzed File",          badge: "doc" },
  "tool:generate_diagram":  { present: "Creating Diagram",       past: "Created Diagram",        badge: "diagram" },
  "tool:current_datetime":  { present: "Checking date",          past: "Checked date",           badge: "tool" },
  "tool:bash":              { present: "Running command",         past: "Ran command",            badge: "tool" },
  "tool:write_file":        { present: "Writing file",           past: "Wrote file",             badge: "doc" },
  "tool:file_edit":         { present: "Editing file",           past: "Edited file",            badge: "doc" },
  "vision":                 { present: "Analyzing Image",        past: "Analyzed Image",         badge: "eye" },
  "search":                 { present: "Searching the web",      past: "Searched the web",       badge: "search" },
  "research":               { present: "Researching",            past: "Research Completed",     badge: "research" },
  "memory":                 { present: "Searching memory",       past: "Searched memory",        badge: "memory" },
  "diagram":                { present: "Creating Diagram",       past: "Created Diagram",        badge: "diagram" },
  "image":                  { present: "Generating Image",       past: "Generated Image",        badge: "image" },
  "pdf":                    { present: "Generating PDF",         past: "Generated PDF",          badge: "pdf" },
  "pptx":                   { present: "Generating Presentation", past: "Generated Presentation", badge: "pptx" },
  "xlsx":                   { present: "Generating Spreadsheet", past: "Generated Spreadsheet",  badge: "excel" },
  "docx":                   { present: "Generating Document",    past: "Generated Document",     badge: "doc" },
  "code":                   { present: "Writing Code",           past: "Generated Code",         badge: "code" },
  "plan":                   { present: "Planning",               past: "Completed Planning",     badge: "plan" },
  "think":                  { present: "Thinking",               past: "Thought for",            badge: "think" },
};

export function getTimelineTitle(type: string, status: TimelineStatus): string {
  const entry = TIMELINE_TITLES[type];
  if (!entry) return status === "completed" || status === "failed" ? "Completed" : "Working...";
  return status === "completed" || status === "failed" ? entry.past : entry.present;
}

export function getTimelineBadge(type: string): string {
  return TIMELINE_TITLES[type]?.badge ?? "tool";
}
