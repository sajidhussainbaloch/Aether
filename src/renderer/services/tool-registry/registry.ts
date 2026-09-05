import type { ToolDefinition, ToolCall } from "./types";

class ToolRegistry {
  private tools = new Map<string, ToolDefinition>();

  register(def: ToolDefinition): void {
    if (this.tools.has(def.name)) {
      console.warn(`[ToolRegistry] Overwriting existing tool: ${def.name}`);
    }
    this.tools.set(def.name, def);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  async execute(call: ToolCall): Promise<string> {
    const tool = this.tools.get(call.name);
    if (!tool) return `Error: Unknown tool "${call.name}"`;
    try {
      return await tool.handler(call.arguments);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return `Error executing "${call.name}": ${msg}`;
    }
  }

  toApiTools(): Array<{
    type: "function";
    function: {
      name: string;
      description: string;
      parameters: ToolDefinition["schema"];
    };
  }> {
    return this.list().map((t) => ({
      type: "function" as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.schema,
      },
    }));
  }
}

export const toolRegistry = new ToolRegistry();
