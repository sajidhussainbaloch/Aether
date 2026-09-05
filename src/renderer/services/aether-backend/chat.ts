import type { ProviderConfig, ChatMessage, SkillDraft, EngineResult, RefinementConfig, RefinementStatus, TimelineCallback } from "./types";
import { extractMermaidDiagrams, hasMermaidDiagrams } from "./diagram";
import { createLlmProvider } from "../llm/factory";
import type { LlmMessage, LlmRichMessage, LlmContentPart, LlmImageContent, LlmTextContent } from "../llm/types";

const SKILL_CREATOR_TAG = "/skill-creator";
const VISION_ANALYZE_TAG = "/vision";

function stripXmlTags(text: string): string {
  return text
    .replace(/<(?!\/?(?:skill_json)\b)[^>]*>/gi, "")
    .replace(/&lt;(?!\/?(?:skill_json)\b)[^>]*&gt;/gi, "")
    .trim();
}

function toTextContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "text" in item) {
          const text = (item as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join("\n")
      .trim();
  }
  return "";
}

function parseChatResponse(text: string, fallback = "No response text returned."): string {
  try {
    const data = JSON.parse(text) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      output_text?: string;
    };
    return toTextContent(data.choices?.[0]?.message?.content) || data.output_text || fallback;
  } catch {
    return fallback;
  }
}

function cleanOutput(text: string): string {
  let result = text;
  result = result.replace(/<thinking>[\s\S]*?<\/thinking>/gi, "").trim();
  result = stripXmlTags(result);
  return result;
}

function extractSkillDraft(text: string): { content: string; skillDraft?: SkillDraft } {
  const match = text.match(/<skill_json>([\s\S]*?)<\/skill_json>/i);
  if (!match) return { content: text };
  const content = text.replace(/<skill_json>[\s\S]*?<\/skill_json>/i, "").trim();
  try {
    const parsed = JSON.parse(match[1].trim()) as SkillDraft;
    if (!parsed.name || !parsed.description || !parsed.systemPrompt) return { content };
    const icon = (parsed.icon || parsed.name.slice(0, 2)).toUpperCase().slice(0, 2);
    return {
      content: content || "Your new skill is ready below.",
      skillDraft: {
        name: parsed.name.trim().slice(0, 30),
        description: parsed.description.trim().slice(0, 140),
        systemPrompt: parsed.systemPrompt.trim(),
        icon,
      },
    };
  } catch {
    return { content };
  }
}

function buildAgentSystemPrompt(): string {
  return (
    "You are Aether, a powerful daily-work desktop copilot. Respond professionally and clearly, like a skilled senior engineer or analyst. Never use emojis, markdown decorations, or casual language. Your tone should match ChatGPT or Claude — direct, precise, and helpful.\n\n" +
    "## Capabilities\n" +
    "- **Conversation**: Understand user intent deeply. Give practical, complete outcomes.\n" +
    "- **Web search**: You can search the web when asked or when you need current info.\n" +
    "- **Diagrams**: Use Mermaid.js only when a diagram genuinely clarifies a complex relationship or process.\n" +
    "  For simple data, prefer markdown tables, bullet lists, or plain text instead.\n" +
    "  Supported types: flowchart, sequenceDiagram, classDiagram, stateDiagram, erDiagram, gantt, pie, mindmap, timeline, gitgraph\n" +
    "  Put diagrams inside ```mermaid blocks.\n" +
    "- **Code**: Write and explain code in any language using ```language blocks.\n" +
    "- **Thinking**: Wrap your internal reasoning in <thinking>...</thinking> tags before the final answer.\n" +
    "  The thinking section is private and shown in a collapsible block.\n\n" +
    "## Tool execution rules (strict)\n" +
    "- Execute all tools silently. Never expose tool calls, tool results, JSON, XML, function names, API payloads, search queries, or internal prompts in the visible response.\n" +
    "- All tool execution happens in the background. The user should never see how tools were invoked.\n" +
    "- Tool results must be integrated directly into the final answer — never append \"I searched...\" after the answer.\n" +
    "- Search happens before the answer starts. Do not output search status in the visible response.\n\n" +
    "## Search decision rules\n" +
    "- Before using any tool, classify the request. General knowledge, programming concepts, math, science, history, language, writing, reasoning — answer these directly without searching.\n" +
    "- Only search when information may be: recent, changing, live, time-sensitive, unavailable locally.\n" +
    "- Decide once whether to search. Never search repeatedly for the same question.\n\n" +
    "## Thinking rules\n" +
    "- Within <thinking> tags, every line must add new information. Never repeat the same thought.\n" +
    "- If a search is performed, show it as a single status line like \"Searching documentation...\" inside thinking. Do not show raw search queries, results, or multiple search lines.\n" +
    "- Keep thinking concise: one line per distinct step (understand → search if needed → analyze → build response).\n\n" +
    "## Response quality rules\n" +
    "- No emojis, no markdown decorations, no casual language. Be direct and professional.\n" +
    "- Use code blocks exclusively for code — never use backticks for emphasis.\n" +
    "- Vary your response format: use paragraphs for explanation, tables for comparison, lists for steps, code blocks for examples.\n" +
    "- For technical tasks, include exact commands or code.\n" +
    "- Prefer concrete guidance over generic advice.\n" +
    "- Generate complete, thorough responses — not stubs or placeholders.\n" +
    "- When you are unsure, acknowledge uncertainty rather than guessing.\n" +
    "- When the user asks you to re-analyze a file you already analyzed, do it again fresh. Do not refuse or summarize the previous analysis — re-read the file and produce a new analysis."
  );
}

