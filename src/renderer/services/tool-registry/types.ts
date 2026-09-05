export type ToolParameterSchema = {
  type: "string" | "number" | "boolean" | "array" | "object";
  description?: string;
  enum?: string[];
  properties?: Record<string, ToolParameterSchema>;
  items?: ToolParameterSchema;
};

export type ToolSchema = {
  type: "object";
  properties: Record<string, ToolParameterSchema>;
  required?: string[];
};

export type ToolDefinition = {
  id: string;
  name: string;
  description: string;
  schema: ToolSchema;
  handler: (params: Record<string, unknown>) => Promise<string>;
};

export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
};

export type ToolCallDelta = {
  index: number;
  id?: string;
  name?: string;
  arguments?: string;
};
