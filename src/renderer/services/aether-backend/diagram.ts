/**
 * Diagram service — detects and extracts mermaid code blocks from AI responses.
 * Rendering is handled client-side by the MermaidDiagram component.
 */

export type DiagramInfo = {
  code: string;
  title: string;
  type: string;
};

/**
 * Extracts mermaid diagram blocks from markdown text.
 * Returns all mermaid code blocks found.
 */
export function extractMermaidDiagrams(text: string): DiagramInfo[] {
  const results: DiagramInfo[] = [];
  const regex = /```mermaid\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const code = match[1].trim();
    if (!code) continue;

    // Try to infer a title from a comment or preceding text
    const titleMatch = code.match(/^\s*%%\s*(.+)/m) || code.match(/^\s*---\s*title:\s*(.+)/m);
    const typeMatch = code.match(/^(\w+)/);
    const type = typeMatch?.[1] || "flowchart";
    const typeLabels: Record<string, string> = {
      flowchart: "Flowchart", sequenceDiagram: "Sequence Diagram", classDiagram: "Class Diagram",
      stateDiagram: "State Diagram", erDiagram: "ER Diagram", gantt: "Gantt Chart",
      pie: "Pie Chart", gitgraph: "Git Graph", journey: "User Journey",
      quadrantChart: "Quadrant Chart", requirementDiagram: "Requirements Diagram",
      block: "Block Diagram", mindmap: "Mindmap", timeline: "Timeline",
      zenuml: "ZenUML", sankey: "Sankey Diagram", xyChart: "XY Chart",
    };
    const title = titleMatch?.[1]?.trim() || typeLabels[type] || "Diagram";

    results.push({ code, title, type });
  }

  return results;
}

/**
 * Removes mermaid code blocks from text, replacing them with placeholder markers
 * that the MermaidDiagram component will pick up.
 */
export function removeMermaidBlocks(text: string): string {
  return text.replace(/```mermaid\n[\s\S]*?```/g, "").trim();
}

/**
 * Checks if text contains mermaid diagram blocks.
 */
export function hasMermaidDiagrams(text: string): boolean {
  return /```mermaid\n[\s\S]*?```/.test(text);
}