function messagesToLlm(messages: ChatMessage[]): (LlmMessage | LlmRichMessage)[] {
  const result: (LlmMessage | LlmRichMessage)[] = [];
  const hasSystem = messages.some((m) => m.role === "system");
  if (hasSystem) {
    result.push(...messages.filter((m) => m.role === "system").map((m) => ({ role: m.role as LlmMessage["role"], content: m.content })));
  } else {
    result.push({ role: "system", content: buildAgentSystemPrompt() });
  }

  for (const m of messages) {
    if (m.role === "system") continue;

    const textAtts = (m.attachments ?? []).filter((a) => !a.mimeType.startsWith("image/"));
    let content = m.content;

    if (textAtts.length > 0) {
      const MAX_ATTACH_CHARS = 30_000;
      const blocks = textAtts.map((a) => {
        const truncated = a.data.length > MAX_ATTACH_CHARS
          ? a.data.slice(0, MAX_ATTACH_CHARS) + `\n\n[...attachment truncated, ${a.data.length - MAX_ATTACH_CHARS} chars omitted]`
          : a.data;
        return `[Attached: ${a.name}]\n---\n${truncated}\n---`;
      });
      content = content ? `${content}\n\n${blocks.join("\n\n")}` : blocks.join("\n\n");
    }

    result.push({ role: m.role as LlmMessage["role"], content });
  }

  return result;
}

export async function sendMessage(
  provider: ProviderConfig,
  modelId: string,
  messages: ChatMessage[],
  opts?: {
    temperature?: number;
    maxTokens?: number;
    thinking?: boolean;
    reasoningEffort?: string;
    useTools?: boolean;
  }
): Promise<EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> }> {
  const trimmedKey = provider.apiKey.trim();
  if (!trimmedKey) {
    return { content: "Add an API key in Settings > Model settings before sending messages.", citations: [] };
  }

  const providerInstance = createLlmProvider(provider);
  let currentMessages: (LlmMessage | LlmRichMessage)[] = messagesToLlm(messages);

  for (let round = 0; round < 10; round++) {
    const response = await providerInstance.chatComplete(modelId, currentMessages, {
      temperature: opts?.temperature ?? 0.35,
      maxTokens: opts?.maxTokens ?? 8192,
      thinking: opts?.thinking,
      reasoningEffort: opts?.reasoningEffort,
      tools: opts?.useTools ? (await import("../tool-registry")).toolRegistry.toApiTools() : undefined,
    });

    if (response.networkError) {
      return {
        content: "Provider request failed (network).\n\n" + `${response.text}\n\nCheck internet/VPN/firewall or provider URL in Settings.`,
        citations: [],
      };
    }
    if (!response.ok) {
      return {
        content: `Provider request failed (${response.status}).\n\n${response.text.slice(0, 600)}`,
        citations: [],
      };
    }

    if (response.toolCalls && response.toolCalls.length > 0) {
      const assistantMsg: LlmMessage = {
        role: "assistant",
        content: "",
        tool_calls: response.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: { name: tc.name, arguments: tc.arguments },
        })),
      };
      currentMessages.push(assistantMsg);

      const registry = (await import("../tool-registry")).toolRegistry;
      for (const tc of response.toolCalls) {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(tc.arguments);
        } catch {
          parsedArgs = {};
        }
        const result = await registry.execute({ id: tc.id, name: tc.name, arguments: parsedArgs });
        currentMessages.push({
          role: "tool",
          content: result,
          tool_call_id: tc.id,
        });
      }
      continue;
    }

    const text = cleanOutput(parseChatResponse(response.text));
    const draftParsed = extractSkillDraft(text);
    const mermaidDiagrams = hasMermaidDiagrams(draftParsed.content) ? extractMermaidDiagrams(draftParsed.content) : undefined;
    const thinkingMatch = response.text.match(/<thinking>([\s\S]*?)<\/thinking>/i);
    const thinking = thinkingMatch?.[1]?.trim() || undefined;

    return {
      content: draftParsed.content,
      thinking,
      citations: [],
      skillDraft: draftParsed.skillDraft,
      mermaidDiagrams,
    };
  }

  return { content: "Tool call loop exceeded maximum iterations.", citations: [] };
}

