import type { LlmMessage, LlmRichMessage, LlmChatOptions, LlmChatResponse } from "../types";
import type { LlmProvider, ToolCallData } from "../interface";
import type { ProviderConfig } from "../../aether-backend/types";

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function normalizeEndpoint(endpoint: string): string {
  return endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
}

function buildHeaders(provider: ProviderConfig): Record<string, string> {
  const trimmedKey = provider.apiKey.trim();
  const authValue = trimmedKey.startsWith("Bearer ") ? trimmedKey : `Bearer ${trimmedKey}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: authValue,
  };
  if (provider.id === "openrouter") {
    headers["HTTP-Referer"] = "https://aether.local";
    headers["X-Title"] = "Aether Desktop";
  }
  return headers;
}

function parseToolCallsFromMessage(msg: { tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }> }): ToolCallData[] | undefined {
  if (!msg.tool_calls || msg.tool_calls.length === 0) return undefined;
  return msg.tool_calls.map((tc) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: tc.function.arguments,
  }));
}

function mergeToolCallDeltas(
  deltas: Map<number, { id?: string; name?: string; args: string }>
): ToolCallData[] {
  const result: ToolCallData[] = [];
  const sorted = Array.from(deltas.entries()).sort(([a], [b]) => a - b);
  for (const [, delta] of sorted) {
    if (delta.id && delta.name) {
      result.push({ id: delta.id, name: delta.name, arguments: delta.args });
    }
  }
  return result;
}

export class OpenAICompatibleProvider implements LlmProvider {
  readonly id: string;
  readonly label: string;
  private config: ProviderConfig;

  constructor(config: ProviderConfig) {
    this.id = config.id;
    this.label = config.label;
    this.config = config;
  }

  private get url(): string {
    return `${normalizeBaseUrl(this.config.baseUrl)}${normalizeEndpoint(this.config.endpoint)}`;
  }

  private buildBody(
    modelId: string,
    messages: LlmMessage[] | LlmRichMessage[],
    stream: boolean,
    options?: LlmChatOptions
  ): string {
    const extra: Record<string, unknown> = {};
    if (options?.thinking) {
      const thinkingObj: { type: string; effort?: string } = { type: "enabled" };
      if (options.reasoningEffort) thinkingObj.effort = options.reasoningEffort;
      extra.thinking = thinkingObj;
    }

    const serializedMessages = messages.map((m) => {
      const msg: Record<string, unknown> = { role: m.role };
      if (m.role === "tool") {
        msg.content = m.content;
        msg.tool_call_id = m.tool_call_id;
      } else if ((m as Record<string, unknown>).tool_calls) {
        msg.content = null;
        msg.tool_calls = (m as Record<string, unknown>).tool_calls;
      } else {
        msg.content = m.content;
      }
      return msg;
    });

    const body: Record<string, unknown> = {
      model: modelId,
      messages: serializedMessages,
      temperature: options?.temperature ?? 0.35,
      max_tokens: options?.maxTokens ?? 8192,
      ...extra,
    };

    if (stream) {
      body.stream = true;
    }

    if (options?.tools && options.tools.length > 0) {
      body.tools = options.tools;
    }
    if (options?.toolChoice) {
      body.tool_choice = options.toolChoice;
    }

    return JSON.stringify(body);
  }

  async chatComplete(
    modelId: string,
    messages: LlmMessage[],
    options?: LlmChatOptions
  ): Promise<LlmChatResponse> {
    const body = this.buildBody(modelId, messages, false, options);
    const response = await window.aether.httpRequest({
      url: this.url,
      method: "POST",
      headers: buildHeaders(this.config),
      body,
    });

    if (!response.networkError && response.ok) {
      try {
        const data = JSON.parse(response.text) as {
          choices?: Array<{
            message?: {
              content?: string | null;
              tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
            };
          }>;
        };
        const toolCalls = parseToolCallsFromMessage(data.choices?.[0]?.message ?? {});
        if (toolCalls) {
          return { ...response, toolCalls };
        }
      } catch {
        // fall through
      }
    }

    return response;
  }

  chatCompleteStream(
    modelId: string,
    messages: LlmMessage[],
    onChunk: (chunk: string) => void,
    onDone: (fullContent: string, toolCalls?: ToolCallData[]) => void,
    onError: (error: string) => void,
    options?: LlmChatOptions
  ): void {
    const body = this.buildBody(modelId, messages, true, options);
    const streamId = `llm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let resolved = false;
    let fullContent = "";
    const toolCallDeltas = new Map<number, { id?: string; name?: string; args: string }>();

    window.aether.httpRequestStream(
      {
        id: streamId,
        url: this.url,
        method: "POST",
        headers: { ...buildHeaders(this.config), Accept: "text/event-stream" },
        body,
      },
      (chunk) => {
        if (resolved) return;

        if (chunk.error) {
          resolved = true;
          onError(chunk.error);
          return;
        }

        if (chunk.done) {
          resolved = true;
          onDone("");
          return;
        }

        if (chunk.data && chunk.data !== "[DONE]") {
          try {
            const parsed = JSON.parse(chunk.data) as {
              choices?: Array<{
                delta?: {
                  content?: string | null;
                  tool_calls?: Array<{
                    index: number;
                    id?: string;
                    type?: string;
                    function?: { name?: string; arguments?: string };
                  }>;
                };
                finish_reason?: string | null;
              }>;
            };

            const choice = parsed.choices?.[0];
            if (!choice) return;

            const delta = choice.delta;

            if (delta?.content) {
              fullContent += delta.content;
              onChunk(delta.content);
            }

            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                const existing = toolCallDeltas.get(tc.index) || { args: "" };
                if (tc.id) existing.id = tc.id;
                if (tc.function?.name) existing.name = tc.function.name;
                if (tc.function?.arguments) existing.args += tc.function.arguments;
                toolCallDeltas.set(tc.index, existing);
              }
            }

            if (choice.finish_reason === "tool_calls") {
              resolved = true;
              const toolCalls = mergeToolCallDeltas(toolCallDeltas);
              onDone("", toolCalls);
              return;
            }

            if (choice.finish_reason === "stop") {
              resolved = true;
              onDone(fullContent);
              return;
            }
          } catch {
            // skip non-JSON SSE lines
          }
        }
      }
    );
  }

  async chatCompleteRich(
    modelId: string,
    messages: LlmRichMessage[],
    options?: LlmChatOptions
  ): Promise<LlmChatResponse> {
    const extra: Record<string, unknown> = {};
    if (options?.thinking) {
      const thinkingObj: { type: string; effort?: string } = { type: "enabled" };
      if (options.reasoningEffort) thinkingObj.effort = options.reasoningEffort;
      extra.thinking = thinkingObj;
    }

    const serializedMessages = messages.map((m) => {
      const msg: Record<string, unknown> = { role: m.role };
      if (m.role === "tool") {
        msg.content = m.content;
        msg.tool_call_id = m.tool_call_id;
      } else if ((m as Record<string, unknown>).tool_calls) {
        msg.content = null;
        msg.tool_calls = (m as Record<string, unknown>).tool_calls;
      } else {
        msg.content = m.content;
      }
      return msg;
    });

    const body: Record<string, unknown> = {
      model: modelId,
      messages: serializedMessages,
      temperature: options?.temperature ?? 0.35,
      max_tokens: options?.maxTokens ?? 8192,
      ...extra,
    };

    if (options?.tools && options.tools.length > 0) {
      body.tools = options.tools;
    }
    if (options?.toolChoice) {
      body.tool_choice = options.toolChoice;
    }

    const response = await window.aether.httpRequest({
      url: this.url,
      method: "POST",
      headers: buildHeaders(this.config),
      body: JSON.stringify(body),
    });

    if (!response.networkError && response.ok) {
      try {
        const data = JSON.parse(response.text) as {
          choices?: Array<{
            message?: {
              tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
            };
          }>;
        };
        const toolCalls = parseToolCallsFromMessage(data.choices?.[0]?.message ?? {});
        if (toolCalls) {
          return { ...response, toolCalls };
        }
      } catch {
        // fall through
      }
    }

    return response;
  }
}
