import { useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "./components/TopBar";
import { WorkspaceSidebar } from "./components/WorkspaceSidebar";
import { FilePreviewPanel } from "./components/FilePreviewPanel";
import { ChatView } from "./views/ChatView";

import type { FilePreviewData } from "./lib/fileTypes";
import { useChatStore } from "./store/chatStore";
import { sendMessage, sendMessageWithRefinement, sendVisionRoutedMessage, generateSessionTitle, generateSkillDraft, SKILL_CREATOR_TAG } from "./services/aether-backend";
import { useModelSettingsStore } from "./store/modelSettingsStore";
import { useSkillStore, Skill } from "./store/skillStore";
import { SettingsSection, SettingsView } from "./views/settings/SettingsView";
import { Attachment, ProviderConfig, TimelineEvent } from "./services/aether-backend/types";
import { useMcpStore } from "./store/mcpStore";
import { useTheme } from "./lib/useTheme";
import type { SkillDraft } from "./services/aether-backend/types";
import { ActivityTracker } from "./services/aether-backend/timeline";
import { getRotatingKeyword, resetKeywordRotation, type ThinkingPhase } from "./components/thinkingKeywords";

type Mode = "Chat";

function makeMessageId(role: "user" | "assistant"): string {
  return `${role}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const THINKING_WORDS = [
  "Configuring", "Processing", "Analyzing", "Understanding",
  "Reasoning", "Examining", "Evaluating", "Composing",
  "Formulating", "Synthesizing", "Assembling", "Calculating",
  "Deliberating", "Interpreting", "Organizing", "Structuring",
  "Crafting", "Considering", "Preparing", "Deciphering",
];

const PAST_THINKING: Record<string, string> = {
  Configuring: "Configured", Processing: "Processed", Analyzing: "Analyzed",
  Understanding: "Understood", Reasoning: "Reasoned", Examining: "Examined",
  Evaluating: "Evaluated", Composing: "Composed", Formulating: "Formulated",
  Synthesizing: "Synthesized", Assembling: "Assembled", Calculating: "Calculated",
  Deliberating: "Deliberated", Interpreting: "Interpreted", Organizing: "Organized",
  Structuring: "Structured", Crafting: "Crafted", Considering: "Considered",
  Preparing: "Prepared", Deciphering: "Deciphered",
};

function pickThinkingWord(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash) + seed.charCodeAt(i);
  return THINKING_WORDS[Math.abs(hash) % THINKING_WORDS.length];
}

function formatQuery(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 70) return cleaned;
  return cleaned.slice(0, 67) + "...";
}

export function App() {
  const [mode, setMode] = useState<Mode>("Chat");
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("models");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [streamPhase, setStreamPhase] = useState<"idle" | "searching" | "reading" | "streaming" | "complete">("idle");
  const [previewFile, setPreviewFile] = useState<FilePreviewData | null>(null);
  const [previewClosing, setPreviewClosing] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(500);
  const [savingPreviewSkill, setSavingPreviewSkill] = useState(false);
  const [previewSkillSaved, setPreviewSkillSaved] = useState(false);
  const [openSkillCreatorSignal, setOpenSkillCreatorSignal] = useState(0);
  const trackerRef = useRef(new ActivityTracker());
  const [searchSources, setSearchSources] = useState<Array<{ title: string; url: string; snippet?: string }>>([]);
  const searchSourcesRef = useRef(searchSources);
  searchSourcesRef.current = searchSources;

  const chatStore = useChatStore();
  const settingsStore = useModelSettingsStore();
  const skillStore = useSkillStore();
  const mcpStore = useMcpStore();

  useEffect(() => {
    chatStore.bootstrap();
    settingsStore.bootstrap();
    skillStore.bootstrap();
    mcpStore.bootstrap();
  }, []);

  const activeSession = useMemo(
    () => chatStore.sessions.find((s) => s.id === chatStore.activeSessionId) ?? chatStore.sessions[0],
    [chatStore.sessions, chatStore.activeSessionId]
  );

  const activeProvider = useMemo(
    () => settingsStore.providers.find((p) => p.id === settingsStore.activeProviderId) ?? settingsStore.providers[0],
    [settingsStore.providers, settingsStore.activeProviderId]
  );

  const selectedModelId =
    settingsStore.activeModelByProvider[activeProvider?.id ?? ""] ?? activeProvider?.models[0]?.id ?? "";

  const activeSkills = useMemo(() => {
    if (!activeSession?.activeSkillIds?.length) return [];
    const ids = new Set(activeSession.activeSkillIds);
    return skillStore.skills.filter((skill) => ids.has(skill.id));
  }, [activeSession?.activeSkillIds, skillStore.skills]);

  useEffect(() => {
    if (!activeProvider) return;
    const valid = activeProvider.models.some((m) => m.id === selectedModelId);
    if (!valid && activeProvider.models[0]?.id) {
      settingsStore.setActiveModel(activeProvider.id, activeProvider.models[0].id);
    }
  }, [activeProvider, selectedModelId, settingsStore]);

  const handleNewChat = () => {
    if (!activeSession) {
      chatStore.createSession();
      return;
    }
    const hasMessages = activeSession.messages.some((m) => m.role === "user" || m.role === "assistant");
    if (!hasMessages) {
      chatStore.setActiveSession(activeSession.id);
      return;
    }
    chatStore.createSession();
  };

  const handleSend = async (text: string, attachments?: Attachment[], thinkingConfig?: { enabled: boolean; effort?: string }) => {
    if (!activeSession || !activeProvider) return;
    const sessionId = activeSession.id;

    let finalText = text;

    const tracker = trackerRef.current;

    if (settingsStore.webSearchEnabled) {
      const { detectSearchIntent, detectExplicitSearchIntent, sendSearchRoutedMessage } = await import("./services/web-engine/chat");
      const webSearchActive = activeSession?.webSearchEnabled ?? settingsStore.webSearchEnabled;
      const detectFn = webSearchActive ? detectSearchIntent : detectExplicitSearchIntent;
      const intent = detectFn(text);
      if (intent) {
        setStreamPhase("searching");
        tracker.handleEvent({ type: "start", timelineType: "search", completedTitle: "Searched the web", badge: "search", description: text });
        tracker.handleEvent({ type: "step", stepId: "understand", title: "Understanding request" });
        tracker.handleEvent({ type: "step", stepId: "plan", title: "Planning search" });

        const searchResult = await sendSearchRoutedMessage(text, {
          onProgress: (phase) => {
            if (phase === "searching") setStreamPhase("searching");
            else if (phase === "reading") setStreamPhase("reading");
            else if (phase === "error" || phase === "done") setStreamPhase("idle");
          },
          braveApiKey: settingsStore.searchApiKey,
          intent,
        });
        if (searchResult) {
          finalText = `${searchResult.content}\n\nUser's question: ${text}`;
          tracker.handleEvent({ type: "step", stepId: "results", title: `Found results` });
          tracker.handleEvent({ type: "step", stepId: "reading", title: "Reading top webpages" });
          tracker.handleEvent({ type: "step", stepId: "extracting", title: "Extracting information" });
          tracker.handleEvent({ type: "step", stepId: "ranking", title: "Ranking sources" });
          tracker.handleEvent({ type: "step", stepId: "building", title: "Building context" });
          if ((searchResult as any).sources) {
            setSearchSources((searchResult as any).sources);
          }
        }
        tracker.handleEvent({ type: "step", stepId: "done", title: "Done" });
        tracker.handleEvent({ type: "complete" });
        setStreamPhase("idle");
      }
    }

    chatStore.appendMessage(sessionId, {
      id: makeMessageId("user"),
      role: "user",
      content: text,
      createdAt: Date.now(),
      attachments,
      searchContext: finalText !== text ? finalText : undefined,
    });

    const assistantId = makeMessageId("assistant");
    chatStore.appendMessage(sessionId, {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
      providerId: activeProvider.id,
      modelId: selectedModelId,
    });

    setBusy(true);
    setStreamingMessageId(assistantId);
    setStreamPhase("streaming");
    resetKeywordRotation();

    try {
      const latestSession = useChatStore.getState().sessions.find((s) => s.id === sessionId);
      const refinement = settingsStore.refinement;
      let result = null as any;

      const stripAllXml = (text: string) =>
        text
          .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
          .replace(/<\/?thinking>/gi, "")
          .replace(/<(?!\/?(?:skill_json)\b)[^>]*>/gi, "")
          .trim();

      let chunkBuffer = "";
      let thinkingContent = "";
      let fullRawContent = "";
      let inThinkingBlock = false;
      let thinkingStartTime = Date.now();
      let batchTimer: ReturnType<typeof setTimeout> | null = null;
      let currentThinkingPhase: ThinkingPhase = "thinking";
      let thinkingPhases: Array<{ content: string; startTime: number; endTime?: number; status: "thinking" | "done" }> = [];

      const flushBuffer = () => {
        batchTimer = null;
        if (!chunkBuffer) return;
        const current = useChatStore.getState().sessions.find((s) => s.id === sessionId);
        const msg = current?.messages.find((m) => m.id === assistantId);
        if (!msg) return;
        const content = stripAllXml(msg.content + chunkBuffer);
        chunkBuffer = "";
        chatStore.updateMessage(sessionId, assistantId, { content });
      };

      const updateThinkingDisplay = () => {
        const short = thinkingContent.slice(0, 80).trim();
        const keyword = currentThinkingPhase === "searching"
          ? "Searching the web"
          : currentThinkingPhase === "tool_call"
            ? "Working"
            : getRotatingKeyword();
        const title = `${keyword}: ${short}${thinkingContent.length > 80 ? "..." : ""}`;
        tracker.handleEvent({ type: "step", stepId: "thinking", title });
        const timelines = tracker.getAll();
        chatStore.updateMessage(sessionId, assistantId, {
          timelines,
          searchSources: searchSourcesRef.current,
          thinking: thinkingContent || undefined,
          thinkingStatus: currentThinkingPhase,
          thinkingPhases: thinkingPhases.length > 0 ? [...thinkingPhases] : undefined,
        });
      };

      const onChunk = (chunk: string) => {
        fullRawContent += chunk;

        if (thinkingConfig?.enabled) {
          const openIdx = fullRawContent.lastIndexOf("<thinking>");
          const closeIdx = fullRawContent.lastIndexOf("</thinking>");

          if (!inThinkingBlock && openIdx !== -1) {
            inThinkingBlock = true;
            thinkingStartTime = Date.now();
            currentThinkingPhase = "thinking";
            thinkingPhases.push({
              content: "",
              startTime: thinkingStartTime,
              status: "thinking",
            });
          }

          if (inThinkingBlock) {
            if (closeIdx !== -1 && closeIdx > openIdx) {
              const tagOpenEnd = fullRawContent.indexOf("<thinking>", Math.max(0, openIdx)) + "<thinking>".length;
              thinkingContent = fullRawContent.slice(tagOpenEnd, closeIdx).trim();
              inThinkingBlock = false;
              currentThinkingPhase = "done";
              if (thinkingPhases.length > 0) {
                thinkingPhases[thinkingPhases.length - 1] = {
                  ...thinkingPhases[thinkingPhases.length - 1],
                  content: thinkingContent,
                  endTime: Date.now(),
                  status: "done",
                };
              }
              updateThinkingDisplay();
            } else {
              const tagOpenEnd = fullRawContent.indexOf("<thinking>", Math.max(0, openIdx)) + "<thinking>".length;
              thinkingContent = fullRawContent.slice(tagOpenEnd).trim();
              if (thinkingPhases.length > 0) {
                thinkingPhases[thinkingPhases.length - 1] = {
                  ...thinkingPhases[thinkingPhases.length - 1],
                  content: thinkingContent,
                };
              }
              updateThinkingDisplay();
            }
          }
        }

        chunkBuffer += chunk;
        if (!batchTimer) batchTimer = setTimeout(flushBuffer, 30);
      };

      const onActivity = (event: TimelineEvent) => {
        tracker.handleEvent(event);
        if (event.type === "start") {
          if (event.timelineType === "search" || event.timelineType === "tool:web_search") {
            currentThinkingPhase = "searching";
          } else if (event.timelineType.startsWith("tool:")) {
            currentThinkingPhase = "tool_call";
          } else {
            currentThinkingPhase = "thinking";
          }
          updateThinkingDisplay();
        }
        const timelines = tracker.getAll();
        if (timelines.length > 0) {
          chatStore.updateMessage(sessionId, assistantId, { timelines, searchSources: searchSourcesRef.current });
        }
      };

      const onSearchSources = (sources: Array<{ title: string; url: string; snippet?: string }>) => {
        setSearchSources(sources);
        searchSourcesRef.current = sources;
        currentThinkingPhase = "searching";
        updateThinkingDisplay();
      };

      let visionProvider: ProviderConfig | undefined;
      let visionModelId: string | undefined;

      if (settingsStore.visionEnabled && settingsStore.visionProviderId && settingsStore.visionModelId) {
        visionProvider = settingsStore.providers.find((p) => p.id === settingsStore.visionProviderId);
        visionModelId = settingsStore.visionModelId;
      } else if (refinement.visionProviderId && refinement.visionModelId) {
        visionProvider = settingsStore.providers.find((p) => p.id === refinement.visionProviderId);
        visionModelId = refinement.visionModelId;
      }

      let messagesForAI = latestSession?.messages ?? [];
      if (messagesForAI.length > 0) {
        messagesForAI = messagesForAI.map((msg) =>
          msg.role === "user" && msg.searchContext
            ? { ...msg, content: msg.searchContext }
            : msg,
        );
      }
      result = await sendVisionRoutedMessage(
        activeProvider,
        selectedModelId,
        messagesForAI,
        onChunk,
        {
          thinking: thinkingConfig?.enabled,
          reasoningEffort: thinkingConfig?.effort,
          refinement,
          visionProvider,
          visionModelId,
          useTools: true,
          providers: settingsStore.providers,
          webSearchEnabled: activeSession?.webSearchEnabled ?? settingsStore.webSearchEnabled,
          onSearchSources,
          onActivity,
        }
      );

      // flush any remaining buffered chunks
      if (batchTimer) { clearTimeout(batchTimer); batchTimer = null; }
      if (chunkBuffer) {
        const current = useChatStore.getState().sessions.find((s) => s.id === sessionId);
        const msg = current?.messages.find((m) => m.id === assistantId);
        if (msg) {
          chatStore.updateMessage(sessionId, assistantId, { content: stripAllXml(msg.content + chunkBuffer) });
          chunkBuffer = "";
        }
      }

      const cleanedResponse = result?.content?.trim() || "";
      const hasThinking = result?.thinking && result.thinking.length > 0;
      if (!cleanedResponse || cleanedResponse.length < 5) {
        if (!hasThinking && thinkingContent.length < 5) {
          chatStore.updateMessage(sessionId, assistantId, {
            content: "I didn't generate a response. Please try again.",
          });
        }
      }

      const thinkingDurationMs = Date.now() - thinkingStartTime;

      const finalTimelines = tracker.getAll().map((tl) => ({
        ...tl,
        title: tl.status === "running" ? tl.completedTitle : tl.title,
        status: "completed" as const,
        completedAt: tl.completedAt ?? Date.now(),
        durationMs: tl.durationMs ?? (tl.completedAt ? tl.completedAt - tl.startedAt : Date.now() - tl.startedAt),
        steps: tl.steps.map((s) => (s.state === "running" ? { ...s, state: "completed" as const, completedAt: Date.now() } : s)),
      }));

      chatStore.updateMessage(sessionId, assistantId, {
        thinking: thinkingContent || result?.thinking || undefined,
        thinkingDurationMs,
        thinkingStatus: "done",
        citations: result.citations,
        skillDraft: result.skillDraft,
        skillDraftSaved: false,
        searchQuery: result.searchQuery,
        timelines: finalTimelines.length > 0 ? finalTimelines : undefined,
        searchSources: searchSources.length > 0 ? searchSources : undefined,
      });

      const refreshed = useChatStore.getState().sessions.find((s) => s.id === sessionId);
      if (refreshed?.title === "New chat") {
        const generated = await generateSessionTitle(activeProvider, selectedModelId, text, result?.content as string);
        if (generated && generated !== "New chat") {
          chatStore.updateSessionTitle(sessionId, generated);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unexpected error";
      chatStore.updateMessage(sessionId, assistantId, {
        content: `Request failed: ${msg}`,
      });
    } finally {
      setBusy(false);
      setStreamingMessageId(null);
      setStreamPhase("complete");
    }
  };

  const toggleSkill = (skill: Skill) => {
    if (!activeSession) return;
    const current = activeSession.activeSkillIds ?? [];
    const next = current.includes(skill.id) ? current.filter((id) => id !== skill.id) : [...current, skill.id];
    chatStore.setSessionSkillIds(activeSession.id, next);
  };

  const handleCreateSkill = (partial: Omit<Skill, "id" | "createdAt">) => {
    const created = skillStore.addSkill(partial);
    if (!activeSession) return;
    const current = activeSession.activeSkillIds ?? [];
    chatStore.setSessionSkillIds(activeSession.id, [...current, created.id]);
  };

  function inferFileType(name: string): "diagram" | "markdown" | "html" | "text" | "pdf" | "pptx" | "docx" | "xlsx" | "image" | "audio" | "video" {
    const ext = name.split(".").pop()?.toLowerCase();
    if (!ext) return "text";
    if (["md", "markdown"].includes(ext)) return "markdown";
    if (["html", "htm"].includes(ext)) return "html";
    if (["svg", "png", "mermaid", "mmd"].includes(ext)) return "diagram";
    if (["pdf"].includes(ext)) return "pdf";
    if (["pptx", "ppt"].includes(ext)) return "pptx";
    if (["docx", "doc"].includes(ext)) return "docx";
    if (["xlsx", "xls"].includes(ext)) return "xlsx";
    if (["jpg", "jpeg", "gif", "webp", "ico"].includes(ext)) return "image";
    if (["mp3", "wav", "flac", "ogg", "aac"].includes(ext)) return "audio";
    if (["mp4", "mov", "avi", "webm", "mkv"].includes(ext)) return "video";
    return "text";
  }

  const handleSavePreviewSkill = async () => {
    if (!previewFile) return;
    setSavingPreviewSkill(true);
    const title = previewFile.name.replace(/\.\w+$/, "").replace(/[_-]/g, " ");
    skillStore.addSkill({
      name: title,
      description: `Code from ${previewFile.name}`,
      systemPrompt: `You have access to the following file content:\n\n\`\`\`\n${previewFile.code}\n\`\`\``,
      icon: "??",
    });
    setSavingPreviewSkill(false);
    setPreviewSkillSaved(true);
  };

  const handlePreviewSuggestion = (text: string) => {
    chatStore.setPendingInput(text);
  };

  const handleSaveSkillDraft = (messageId: string, draft: SkillDraft) => {
    if (!activeSession) return;
    const created = skillStore.addSkill({
      name: draft.name,
      description: draft.description,
      systemPrompt: draft.systemPrompt,
      icon: draft.icon,
    });
    const current = activeSession.activeSkillIds ?? [];
    if (!current.includes(created.id)) {
      chatStore.setSessionSkillIds(activeSession.id, [...current, created.id]);
    }
    chatStore.updateMessage(activeSession.id, messageId, { skillDraftSaved: true });
  };

  const chatViewEl = mode === "Chat" ? (
    <ChatView
      messages={activeSession?.messages ?? []}
      providers={settingsStore.providers}
      activeProviderId={activeProvider?.id ?? ""}
      selectedModelId={selectedModelId}
      busy={busy}
      webSearchEnabled={activeSession?.webSearchEnabled ?? settingsStore.webSearchEnabled}
      streamingMessageId={streamingMessageId ?? undefined}
      streamPhase={streamPhase}
      activeSkills={activeSkills}
      openSkillCreatorSignal={openSkillCreatorSignal}
      mcpServers={mcpStore.servers.filter((s) => s.enabled)}
      onSend={handleSend}
      onSelectProvider={(providerId) => settingsStore.setActiveProvider(providerId)}
      onSelectModel={(modelId) => settingsStore.setActiveModel(activeProvider.id, modelId)}
      onOpenProviderSettings={() => {
        setSettingsSection("models");
        setSettingsOpen(true);
      }}
      onToggleWebSearch={() => {
        if (!activeSession) return;
        chatStore.setSessionWebSearchEnabled(activeSession.id, !(activeSession.webSearchEnabled ?? false));
      }}
      onToggleSkill={toggleSkill}
      onCreateSkill={handleCreateSkill}
      onGenerateSkillDraft={async (request) => {
        if (!activeProvider || !selectedModelId) return null;
        return await generateSkillDraft(activeProvider, selectedModelId, request);
      }}
      onSaveSkillDraft={handleSaveSkillDraft}
      onVisionAnalyze={async (attachments, prompt) => {
        const visionProviderId = settingsStore.visionProviderId;
        const visionModelId = settingsStore.visionModelId;
        if (!visionProviderId || !visionModelId || !settingsStore.visionEnabled) {
          return "Please configure a Vision Provider and Vision Model in Settings > Model settings > Chat > Vision.";
        }
        const visionProvider = settingsStore.providers.find((p) => p.id === visionProviderId);
        if (!visionProvider) return "Vision provider not found. Check your settings.";
        try {
          const result = await (window as any).aether.visionAnalyze({
            images: attachments.map((a) => ({ data: a.data, mimeType: a.mimeType })),
            prompt: prompt || "Describe this image in detail.",
            providerConfig: {
              baseUrl: visionProvider.baseUrl,
              endpoint: visionProvider.endpoint,
              apiKey: visionProvider.apiKey,
              modelId: visionModelId,
              providerId: visionProvider.id,
            },
            options: { useCache: true },
          });
          if (!result.ok) return `Vision analysis failed: ${result.error}`;
          const parts: string[] = [];
          if (result.summary) parts.push(result.summary);
          if (result.description && result.description !== result.summary) parts.push(result.description);
          if (result.ocrText) parts.push(`\n**Extracted Text:**\n${result.ocrText}`);
          if (result.tables?.length) parts.push(`\n**Tables:**\n${result.tables.join("\n")}`);
          if (result.detectedObjects?.length) parts.push(`\n**Detected Objects:** ${result.detectedObjects.join(", ")}`);
          return parts.join("\n\n");
        } catch (err) {
          return `Vision analysis error: ${err instanceof Error ? err.message : String(err)}`;
        }
      }}
      onEditMessage={(_messageId, newText) => handleSend(newText)}
      onRetryMessage={(messageId) => {
        const session = activeSession;
        if (!session) return;
        const msg = session.messages.find((m) => m.id === messageId);
        if (!msg) return;
        trackerRef.current.reset();
        setSearchSources([]);
        if (msg.role === "user") {
          handleSend(msg.content);
        } else {
          const idx = session.messages.indexOf(msg);
          for (let i = idx - 1; i >= 0; i--) {
            if (session.messages[i].role === "user") {
              handleSend(session.messages[i].content);
              break;
            }
          }
        }
      }}
      onFilePreview={(data: { code: string; renderedHtml: string; name: string; mimeType?: string }) =>
        setPreviewFile({
          id: `preview_${Date.now()}`,
          name: data.name,
          type: inferFileType(data.name),
          code: data.code,
          renderedHtml: data.renderedHtml,
          mimeType: data.mimeType,
        })
      }
    />
  ) : null;

  return (
    <div className="min-h-screen bg-aether-bg text-aether-text">
      <TopBar activeMode={mode} onModeChange={setMode} onOpenSettings={() => { setSettingsSection("models"); setSettingsOpen(true); }} />

      <div className="mx-auto flex h-[calc(100vh-72px)] max-w-[1600px] gap-3 p-3">
        {settingsOpen ? (
          <main className="flex-1 overflow-hidden rounded-2xl border border-aether-border/40 bg-aether-panel p-5">
            <SettingsView
              onClose={() => setSettingsOpen(false)}
              initialSection={settingsSection}
              onOpenSkillCreator={() => {
                setSettingsOpen(false);
                setMode("Chat");
                setOpenSkillCreatorSignal((v) => v + 1);
              }}
            />
          </main>
        ) : (
          <div className="flex flex-1 overflow-hidden rounded-2xl border border-aether-border/40 bg-aether-bg">
            <WorkspaceSidebar
              mode={mode}
              chatSessions={chatStore.sessions}
              activeSessionId={chatStore.activeSessionId}
              collapsed={previewFile ? true : sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
              onNewChat={handleNewChat}
              onSelectChat={chatStore.setActiveSession}
              onRenameChat={chatStore.updateSessionTitle}
              onDeleteChat={chatStore.deleteSession}
              onTogglePin={chatStore.togglePin}
              onOpenSettings={() => {
                setSettingsSection("models");
                setSettingsOpen(true);
              }}
            />

            <main className="relative flex-1 overflow-hidden">
              {chatViewEl}
            </main>

            {(previewFile || previewClosing) && (
              <div className={`relative border-l border-aether-border/30 ${previewClosing ? "slide-out-right" : "slide-in-right"}`} style={{ width: previewWidth, minWidth: 300, maxWidth: "70vw" }}>
                <FilePreviewPanel
                  file={previewFile!}
                  savingSkill={savingPreviewSkill}
                  skillSaved={previewSkillSaved}
                  onClose={() => {
                    setPreviewClosing(true);
                    setTimeout(() => { setPreviewFile(null); setPreviewClosing(false); setPreviewSkillSaved(false); }, 200);
                  }}
                  onResize={setPreviewWidth}
                  onSaveSkill={handleSavePreviewSkill}
                  onSendSuggestion={handlePreviewSuggestion}
                  onManageSkills={() => {
                    setSettingsSection("skills");
                    setSettingsOpen(true);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