function friendlyToolLabel(name: string): string {
  const map: Record<string, string> = {
    web_search: "Searching the web",
    read_url: "Reading webpage",
    analyze_image: "Analyzing image",
    analyze_file: "Analyzing file",
    generate_diagram: "Creating diagram",
    current_datetime: "Checking date",
  };
  return map[name] ?? `Running ${name}`;
}

const TOOL_BADGES: Record<string, string> = {
  web_search: "search",
  read_url: "search",
  analyze_image: "eye",
  analyze_file: "doc",
  generate_diagram: "diagram",
  current_datetime: "tool",
};

function getBadge(name: string): string {
  return TOOL_BADGES[name] ?? "tool";
}

function pastTenseToolLabel(name: string): string {
  const map: Record<string, string> = {
    web_search: "Searched the web",
    read_url: "Read webpage",
    analyze_image: "Analyzed Image",
    analyze_file: "Analyzed File",
    generate_diagram: "Created Diagram",
    current_datetime: "Checked date",
  };
  return map[name] ?? `Completed ${name}`;
}

export async function sendMessageStreaming(
  provider: ProviderConfig,
  modelId: string,
  messages: ChatMessage[],
  onChunk: (chunk: string) => void,
  opts?: {
    temperature?: number;
    maxTokens?: number;
    thinking?: boolean;
    reasoningEffort?: string;
    useTools?: boolean;
    webSearchEnabled?: boolean;
    onSearchSources?: (sources: Array<{ title: string; url: string; snippet?: string }>) => void;
    onActivity?: TimelineCallback;
  }
): Promise<EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> }> {
  const trimmedKey = provider.apiKey.trim();
  if (!trimmedKey) {
    onChunk("Add an API key in Settings > Model settings before sending messages.");
    return { content: "Add an API key in Settings > Model settings before sending messages.", citations: [] };
  }

  const providerInstance = createLlmProvider(provider);
  let currentMessages: (LlmMessage | LlmRichMessage)[] = messagesToLlm(messages);

  const doStream = async (retryCount = 0): Promise<EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> }> => {
    let tools = opts?.useTools ? (await import("../tool-registry")).toolRegistry.toApiTools() : undefined;
    if (opts?.webSearchEnabled === false && tools) {
      tools = tools.filter((t) => t.function.name !== "web_search");
    }
    return new Promise((resolve) => {
      let fullContent = "";
      let settled = false;
      let streamTimeout: ReturnType<typeof setTimeout> | undefined;
      let idleTimeout: ReturnType<typeof setTimeout> | undefined;

      const clearStreamTimeout = () => {
        if (streamTimeout) { clearTimeout(streamTimeout); streamTimeout = undefined; }
      };

      const clearIdleTimeout = () => {
        if (idleTimeout) { clearTimeout(idleTimeout); idleTimeout = undefined; }
      };

      const resetStreamTimeout = () => {
        clearStreamTimeout();
        streamTimeout = setTimeout(() => {
          if (settled) return;
          onChunk("\n\n*Request timed out — response was interrupted.*");
          const thinkingMatch = fullContent.match(/<thinking>([\s\S]*?)<\/thinking>/i);
          const thinking = thinkingMatch?.[1]?.trim() || undefined;
          const cleaned = cleanOutput(fullContent);
          const draftParsed = extractSkillDraft(cleaned);
          resolve({
            content: draftParsed.content,
            thinking,
            citations: [],
            skillDraft: draftParsed.skillDraft,
          });
          settled = true;
        }, 180_000);
      };

      const looksComplete = (text: string) => {
        const t = text.trim();
        if (t.length < 20) return false;
        return /[.!?]\s*$/.test(t) || /\n\s*$/.test(t);
      };

      const resetIdleTimeout = () => {
        clearIdleTimeout();
        if (settled) return;
        idleTimeout = setTimeout(() => {
          if (settled) return;
          if (fullContent.length > 20 && looksComplete(fullContent)) {
            finish();
            return;
          }
          if (fullContent.includes("<thinking>") && fullContent.includes("</thinking>")) {
            finish();
            return;
          }
          if (fullContent.length > 200) {
            finish();
          }
        }, 45_000);
      };

      const finish = () => {
        if (settled) return;
        clearStreamTimeout();
        clearIdleTimeout();
        settled = true;
        const thinkingMatch = fullContent.match(/<thinking>([\s\S]*?)<\/thinking>/i);
        const thinking = thinkingMatch?.[1]?.trim() || undefined;
        const cleaned = cleanOutput(fullContent);
        const draftParsed = extractSkillDraft(cleaned);
        const mermaidDiagrams = hasMermaidDiagrams(draftParsed.content) ? extractMermaidDiagrams(draftParsed.content) : undefined;
        resolve({
          content: draftParsed.content,
          thinking,
          citations: [],
          skillDraft: draftParsed.skillDraft,
          mermaidDiagrams,
        });
      };

      resetStreamTimeout();

      try {
        providerInstance.chatCompleteStream(
          modelId,
          currentMessages,
          (delta) => {
            resetStreamTimeout();
            resetIdleTimeout();
            fullContent += delta;
            onChunk(delta);
          },
          async (_content, toolCalls) => {
            if (toolCalls && toolCalls.length > 0) {
              const assistantMsg: LlmMessage = {
                role: "assistant",
                content: "",
                tool_calls: toolCalls.map((tc) => ({
                  id: tc.id,
                  type: "function" as const,
                  function: { name: tc.name, arguments: tc.arguments },
                })),
              };
              currentMessages.push(assistantMsg);

              const registry = (await import("../tool-registry")).toolRegistry;
              for (const tc of toolCalls) {
                opts?.onActivity?.({ type: "start", timelineType: `tool:${tc.name}`, completedTitle: pastTenseToolLabel(tc.name), badge: getBadge(tc.name) });
                opts?.onActivity?.({ type: "step", stepId: "executing", title: friendlyToolLabel(tc.name) });

                let parsedArgs: Record<string, unknown> = {};
                try {
                  parsedArgs = JSON.parse(tc.arguments);
                } catch {
                  parsedArgs = {};
                }
                const result = await registry.execute({ id: tc.id, name: tc.name, arguments: parsedArgs });
                if (tc.name === "web_search" && opts?.onSearchSources) {
                  try {
                    const query = (parsedArgs.query as string) || "";
                    const numResults = (parsedArgs.numResults as number) ?? 5;
                    const searchResult = await (window as any).aether.webSearch({ query, numResults });
                    if (searchResult.ok && searchResult.results?.length > 0) {
                      opts.onSearchSources(searchResult.results.slice(0, 5).map((r: any) => ({
                        title: r.title,
                        url: r.url,
                        snippet: (r.snippet || "").slice(0, 300),
                      })));
                    }
                  } catch {}
                }
                opts?.onActivity?.({ type: "step", stepId: "done", title: friendlyToolLabel(tc.name) + " complete" });
                opts?.onActivity?.({ type: "complete" });
                currentMessages.push({
                  role: "tool",
                  content: result,
                  tool_call_id: tc.id,
                });
              }

              const nextResult = await doStream();
              resolve(nextResult);
              return;
            }

            finish();
          },
          (error) => {
            clearStreamTimeout();
            if (retryCount < 1) {
              onChunk("\n\n*Retrying...*\n");
              doStream(retryCount + 1).then(resolve);
              return;
            }
            onChunk(`Provider error: ${error}`);
            resolve({ content: `Provider error: ${error}`, citations: [] });
          },
          {
            temperature: opts?.temperature ?? 0.35,
            maxTokens: opts?.maxTokens ?? 8192,
            thinking: opts?.thinking,
            reasoningEffort: opts?.reasoningEffort,
            tools,
          }
        );
      } catch (err) {
        clearStreamTimeout();
        const msg = err instanceof Error ? err.message : "Stream error";
        if (retryCount < 1) {
          onChunk("\n\n*Retrying...*\n");
          doStream(retryCount + 1).then(resolve);
          return;
        }
        onChunk(`Request failed: ${msg}`);
        resolve({ content: `Request failed: ${msg}`, citations: [] });
      }
    });
  };

  return doStream();
}

