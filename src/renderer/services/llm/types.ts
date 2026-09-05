export type LlmMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
};

export type LlmImageContent = {
  type: "image_url";
  image_url: { url: string; detail?: "auto" | "low" | "high" };
};

export type LlmTextContent = {
  type: "text";
  text: string;
};

export type LlmContentPart = LlmTextContent | LlmImageContent;

export type LlmRichMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | LlmContentPart[];
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
};

export type LlmChatOptions = {
  temperature?: number;
  maxTokens?: number;
  thinking?: boolean;
  reasoningEffort?: string;
  tools?: Array<{
    type: "function";
    function: {
      name: string;
      description: string;
      parameters: Record<string, unknown>;
    };
  }>;
  toolChoice?: "auto" | "required" | { type: "function"; function: { name: string } };
};

export type LlmChatResponse = {
  ok: boolean;
  status: number;
  text: string;
  networkError: boolean;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: string;
  }>;
};

export type LlmStreamEvent = {
  type: "chunk" | "done" | "error" | "tool_calls";
  data?: string;
  error?: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: string;
  }>;
};

export type EmbeddingResponse = {
  ok: boolean;
  embeddings: number[][];
  error?: string;
};
