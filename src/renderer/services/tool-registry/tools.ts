import { toolRegistry } from "./registry";
import "../analysis-engine/parsers"; // registers all parsers
import { parseFile } from "../analysis-engine/parserRegistry";
import { getSupportedExtensions } from "../analysis-engine/parserRegistry";

let registered = false;

export function registerDefaultTools(): void {
  if (registered) return;
  registered = true;
  toolRegistry.register({
    id: "current_datetime",
    name: "current_datetime",
    description: "Get the current date and time in the user's local timezone.",
    schema: {
      type: "object",
      properties: {},
      required: [],
    },
    handler: async () => {
      return new Date().toLocaleString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      });
    },
  });

  toolRegistry.register({
    id: "generate_diagram",
    name: "generate_diagram",
    description: "Generate a diagram specification. Returns a JSON spec that will be rendered client-side.",
    schema: {
      type: "object",
      properties: {
        diagramType: {
          type: "string",
          description: "The type of diagram (flowchart, sequence, mindmap, timeline, gantt, class, erd, pie)",
          enum: ["flowchart", "sequence", "mindmap", "timeline", "gantt", "class", "erd", "pie"],
        },
        title: {
          type: "string",
          description: "A descriptive title for the diagram",
        },
        mermaidCode: {
          type: "string",
          description: "The Mermaid.js code for the diagram",
        },
      },
      required: ["diagramType", "title", "mermaidCode"],
    },
    handler: async (params) => {
      const { diagramType, title, mermaidCode } = params as {
        diagramType: string;
        title: string;
        mermaidCode: string;
      };
      return JSON.stringify({ diagramType, title, mermaidCode });
    },
  });

  toolRegistry.register({
    id: "analyze_image",
    name: "analyze_image",
    description: "Analyze an image using the configured Vision Provider and Vision Model. Returns structured data including a summary, detailed description, extracted text, detected objects, tables, and diagrams. Supports multiple images and comparison queries. Never sends raw image data to the chat model.",
    schema: {
      type: "object",
      properties: {
        images: {
          type: "array",
          items: { type: "string" },
          description: "Array of file path(s) to image(s) to analyze. Pass a single path or multiple paths.",
        },
        prompt: {
          type: "string",
          description: "Optional specific question or instruction about the image(s)",
        },
      },
      required: ["images"],
    },
    handler: async (params) => {
      const { images, prompt } = params as { images: string | string[]; prompt?: string };
      try {
        const result = await (window as any).aether.visionAnalyze({
          images: typeof images === "string" ? [{ filePath: images }] : (images as string[]).map((fp: string) => ({ filePath: fp })),
          prompt: prompt || "Describe this image in detail. Extract any visible text, identify objects, and describe the scene.",
          options: { useCache: true },
        });
        if (!result.ok) return `Vision analysis failed: ${result.error}`;
        const parts: string[] = [];
        if (result.summary) parts.push(`Summary: ${result.summary}`);
        if (result.description) parts.push(`Description: ${result.description}`);
        if (result.ocrText) parts.push(`Extracted Text: ${result.ocrText}`);
        if (result.tables?.length) parts.push(`Tables:\n${result.tables.join("\n")}`);
        if (result.detectedObjects?.length) parts.push(`Detected Objects: ${result.detectedObjects.join(", ")}`);
        if (result.diagrams?.length) parts.push(`Diagrams:\n${result.diagrams.join("\n")}`);
        return parts.join("\n\n");
      } catch (err) {
        return `Vision analysis error: ${err instanceof Error ? err.message : String(err)}`;
      }
    },
  });

  toolRegistry.register({
    id: "web_search",
    name: "web_search",
    description: "Search the web for current or recent information. Use when you need up-to-date data, news, or information that may have changed since your training data. Returns structured search results with citations.",
    schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The search query. Be specific and concise.",
        },
        numResults: {
          type: "number",
          description: "Number of search results to return (default 5, max 10).",
        },
      },
      required: ["query"],
    },
    handler: async (params) => {
      const { query, numResults } = params as { query: string; numResults?: number };
      if (!query || typeof query !== "string") {
        return "Error: query must be a non-empty string.";
      }
      try {
        const result = await (window as any).aether.webSearch(
          { query, numResults: numResults ?? 5 },
          (progress: any) => {
            if (progress.phase === "searching") {
              console.log("[web] Searching...");
            }
          },
        );
        if (!result.ok) return `Search failed: ${result.error}`;
        if (result.context?.content) return result.context.content;
        if (result.results?.length > 0) {
          const lines = result.results.map(
            (r: any, i: number) => `${i + 1}. ${r.title}\n   URL: ${r.url}\n   ${r.snippet || ""}`,
          );
          return `Web search results for "${query}":\n\n${lines.join("\n\n")}`;
        }
        return `No results found for "${query}".`;
      } catch (err) {
        return `Web search error: ${err instanceof Error ? err.message : String(err)}`;
      }
    },
  });

  toolRegistry.register({
    id: "read_url",
    name: "read_url",
    description: "Fetch and extract the main content from a URL. Use when the user provides a direct link or asks you to read a specific webpage. Returns the page title, excerpt, and full text content.",
    schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The full URL to read (must start with http:// or https://).",
        },
      },
      required: ["url"],
    },
    handler: async (params) => {
      const { url } = params as { url: string };
      if (!url || typeof url !== "string") {
        return "Error: url must be a non-empty string.";
      }
      if (!url.startsWith("http://") && !url.startsWith("https://")) {
        return "Error: url must start with http:// or https://.";
      }
      try {
        const result = await (window as any).aether.webReadUrl({ url });
        if (!result.ok) return `Failed to read URL: ${result.error}`;
        const lines: string[] = [];
        if (result.title) lines.push(`# ${result.title}`);
        if (result.content?.textContent) {
          lines.push("");
          lines.push(result.content.textContent.slice(0, 8000));
          if (result.content.textContent.length > 8000) {
            lines.push("\n... [content truncated]");
          }
        } else if (result.results?.[0]?.snippet) {
          lines.push(result.results[0].snippet);
        }
        lines.push("");
        lines.push(`---`);
        lines.push(`Source: ${url}`);
        return lines.join("\n");
      } catch (err) {
        return `Error reading URL: ${err instanceof Error ? err.message : String(err)}`;
      }
    },
  });

  toolRegistry.register({
    id: "analyze_file",
    name: "analyze_file",
    description: `Read and analyze a file from the local filesystem. Returns structured information: file metadata, structure (headings/definitions), key content, and detected patterns. Supports: ${getSupportedExtensions().join(", ")}.`,
    schema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "Absolute path to the file to analyze",
        },
      },
      required: ["file_path"],
    },
    handler: async (params) => {
      const { file_path } = params as { file_path: string };
      if (!file_path || typeof file_path !== "string") {
        return "Error: file_path must be a non-empty string.";
      }

      const result = await (window as any).aether.readTextFile(file_path);
      if (!result.ok) {
        return `Error reading file "${file_path}": ${result.error || "Unknown error"}`;
      }

      const content = result.content;
      const fileName = file_path.split(/[/\\]/).pop() || "unknown";
      const sizeKB = (content.length / 1024).toFixed(1);

      const doc = parseFile(content, fileName);

      const lines = [];
      lines.push(`# Analysis: ${fileName}`);
      lines.push(`- **${doc.lineCount}** lines | **${doc.charCount}** characters (${sizeKB} KB)`);
      if (doc.metadata.language) lines.push(`- Language: ${doc.metadata.language}`);
      if (doc.metadata.format) lines.push(`- Format: ${doc.metadata.format}`);
      if (doc.metadata.imports) lines.push(`- Imports: ${doc.metadata.imports}`);
      if (doc.metadata.definitions) lines.push(`- Definitions: ${doc.metadata.definitions}`);
      if (doc.metadata.todos) lines.push(`- TODOs/FIXMEs: ${doc.metadata.todos}`);

      if (doc.headings.length > 0) {
        lines.push("");
        lines.push("## Structure");
        for (const h of doc.headings.slice(0, 25)) {
          lines.push(`- ${h}`);
        }
        if (doc.headings.length > 25) lines.push(`- ... ${doc.headings.length - 25} more`);
      }

      if (doc.tables.length > 0) {
        lines.push("");
        lines.push(`## Tables (${doc.tables.length})`);
        for (const t of doc.tables.slice(0, 3)) {
          lines.push(`  ${t.headers.join(" | ")}`);
          for (const row of t.rows.slice(0, 8)) {
            lines.push(`  ${row.join(" | ")}`);
          }
          if (t.rows.length > 8) lines.push(`  ... ${t.rows.length - 8} more rows`);
        }
      }

      if (doc.codeBlocks.length > 0) {
        lines.push("");
        lines.push(`## Code Blocks (${doc.codeBlocks.length})`);
        for (const b of doc.codeBlocks.slice(0, 5)) {
          const len = b.code.split("\n").length;
          lines.push(`- ${b.language || "text"} (${len} lines)`);
        }
        if (doc.codeBlocks.length > 5) {
          lines.push(`- ... ${doc.codeBlocks.length - 5} more blocks`);
        }
      }

      if (doc.sections.length > 0 && !doc.headings.length) {
        lines.push("");
        lines.push(`## Key Definitions (${doc.sections.length})`);
        for (const s of doc.sections.slice(0, 40)) {
          lines.push(`- ${s.heading || s.text.slice(0, 80)}`);
        }
      }

      lines.push("");
      lines.push("---");
      lines.push("**Tip:** To ask a specific question about this file, include the answer in your next message.");

      return lines.join("\n");
    },
  });
}

registerDefaultTools();