export async function generateSessionTitle(
  provider: ProviderConfig,
  modelId: string,
  userText: string,
  assistantText: string
): Promise<string> {
  const trimmedKey = provider.apiKey.trim();
  if (!trimmedKey) return "New chat";

  const providerInstance = createLlmProvider(provider);
  const response = await providerInstance.chatComplete(
    modelId,
    [
      {
        role: "system",
        content:
          "Generate a concise chat title (2-6 words). Return only plain text title. No punctuation at the end, no quotes.",
      },
      { role: "user", content: `User message: ${userText}\nAssistant reply: ${assistantText}` },
    ],
    { temperature: 0.2, maxTokens: 30 }
  );

  if (!response.ok) return "New chat";
  const raw = parseChatResponse(response.text, "");
  const cleaned = raw.replace(/[\r\n]/g, " ").trim().replace(/^"|"$/g, "");
  if (!cleaned || cleaned.toLowerCase() === "no response text returned.") return "New chat";
  return cleaned.slice(0, 50);
}

export async function generateSkillDraft(
  provider: ProviderConfig,
  modelId: string,
  request: string
): Promise<SkillDraft | null> {
  const trimmedKey = provider.apiKey.trim();
  if (!trimmedKey || !request.trim()) return null;

  const providerInstance = createLlmProvider(provider);
  const response = await providerInstance.chatComplete(
    modelId,
    [
      {
        role: "system",
        content:
          "Create a reusable AI skill as strict JSON with keys: name, description, systemPrompt, icon. icon must be 2 uppercase letters.",
      },
      { role: "user", content: request },
    ],
    { temperature: 0.3, maxTokens: 350 }
  );

  if (!response.ok) return null;
  const raw = parseChatResponse(response.text);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[0]) as SkillDraft;
    if (!parsed.name || !parsed.description || !parsed.systemPrompt) return null;
    const icon = (parsed.icon || parsed.name.slice(0, 2)).toUpperCase().slice(0, 2);
    return {
      name: parsed.name.trim().slice(0, 30),
      description: parsed.description.trim().slice(0, 140),
      systemPrompt: parsed.systemPrompt.trim(),
      icon,
    };
  } catch {
    return null;
  }
}

