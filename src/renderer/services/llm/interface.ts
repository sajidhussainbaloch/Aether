import type { LlmMessage, LlmRichMessage, LlmChatOptions, LlmChatResponse } from "./types";

export type ToolCallData = {
  id: string;
  name: string;
  arguments: string;
};

export interface LlmProvider {
  readonly id: string;
  readonly label: string;

  chatComplete(
    modelId: string,
    messages: LlmMessage[] | LlmRichMessage[],
    options?: LlmChatOptions
  ): Promise<LlmChatResponse>;

  chatCompleteStream(
    modelId: string,
    messages: LlmMessage[] | LlmRichMessage[],
    onChunk: (chunk: string) => void,
    onDone: (fullContent: string, toolCalls?: ToolCallData[]) => void,
    onError: (error: string) => void,
    options?: LlmChatOptions
  ): void;

  chatCompleteRich(
    modelId: string,
    messages: LlmRichMessage[],
    options?: LlmChatOptions
  ): Promise<LlmChatResponse>;
}

export type { ToolCallData as ToolCallInfo };