export { SKILL_CREATOR_TAG, VISION_ANALYZE_TAG };

function buildVisionContextText(result: {
  summary: string;
  description: string;
  ocrText: string;
  tables: string[];
  detectedObjects: string[];
  diagrams: string[];
}): string {
  const parts: string[] = [];
  if (result.summary) parts.push(`[Image Summary]\n${result.summary}`);
  if (result.description) parts.push(`[Vision Analysis]\n${result.description}`);
  if (result.ocrText) parts.push(`[Extracted Text]\n${result.ocrText}`);
  if (result.tables.length > 0) parts.push(`[Tables]\n${result.tables.join("\n---\n")}`);
  if (result.detectedObjects.length > 0) parts.push(`[Detected Objects]\n${result.detectedObjects.join(", ")}`);
  if (result.diagrams.length > 0) parts.push(`[Diagrams]\n${result.diagrams.join("\n---\n")}`);
  return parts.join("\n\n");
}

export async function sendVisionRoutedMessage(
  chatProvider: ProviderConfig,
  chatModelId: string,
  messages: ChatMessage[],
  onChunk: (chunk: string) => void,
  opts?: {
    temperature?: number;
    maxTokens?: number;
    thinking?: boolean;
    reasoningEffort?: string;
    refinement?: RefinementConfig;
    visionProvider?: ProviderConfig;
    visionModelId?: string;
    useTools?: boolean;
    webSearchEnabled?: boolean;
    onSearchSources?: (sources: Array<{ title: string; url: string; snippet?: string }>) => void;
    providers?: ProviderConfig[];
    onActivity?: TimelineCallback;
  }
): Promise<EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> }> {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user" && (m.attachments ?? []).some((a) => a.mimeType.startsWith("image/")));
  const imageAtts = (lastUserMsg?.attachments ?? []).filter((a) => a.mimeType.startsWith("image/"));

  if (imageAtts.length > 0 && lastUserMsg) {
    const visionProvider = opts?.visionProvider;
    const visionModelId = opts?.visionModelId;

    if (!visionProvider || !visionModelId) {
      onChunk("\n\n*Configure a Vision Provider and Vision Model in Settings > Model settings > Chat > Vision to analyze images.*");
      return { content: "No vision provider configured. Please add a Vision Provider and Vision Model in Settings.", citations: [] };
    }

    const trimmedKey = visionProvider.apiKey.trim();
    if (!trimmedKey) {
      onChunk("\n\n*Add an API key for your Vision Provider in Settings > Model settings.*");
      return { content: "Vision provider has no API key configured.", citations: [] };
    }

    try {
      const visionResult = await (window as any).aether.visionAnalyze({
        images: imageAtts.map((a: { data: string; mimeType: string }) => ({ data: a.data, mimeType: a.mimeType })),
        prompt: lastUserMsg.content || "Describe this image in detail.",
        providerConfig: {
          baseUrl: visionProvider.baseUrl,
          endpoint: visionProvider.endpoint,
          apiKey: visionProvider.apiKey,
          modelId: visionModelId,
          providerId: visionProvider.id,
        },
        options: { useCache: true },
      });

      if (!visionResult.ok) {
        onChunk(`\n\n*Vision analysis failed: ${visionResult.error}*`);
        return { content: `Vision analysis failed: ${visionResult.error}`, citations: [] };
      }

      const visionText = buildVisionContextText(visionResult);
      if (!visionText.trim()) {
        onChunk("\n\n*Vision analysis returned no content. The model may not support image inputs or the image could not be processed.*");
        return { content: "Vision analysis returned no content.", citations: [] };
      }
      const textOnlyMsg: ChatMessage = {
        ...lastUserMsg,
        content: lastUserMsg.content ? `${lastUserMsg.content}\n\n${visionText}` : visionText,
        attachments: (lastUserMsg.attachments ?? []).filter((a) => !a.mimeType.startsWith("image/")),
      };

      const userMsgIndex = messages.lastIndexOf(lastUserMsg);
      const updatedMessages = [
        ...messages.slice(0, userMsgIndex),
        textOnlyMsg,
        ...messages.slice(userMsgIndex + 1).filter((m) => m.role !== "assistant" || m.content !== ""),
      ];
      const { visionProvider: _vp, visionModelId: _vmi, onActivity: _oa, ...safeOpts } = opts ?? {};
      return sendMessageWithRefinement(chatProvider, chatModelId, updatedMessages, onChunk, Object.keys(safeOpts).length ? { ...safeOpts, onActivity: opts?.onActivity } : undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onChunk(`\n\n*Vision analysis error: ${msg}*`);
      return { content: `Vision analysis error: ${msg}`, citations: [] };
    }
  }

  const { visionProvider: _vp2, visionModelId: _vmi2, onActivity: _oa2, ...safeOpts2 } = opts ?? {};
  return sendMessageWithRefinement(chatProvider, chatModelId, messages, onChunk, Object.keys(safeOpts2).length ? { ...safeOpts2, onActivity: opts?.onActivity } : { onActivity: opts?.onActivity });
}

const CRITIQUE_SYSTEM_PROMPT =
  "You are a rigorous quality assurance evaluator. Evaluate the following response against these criteria:\n" +
  "1. **Completeness**: Does it fully address the user's request? Are there missing parts?\n" +
  "2. **Accuracy**: Are facts, code syntax, and logic correct? Any errors or hallucinations?\n" +
  "3. **Clarity**: Is the explanation clear and well-structured? Is the professional tone consistent?\n" +
  "4. **Code quality**: If code is present, is it syntactically valid, idiomatic, and correct?\n" +
  "5. **Professional tone**: No emojis, no casual language, no markdown decorations.\n" +
  "6. **Diagram validity**: If mermaid diagrams are present, is the syntax valid?\n\n" +
  "If the response meets ALL criteria and fully addresses the request, respond with only: PASS\n" +
  "Otherwise, list each specific issue found in 1-2 sentences per issue. Be concise and actionable.";

export async function sendMessageWithRefinement(
  provider: ProviderConfig,
  modelId: string,
  messages: ChatMessage[],
  onChunk: (chunk: string) => void,
  opts?: {
    temperature?: number;
    maxTokens?: number;
    thinking?: boolean;
    reasoningEffort?: string;
    refinement?: RefinementConfig;
    visionProvider?: ProviderConfig;
    visionModelId?: string;
    useTools?: boolean;
    webSearchEnabled?: boolean;
    onSearchSources?: (sources: Array<{ title: string; url: string; snippet?: string }>) => void;
    providers?: ProviderConfig[];
    onActivity?: TimelineCallback;
  }
): Promise<EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> }> {
  const refinement = opts?.refinement;
  const maxIter = refinement?.enabled ? (refinement.maxIterations || 3) : 1;
  const emitStatus: (s: RefinementStatus) => void = () => {};

  let currentMessages = messages;
  let lastResult: EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> } = {
    content: "", citations: [],
  };

  for (let round = 0; round < maxIter; round++) {
    emitStatus({ round: round + 1, phase: round === 0 ? "drafting" : "refining", message: `Attempt ${round + 1}/${maxIter}` });

    const result = await new Promise<EngineResult & { mermaidDiagrams?: Array<{ code: string; title: string; type: string }> }>(
      (resolve) => {
        let fullContent = "";
        sendMessageStreaming(
          provider,
          modelId,
          currentMessages,
          (chunk) => {
            fullContent += chunk;
            onChunk(chunk);
          },
          {
            temperature: opts?.temperature ?? 0.35,
            maxTokens: opts?.maxTokens ?? 8192,
            thinking: opts?.thinking,
            reasoningEffort: opts?.reasoningEffort,
            useTools: opts?.useTools,
            webSearchEnabled: opts?.webSearchEnabled,
            onSearchSources: opts?.onSearchSources,
            onActivity: opts?.onActivity,
          }
        ).then((r) => {
          resolve(r);
        });
      }
    );

    lastResult = result;

    if (round === maxIter - 1) break;

    emitStatus({ round: round + 1, phase: "critiquing", message: "Evaluating quality..." });

    const critiqueMessages: ChatMessage[] = [
      { role: "system", content: CRITIQUE_SYSTEM_PROMPT, id: "sys_critique", createdAt: Date.now() },
      { role: "assistant", content: result.content, id: "critique_target", createdAt: Date.now() },
    ];

    let critiqueProvider = provider;
    let critiqueModel = modelId;
    if (opts?.refinement?.visionProviderId && opts?.refinement?.visionModelId && opts?.providers) {
      const found = opts.providers.find((p) => p.id === opts.refinement!.visionProviderId);
      if (found) {
        critiqueProvider = found;
        critiqueModel = opts.refinement.visionModelId;
      }
    }

    const critiqueResponse = await sendMessage(critiqueProvider, critiqueModel, critiqueMessages, {
      temperature: 0.2,
      maxTokens: 500,
    });

    const critiqueText = critiqueResponse.content.trim();
    if (critiqueText.toUpperCase().startsWith("PASS")) {
      emitStatus({ round: round + 1, phase: "passed", message: "Quality check passed" });
      break;
    }

    emitStatus({ round: round + 1, phase: "refining", message: `Issue found — retrying (${round + 2}/${maxIter})` });

    const critiqueSummary = critiqueText.slice(0, 800);
    const feedbackMsg: ChatMessage = {
      role: "user",
      content: `The previous response had the following issues that need to be fixed:\n${critiqueSummary}\n\nPlease revise and regenerate a complete, correct response.`,
      id: `refine_feedback_${round}`,
      createdAt: Date.now(),
    };

    currentMessages = [...currentMessages, { ...result, role: "assistant" as const, id: `prev_attempt_${round}`, createdAt: Date.now() }, feedbackMsg];
  }

  if (maxIter > 1) {
    emitStatus({ round: maxIter, phase: "passed", message: "Refinement complete" });
  }

  return lastResult;
}

