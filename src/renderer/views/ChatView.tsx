import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Attachment, ChatMessage, ProviderConfig } from "../services/aether-backend/types";
import { ThinkingBlock } from "../components/ThinkingBlock";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { SearchSourcesCard } from "../components/SearchSourcesCard";
import { Skill, useSkillStore } from "../store/skillStore";
import { useChatStore } from "../store/chatStore";
import { SKILL_CREATOR_TAG, VISION_ANALYZE_TAG, extractMermaidDiagrams, hasMermaidDiagrams, removeMermaidBlocks } from "../services/aether-backend";
import type { SkillDraft } from "../services/aether-backend/types";
import { McpServer } from "../store/mcpStore";
import { normalizeMarkdown } from "../lib/markdown";
import { StreamingText } from "../components/StreamingText";
import { markdownComponents } from "../components/MarkdownComponents";
import { AttachmentCard } from "../components/AttachmentCard";
import type { FilePreviewData, FilePreviewType } from "../lib/fileTypes";

type ChatViewProps = {
  messages: ChatMessage[];
  providers: ProviderConfig[];
  activeProviderId: string;
  selectedModelId: string;
  busy: boolean;
  webSearchEnabled: boolean;
  streamingMessageId?: string;
  streamPhase?: "idle" | "searching" | "reading" | "streaming" | "complete";
  activeSkills: Skill[];
  openSkillCreatorSignal: number;
  mcpServers: McpServer[];
  onSend: (text: string, attachments?: Attachment[], thinkingConfig?: { enabled: boolean; effort?: string }) => Promise<void>;
  onSelectProvider: (providerId: string) => void;
  onSelectModel: (modelId: string) => void;
  onOpenProviderSettings: () => void;
  onToggleWebSearch: () => void;
  onToggleSkill: (skill: Skill) => void;
  onCreateSkill: (skill: Omit<Skill, "id" | "createdAt">) => void;
  onGenerateSkillDraft: (request: string) => Promise<SkillDraft | null>;
  onSaveSkillDraft: (messageId: string, draft: SkillDraft) => void;
  onEditMessage?: (messageId: string, newText: string) => void;
  onRetryMessage?: (messageId: string) => void;
  onFilePreview?: (data: { code: string; renderedHtml: string; name: string; mimeType?: string }) => void;
  onVisionAnalyze?: (attachments: Attachment[], prompt?: string) => Promise<string | null>;
};

const QUICK_ACTIONS = [
  { label: "Plan my day", icon: "\uD83D\uDCC5", prompt: "Help me plan my day with a prioritized task list." },
  { label: "Draft an email", icon: "\u2709\uFE0F", prompt: "Draft a professional follow-up email for me." },
  { label: "Summarize text", icon: "\uD83D\uDCDD", prompt: "I'll paste text below. Summarize it clearly and briefly." },
  { label: "Research topic", icon: "\uD83D\uDD0D", prompt: "Research this topic and give me key insights: " }
];

function SkillCreatorPanel({
  onSave,
  onClose,
  onGenerate
}: {
  onSave: (skill: Omit<Skill, "id" | "createdAt">) => void;
  onClose: () => void;
  onGenerate: (request: string) => Promise<SkillDraft | null>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [icon, setIcon] = useState("SK");
  const [aiRequest, setAiRequest] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const handleSave = () => {
    if (!name.trim() || !description.trim() || !systemPrompt.trim()) return;
    onSave({
      name: name.trim().toLowerCase().replace(/\s+/g, "-"),
      description: description.trim(),
      systemPrompt: systemPrompt.trim(),
      icon: icon.trim().toUpperCase().slice(0, 2) || "SK"
    });
    onClose();
  };

  const handleGenerate = async () => {
    if (!aiRequest.trim() || aiBusy) return;
    setAiBusy(true);
    try {
      const draft = await onGenerate(aiRequest);
      if (!draft) return;
      setName(draft.name);
      setDescription(draft.description);
      setSystemPrompt(draft.systemPrompt);
      setIcon((draft.icon || "SK").toUpperCase().slice(0, 2));
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="slide-up mb-3 rounded-xl border border-aether-purple/40 bg-aether-panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-semibold text-aether-purple">Create Skill</p>
        <button onClick={onClose} className="text-aether-muted hover:text-aether-text" title="Close creator">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div className="mb-3 rounded-lg border border-aether-border/40 bg-aether-panel p-3">
        <p className="mb-2 text-xs uppercase tracking-widest text-aether-muted">Generate with AI</p>
        <div className="flex gap-2">
          <input
            value={aiRequest}
            onChange={(e) => setAiRequest(e.target.value)}
            placeholder="Describe the skill to generate"
            className="flex-1 rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
          />
          <button
            onClick={() => void handleGenerate()}
            disabled={!aiRequest.trim() || aiBusy}
            className="rounded-lg border border-aether-border/40 px-3 py-2 text-xs text-aether-muted hover:border-aether-purple/60 hover:text-aether-text disabled:opacity-50"
          >
            {aiBusy ? "Generating..." : "Generate"}
          </button>
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex gap-2">
          <input value={icon} onChange={(e) => setIcon(e.target.value)} className="w-14 rounded-lg border border-aether-border/40 bg-aether-bg px-2 py-2 text-center outline-none focus:border-aether-purple" maxLength={2} />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Skill name (e.g. researcher)" className="flex-1 rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 outline-none focus:border-aether-purple" />
        </div>
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description" className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 outline-none focus:border-aether-purple" />
        <textarea value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} rows={4} placeholder="System prompt instructions" className="w-full resize-none rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 font-mono text-xs outline-none focus:border-aether-purple" />
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="rounded-lg border border-aether-border/40 px-3 py-1.5 text-aether-muted hover:text-aether-text">Cancel</button>
          <button onClick={handleSave} className="rounded-lg bg-aether-purple px-3 py-1.5 text-white hover:bg-aether-purpleDeep">Save Skill</button>
        </div>
      </div>
    </div>
  );
}

type MessageAction = "copy" | "edit" | "retry";

const msgActionIcons: Record<MessageAction, ReactNode> = {
  copy: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
  ),
  edit: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
  ),
  retry: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
  ),
};

function MessageActions({
  isUser,
  onCopy,
  onEdit,
  onRetry,
}: {
  isUser: boolean;
  onCopy: () => void;
  onEdit?: () => void;
  onRetry: () => void;
}) {
  const actions: MessageAction[] = isUser ? ["copy", "edit", "retry"] : ["copy", "retry"];
  return (
    <div className="flex items-center gap-0.5">
      {actions.map((action) => (
        <button
          key={action}
          onClick={action === "copy" ? onCopy : action === "edit" ? onEdit : onRetry}
          className="grid h-6 w-6 place-items-center rounded text-aether-muted/40 transition hover:bg-aether-panelSoft hover:text-aether-text/80"
          title={action === "copy" ? "Copy" : action === "edit" ? "Edit" : "Retry"}
        >
          {msgActionIcons[action]}
        </button>
      ))}
    </div>
  );
}

function MessageBubble({
  message,
  isStreaming,
  onSaveSkillDraft,
  onEditMessage,
  onRetryMessage,
  onFilePreview,
  onMarkLine,
}: {
  message: ChatMessage;
  isStreaming?: boolean;
  onSaveSkillDraft: (messageId: string, draft: SkillDraft) => void;
  onEditMessage?: (messageId: string, newText: string) => void;
  onRetryMessage?: (messageId: string) => void;
  onFilePreview?: (data: { code: string; renderedHtml: string; name: string; mimeType?: string }) => void;
  onMarkLine?: (data: { lineNumber: number; code: string; language: string }) => void;
}) {
  const isUser = message.role === "user";
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.content);
  const editRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing && editRef.current) {
      editRef.current.focus();
      editRef.current.setSelectionRange(editText.length, editText.length);
    }
  }, [isEditing, editText.length]);

  const mermaidDiagrams = useMemo(() => {
    if (!hasMermaidDiagrams(message.content)) return null;
    return extractMermaidDiagrams(message.content);
  }, [message.content]);

  const contentWithoutMermaid = useMemo(() => {
    if (!mermaidDiagrams) return message.content;
    return removeMermaidBlocks(message.content);
  }, [message.content, mermaidDiagrams]);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
  };

  const handleEditStart = () => {
    setEditText(message.content);
    setIsEditing(true);
  };

  const handleEditSubmit = () => {
    if (!editText.trim()) return;
    setIsEditing(false);
    onEditMessage?.(message.id, editText);
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setEditText(message.content);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleEditSubmit();
    }
    if (e.key === "Escape") {
      handleEditCancel();
    }
  };

  const handleRetry = () => {
    onRetryMessage?.(message.id);
  };

  return (
    <article className={`msg-enter group ${isUser ? "flex flex-row-reverse" : "flex flex-col"}`}>
      {!isUser && (
        <div className={`flex items-start gap-2 ${isStreaming ? "order-first" : "order-last mt-2"}`}>
          <div
            className={`grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gradient-to-br from-aether-purple to-aether-purpleDeep text-[10px] font-bold text-white select-none cursor-default transition-all duration-500 ${
              isStreaming ? "animate-avatar-blink" : ""
            }`}
          >
            A
          </div>
        </div>
      )}

        <div
          className={`min-w-0 flex flex-col gap-1 ${
            isUser ? "max-w-[78%] items-end self-end" : "items-start"
          }`}
        >
          {!isUser && message.thinkingPhases && message.thinkingPhases.length > 0 ? (
            message.thinkingPhases.map((phase, i) => (
              <ThinkingBlock
                key={i}
                thinking={phase.content}
                timelines={[]}
                searchSources={i === message.thinkingPhases!.length - 1 ? message.searchSources : undefined}
                searchQuery={i === message.thinkingPhases!.length - 1 ? message.searchQuery : undefined}
                isStreaming={isStreaming && i === message.thinkingPhases!.length - 1 && phase.status === "thinking"}
                durationMs={phase.endTime ? phase.endTime - phase.startTime : undefined}
                status={phase.status === "done" ? "done" : "thinking"}
              />
            ))
          ) : !isUser && (message.thinking || (message.timelines && message.timelines.length > 0) || (message.searchSources && message.searchSources.length > 0)) ? (
            <ThinkingBlock
              thinking={message.thinking}
              timelines={message.timelines || []}
              searchSources={message.searchSources}
              searchQuery={message.searchQuery}
              isStreaming={isStreaming}
              durationMs={message.thinkingDurationMs}
              status={message.thinkingStatus || "done"}
            />
          ) : null}
          <div
          className={`select-text px-4 py-3 text-sm leading-7 ${
            isUser
              ? "max-w-fit rounded-2xl rounded-tr-sm bg-aether-purple text-white break-words"
              : "w-full break-words text-aether-text/95"
          }`}
        >
          {isUser ? (
            isEditing ? (
              <div className="flex flex-col gap-2">
                <textarea
                  ref={editRef}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={handleEditKeyDown}
                  className="w-full resize-none rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                  rows={3}
                />
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-aether-muted/50">Press Enter to save &middot; Esc to cancel</span>
                  <div className="flex gap-1">
                    <button
                      onClick={handleEditCancel}
                      className="rounded-md px-2 py-1 text-[10px] text-aether-muted transition hover:text-aether-text"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleEditSubmit}
                      disabled={!editText.trim()}
                      className="rounded-md bg-aether-purple px-2 py-1 text-[10px] text-white transition hover:bg-aether-purpleDeep disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-none break-words">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {normalizeMarkdown(message.content)}
                </ReactMarkdown>
              </div>
            )
          ) : isStreaming ? (
            <StreamingText content={message.content} />
          ) : (
            <div className="w-full">
              <div className="w-full max-w-none break-words">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {normalizeMarkdown(contentWithoutMermaid)}
                </ReactMarkdown>
              </div>
              {(() => {
                const blocks: { lang: string; code: string; title?: string }[] = [];
                const codeRe = /```(\w+)?\n([\s\S]*?)```/g;
                let m;
                while ((m = codeRe.exec(message.content)) !== null) {
                  const lang = m[1] || "text";
                  if (lang === "mermaid") continue;
                  blocks.push({ lang, code: m[2].trim() });
                }
                const diagramBlocks = mermaidDiagrams || [];
                const allBlocks = [...blocks, ...diagramBlocks.map((d) => ({ lang: "mermaid", code: d.code, title: d.title }))];
                if (allBlocks.length === 0) return null;
                const titleCounts: Record<string, number> = {};
                return (
                  <div className="mt-3 flex flex-col gap-2">
                    {allBlocks.map((block, i) => {
                      const extMap: Record<string, string> = { javascript: "js", typescript: "ts", python: "py", html: "html", css: "css", json: "json", markdown: "md", mermaid: "mmd", bash: "sh", mmd: "mmd" };
                      const ext = extMap[block.lang] || block.lang;
                      const prefix = block.lang === "mermaid" ? "diagram" : "code";
                      const name = `${prefix}_${i + 1}.${ext}`;
                      const rawTitle = block.title;
                      const isAutoTitle = !rawTitle || ["Flowchart", "Sequence Diagram", "Class Diagram", "State Diagram", "ER Diagram", "Gantt Chart", "Pie Chart", "Git Graph", "User Journey", "Quadrant Chart", "Requirements Diagram", "Block Diagram", "Mindmap", "Timeline", "ZenUML", "Sankey Diagram", "XY Chart", "Diagram"].includes(rawTitle);
                      let displayName: string;
                      if (isAutoTitle) {
                        displayName = name;
                      } else {
                        titleCounts[rawTitle] = (titleCounts[rawTitle] || 0) + 1;
                        const suffix = titleCounts[rawTitle] > 1 ? `_${titleCounts[rawTitle]}` : "";
                        displayName = rawTitle + suffix;
                      }
                      return (
                        <AttachmentCard
                          key={i}
                          name={displayName}
                          onClick={() => onFilePreview?.({ code: block.code, renderedHtml: "", name: displayName, mimeType: ext === "mmd" ? "text/vnd.mermaid" : "text/plain" })}
                          onDownload={(fmt) => {
                            const blob = new Blob([block.code], { type: "text/plain" });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = fmt ? `${(displayName).replace(/\.\w+$/, "")}.${fmt}` : displayName;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                        />
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {message.attachments.map((att, i) => (
                <span key={i} className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${isUser ? "bg-white/15 text-white/90" : "bg-aether-panelSoft/80 text-aether-text/80 ring-1 ring-aether-border/20"}`}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  {att.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {!isEditing && (
          <div className={`flex items-center gap-1.5 ${isUser ? "opacity-0 group-hover:opacity-100" : "mt-1"} transition-opacity`}>
            <MessageActions
              isUser={isUser}
              onCopy={handleCopy}
              onEdit={isUser ? handleEditStart : undefined}
              onRetry={handleRetry}
            />
          </div>
        )}

        {message.skillDraft && (
          <div className="mt-1 w-full max-w-[420px] rounded-xl border border-aether-purple/40 bg-aether-panel p-3">
            {message.skillDraftSaved ? (
              <p className="flex items-center gap-1.5 text-xs text-green-300">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                Skill saved: {message.skillDraft.name}
              </p>
            ) : (
              <>
                <p className="mb-1 text-[10px] uppercase tracking-widest text-aether-purple">New skill ready</p>
                <p className="text-sm font-medium text-aether-text">{message.skillDraft.icon} {message.skillDraft.name}</p>
                <p className="mb-2 mt-0.5 text-xs text-aether-muted">{message.skillDraft.description}</p>
                <button
                  onClick={() => onSaveSkillDraft(message.id, message.skillDraft!)}
                  className="rounded-lg bg-aether-purple px-3 py-1.5 text-xs text-white hover:bg-aether-purpleDeep"
                >
                  Save skill
                </button>
              </>
            )}
          </div>
        )}

        {message.searchQuery && (
          <div className="mt-1 flex items-center gap-1.5 rounded-md border border-aether-border/40 px-2 py-1 text-[11px] text-aether-muted">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            Searched the web{message.searchQuery ? `: ${message.searchQuery}` : ""}
          </div>
        )}

        {message.citations && message.citations.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1 px-1">
            {message.citations.map((cite, i) => (
              <a key={i} href={cite.url} target="_blank" rel="noreferrer" className="rounded-md border border-aether-border/40 px-2 py-0.5 text-[10px] text-aether-muted hover:text-aether-purple transition">
                [{i + 1}] {cite.title.slice(0, 28)}
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function ToolButton({
  children,
  title,
  onClick,
  active = false
}: {
  children: ReactNode;
  title?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs transition ${
        active
          ? "border-aether-purple/70 bg-aether-purple/20 text-aether-purple"
          : "border-aether-border/40 text-aether-muted hover:border-aether-purple/50 hover:text-aether-text"
      }`}
    >
      {children}
    </button>
  );
}

export function ChatView({
  messages,
  providers,
  activeProviderId,
  selectedModelId,
  busy,
  webSearchEnabled,
  streamPhase,
  streamingMessageId,
  activeSkills,
  openSkillCreatorSignal,
  mcpServers,
  onSend,
  onSelectProvider,
  onSelectModel,
  onOpenProviderSettings,
  onToggleWebSearch,
  onToggleSkill,
  onCreateSkill,
  onGenerateSkillDraft,
  onSaveSkillDraft,
  onEditMessage,
  onRetryMessage,
  onFilePreview,
  onVisionAnalyze
}: ChatViewProps) {
  const { skills } = useSkillStore();
  const chatStore = useChatStore();
  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [showSkillCreator, setShowSkillCreator] = useState(false);
  const [showUnifiedMenu, setShowUnifiedMenu] = useState(false);
  const [showSkillPicker, setShowSkillPicker] = useState(false);
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [thinkingEnabled, setThinkingEnabled] = useState(false);
  const [reasoningEffort, setReasoningEffort] = useState<string>("medium");
  const [showProviderMenu, setShowProviderMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showConfigMenu, setShowConfigMenu] = useState(false);
  const [queuedMessages, setQueuedMessages] = useState<string[]>([]);
  const [zoomLevel, setZoomLevel] = useState(() => {
    try { return Math.min(200, Math.max(50, Number(localStorage.getItem("aether.zoom")) || 100)); } catch { return 100; }
  });
  useEffect(() => {
    const handleZoom = (e: globalThis.KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey) return;
      if (e.code === "Equal" || e.code === "NumpadAdd") {
        e.preventDefault();
        setZoomLevel((prev) => {
          const next = Math.min(200, Math.max(50, prev + 10));
          localStorage.setItem("aether.zoom", String(next));
          return next;
        });
        return;
      }
      if (e.code === "Minus" || e.code === "NumpadSubtract") {
        e.preventDefault();
        setZoomLevel((prev) => {
          const next = Math.min(200, Math.max(50, prev - 10));
          localStorage.setItem("aether.zoom", String(next));
          return next;
        });
        return;
      }
      if (e.code === "Digit0" || e.code === "Numpad0") {
        e.preventDefault();
        setZoomLevel(100);
        localStorage.setItem("aether.zoom", "100");
      }
    };
    window.addEventListener("keydown", handleZoom, { capture: true });
    return () => window.removeEventListener("keydown", handleZoom, { capture: true });
  }, []);
  const abortRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuContainerRef = useRef<HTMLFormElement>(null);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === activeProviderId) ?? providers[0],
    [providers, activeProviderId]
  );

  const activeSkillIds = useMemo(() => new Set(activeSkills.map((s) => s.id)), [activeSkills]);

  const hasMessages = messages.filter((m) => m.role !== "system").length > 0;
  const displayMessages = useMemo(() => messages.filter((m) => m.role !== "system"), [messages]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevFirstIdRef = useRef(displayMessages[0]?.id);
  const prevLenRef = useRef(displayMessages.length);
  const firstMount = useRef(true);
  const isNearBottomRef = useRef(true);
  const userScrolledUpRef = useRef(false);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const updateScroll = (behavior: ScrollBehavior) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.style.overflowAnchor = "none";
    messagesEndRef.current?.scrollIntoView({ behavior, block: "nearest" });
  };

  useLayoutEffect(() => {
    if (firstMount.current) {
      firstMount.current = false;
      prevFirstIdRef.current = displayMessages[0]?.id;
      prevLenRef.current = displayMessages.length;
      updateScroll("instant");
      return;
    }
    const len = displayMessages.length;
    const prevLen = prevLenRef.current;
    prevLenRef.current = len;
    const firstId = displayMessages[0]?.id;
    const chatSwitched = firstId !== prevFirstIdRef.current;
    prevFirstIdRef.current = firstId;
    if (chatSwitched) {
      userScrolledUpRef.current = false;
      updateScroll("instant");
      requestAnimationFrame(() => updateScroll("instant"));
    } else if (len > prevLen && !userScrolledUpRef.current) {
      const el = scrollContainerRef.current;
      if (el) {
        isNearBottomRef.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 120;
      }
      if (isNearBottomRef.current) {
        updateScroll("smooth");
      }
    }
  }, [displayMessages]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    let prevScrollTop = el.scrollTop;
    const onScroll = () => {
      const nowAtBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 120;
      if (el.scrollTop < prevScrollTop) {
        userScrolledUpRef.current = true;
      } else if (nowAtBottom) {
        userScrolledUpRef.current = false;
      }
      prevScrollTop = el.scrollTop;
      isNearBottomRef.current = nowAtBottom;
      setIsNearBottom(nowAtBottom);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const streamingContent = useMemo(() => {
    if (!streamingMessageId) return "";
    return messages.find((m) => m.id === streamingMessageId)?.content ?? "";
  }, [messages, streamingMessageId]);

  useEffect(() => {
    if (streamingContent && !userScrolledUpRef.current) {
      const el = scrollContainerRef.current;
      if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }, [streamingContent]);

  const streamingThinking = useMemo(() => {
    if (!streamingMessageId) return "";
    return messages.find((m) => m.id === streamingMessageId)?.thinking ?? "";
  }, [messages, streamingMessageId]);

  const scrollToBottom = useCallback(() => {
    if (!isNearBottomRef.current || userScrolledUpRef.current) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [streamingContent.length, streamingThinking.length, scrollToBottom]);

  useEffect(() => {
    if (openSkillCreatorSignal > 0) {
      setShowSkillCreator(true);
    }
  }, [openSkillCreatorSignal]);

  useEffect(() => {
    const text = chatStore.pendingInput;
    if (text) {
      setInput((prev) => prev ? prev + "\n" + text : text);
      chatStore.setPendingInput(null);
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [chatStore.pendingInput]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.removeProperty("height");
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const processQueue = useRef<() => Promise<void>>(async () => {});
  processQueue.current = async () => {
    if (busy || queuedMessages.length === 0 || abortRef.current) return;
    const next = queuedMessages[0];
    setQueuedMessages((prev) => prev.slice(1));
    const thinkingConfig = thinkingEnabled ? { enabled: true, effort: reasoningEffort } : { enabled: false };
    await onSend(next, undefined, thinkingConfig);
  };

  useEffect(() => {
    if (!busy && queuedMessages.length > 0 && !abortRef.current) {
      const timer = setTimeout(() => void processQueue.current(), 50);
      return () => clearTimeout(timer);
    }
  }, [busy, queuedMessages]);

  useEffect(() => {
    const match = input.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
    if (match) {
      setShowSlashMenu(true);
      setSlashQuery(match[1].toLowerCase());
    } else {
      setShowSlashMenu(false);
      setSlashQuery("");
    }
  }, [input]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setShowUnifiedMenu(false);
        setShowSkillPicker(false);
        setShowSlashMenu(false);
        setShowConfigMenu(false);
        setShowProviderMenu(false);
        setShowModelMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const slashSkills = useMemo(
    () => skills.filter((s) => s.name.toLowerCase().includes(slashQuery)),
    [skills, slashQuery]
  );
  const slashMcpServers = useMemo(
    () => mcpServers.filter((s) => s.enabled && s.name.toLowerCase().includes(slashQuery)),
    [mcpServers, slashQuery]
  );

  const replaceSlashToken = (replacement: string) => {
    setInput((prev) => prev.replace(/(^|\s)\/([a-zA-Z0-9_-]*)$/, (_full, lead: string) => `${lead}${replacement}`));
    setShowSlashMenu(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleSlashSelectSkill = (skill: Skill) => {
    onToggleSkill(skill);
    replaceSlashToken("");
  };

  const handleSlashSelectSkillCreator = () => {
    replaceSlashToken(`${SKILL_CREATOR_TAG} `);
  };

  const handleSlashSelectVision = () => {
    replaceSlashToken(`${VISION_ANALYZE_TAG} `);
  };

  const handleSlashSelectMcp = (server: McpServer) => {
    replaceSlashToken(`/mcp:${server.name} `);
  };

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    let text = input.trim();
    if (!text && pendingAttachments.length === 0) return;
    setInput("");
    setShowSlashMenu(false);
    if (busy) {
      setQueuedMessages((prev) => [...prev, text]);
      return;
    }
    setQueuedMessages([]);

    const isVisionCommand = text.startsWith(VISION_ANALYZE_TAG);
    if (isVisionCommand) {
      text = text.replace(VISION_ANALYZE_TAG, "").trim();
      if (onVisionAnalyze && pendingAttachments.length > 0) {
        const result = await onVisionAnalyze(pendingAttachments, text || undefined);
        if (result) {
          await onSend(result, undefined, undefined);
        }
      } else if (onVisionAnalyze && text) {
        const result = await onVisionAnalyze([], text);
        if (result) {
          await onSend(result, undefined, undefined);
        }
      }
      setPendingAttachments([]);
      return;
    }

    setPendingAttachments([]);
    const thinkingConfig = thinkingEnabled ? { enabled: true, effort: reasoningEffort } : { enabled: false };
    await onSend(text, pendingAttachments.length > 0 ? pendingAttachments : undefined, thinkingConfig);
  };

  const handleSendQueued = (text: string) => {
    handleStop();
    setTimeout(() => {
      abortRef.current = false;
      setInput(text);
      requestAnimationFrame(() => {
        const form = menuContainerRef.current;
        if (form) form.requestSubmit();
      });
    }, 100);
  };

  const handleStop = () => {
    abortRef.current = true;
    setQueuedMessages([]);
    window.aether.stopStreaming?.();
  };

  const handleMarkLine = (data: { lineNumber: number; code: string; language: string }) => {
    setInput((prev) => {
      const ref = `Regarding \`${data.language}\` line ${data.lineNumber}:\n\`\`\`${data.language}\n${data.code}\n\`\`\`\n\n`;
      return prev ? prev + "\n" + ref : ref;
    });
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !showSlashMenu) {
      event.preventDefault();
      void submit();
    }
    if (event.key === "Escape" && showSlashMenu) {
      setShowSlashMenu(false);
    }
  };

  const handleAttach = async () => {
    const paths = await window.aether.pickFiles();
    for (const filePath of paths) {
      const result = await window.aether.readFile(filePath);
      setPendingAttachments((prev) => [...prev, result]);
    }
    setShowUnifiedMenu(false);
  };

  const removeAttachment = (index: number) => {
    setPendingAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <section className="flex h-full flex-col select-none">
      {!hasMessages && (
        <div className="fade-in flex flex-1 flex-col items-center justify-center pb-16 text-center">
          <div className="mb-5 h-20 w-20 overflow-hidden rounded-[20px] bg-gradient-to-br from-aether-purple/20 to-aether-purpleDeep/10 p-3 ring-1 ring-aether-purple/20">
            <img src="/logo.png" alt="Aether" className="h-full w-full object-contain drop-shadow-[0_0_12px_rgba(139,92,246,0.3)]" />
          </div>
          <h1 className="bg-gradient-to-r from-aether-text via-aether-text to-aether-purple/70 bg-clip-text text-4xl font-semibold tracking-tight text-transparent">
            Welcome to Aether
          </h1>
          <p className="mt-2 text-lg text-aether-muted/80">What should we build today?</p>
          <div className="mt-8 flex max-w-[680px] flex-wrap justify-center gap-3">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                onClick={() => void onSend(action.prompt)}
                className="group relative flex items-center gap-2.5 rounded-xl border border-aether-border/40 bg-aether-panel/80 px-5 py-3 text-sm text-aether-muted backdrop-blur-sm transition hover:border-aether-purple/50 hover:bg-aether-panel/80 hover:text-aether-text hover:shadow-[0_0_20px_rgba(139,92,246,0.1)]"
              >
                <span className="text-base">{action.icon}</span>
                <span>{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {hasMessages && (
        <>
          <div ref={scrollContainerRef} className="custom-scroll flex flex-1 flex-col overflow-auto overflow-x-hidden bg-aether-bg" style={{ zoom: `${zoomLevel}%` } as React.CSSProperties}>
            <div className="mx-auto flex w-full max-w-[680px] flex-col gap-4 px-2 pt-4">
              {displayMessages.map((message) => (
                <MessageBubble key={message.id} message={message} isStreaming={message.id === streamingMessageId} onSaveSkillDraft={onSaveSkillDraft} onEditMessage={onEditMessage} onRetryMessage={onRetryMessage} onFilePreview={onFilePreview} onMarkLine={handleMarkLine} />
              ))}
            </div>
            <div ref={messagesEndRef} />
          </div>
          {!isNearBottom && (
            <button
              onClick={() => { const el = scrollContainerRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }}
              className="slideUpIn pointer-events-auto fixed bottom-28 left-1/2 z-30 -translate-x-1/2 rounded-full border border-aether-border/40 bg-aether-panel/90 px-4 py-2 text-xs text-aether-muted shadow-glow backdrop-blur-sm transition hover:text-aether-text hover:shadow-[0_0_20px_rgba(139,92,246,0.15)] flex items-center gap-2"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
              Scroll to bottom
            </button>
          )}
        </>
      )}

      <div className="mt-auto pt-3">
        {queuedMessages.length > 0 && (
          <div className="mx-auto mb-2 w-full max-w-[680px] slide-up px-1">
            {queuedMessages.map((q, i) => (
              <div key={i} className="mb-1 flex items-center gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/5 px-3 py-2 text-xs text-yellow-400/80">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                <span className="truncate">{q}</span>
                <button
                  onClick={() => handleSendQueued(q)}
                  className="ml-auto shrink-0 rounded bg-aether-purple/20 px-2 py-0.5 text-aether-purple transition hover:bg-aether-purple/35"
                >
                  Send now
                </button>
              </div>
            ))}
          </div>
        )}

        {activeSkills.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5 px-1">
            {activeSkills.map((skill) => (
              <button
                key={skill.id}
                onClick={() => onToggleSkill(skill)}
                className="flex items-center gap-1 rounded-full border border-aether-purple/60 bg-aether-purple/10 px-2.5 py-0.5 text-xs text-aether-purple transition hover:border-red-500/40 hover:bg-red-500/20 hover:text-red-300"
                title="Remove skill"
              >
                {skill.icon} {skill.name}
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            ))}
          </div>
        )}

        <div className="relative mx-auto w-full max-w-[680px]">
          {pendingAttachments.length > 0 && (
            <div className="mb-1 flex flex-wrap gap-1.5 pl-1">
              {pendingAttachments.map((att, i) => (
                <div key={i} className="flex items-center gap-1 rounded bg-aether-panelSoft/60 px-1.5 py-0.5 text-[11px] text-aether-muted/70">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  <span className="truncate max-w-[120px]">{att.name}</span>
                  <button onClick={() => removeAttachment(i)} className="text-aether-muted/40 hover:text-red-300" title="Remove">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submit} ref={menuContainerRef}>
            {showSkillCreator && (
              <SkillCreatorPanel
                onSave={(skill) => {
                  onCreateSkill(skill);
                  setShowSkillCreator(false);
                }}
                onClose={() => setShowSkillCreator(false)}
                onGenerate={onGenerateSkillDraft}
              />
            )}

            <div className="rounded-2xl border border-aether-border/40 bg-aether-panel transition focus-within:border-aether-purple/50">
            {showSlashMenu && (
              <div className="mx-3 mt-2 rounded-xl border border-aether-border/40 bg-aether-panel shadow-glow">
                <div className="border-b border-aether-border/40 px-3 py-2 text-[10px] uppercase tracking-widest text-aether-muted">Slash commands</div>
                <button
                  type="button"
                  onClick={handleSlashSelectSkillCreator}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft"
                >
                  <span className="font-mono text-xs text-aether-purple">/skill-creator</span>
                  <span className="text-xs text-aether-muted">Create a new skill through chat</span>
                </button>

                <button
                  type="button"
                  onClick={handleSlashSelectVision}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  <span className="font-mono text-xs text-aether-purple">/vision</span>
                  <span className="text-xs text-aether-muted">Analyze images with vision model</span>
                </button>

                {slashSkills.slice(0, 6).map((skill) => (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => handleSlashSelectSkill(skill)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft"
                  >
                    <span>{skill.icon}</span>
                    <span className="font-mono text-xs text-aether-purple">/skill:{skill.name}</span>
                    <span className="text-xs text-aether-muted">{skill.description}</span>
                  </button>
                ))}

                {slashMcpServers.slice(0, 6).map((server) => (
                  <button
                    key={server.id}
                    type="button"
                    onClick={() => handleSlashSelectMcp(server)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                    <span className="font-mono text-xs text-aether-purple">/mcp:{server.name}</span>
                    <span className="text-xs text-aether-muted">{server.url}</span>
                  </button>
                ))}

                {slashSkills.length === 0 && slashMcpServers.length === 0 && (
                  <p className="px-3 py-2 text-xs text-aether-muted">No matching slash commands.</p>
                )}
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onClick={() => {
                setShowUnifiedMenu(false);
                setShowSkillPicker(false);
                setShowConfigMenu(false);
                setShowProviderMenu(false);
                setShowModelMenu(false);
              }}
              placeholder="Ask Aether anything"
              rows={1}
              className="max-h-[160px] w-full resize-none overflow-auto bg-transparent px-4 pb-1 pt-3 text-sm leading-6 outline-none"
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.removeProperty("height");
                el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
              }}
            />

            <div className="flex items-center gap-1 px-3 pb-2.5 pt-1">
                <div className="relative">
                  <ToolButton onClick={() => setShowUnifiedMenu((v) => !v)} title="Actions" active={showUnifiedMenu}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  </ToolButton>
                  {showUnifiedMenu && (
                    <div className="absolute bottom-full left-0 z-50 mb-1 w-56 rounded-xl border border-aether-border/40 bg-aether-panel shadow-glow">
                      <button onClick={() => void handleAttach()} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                        Attach files
                      </button>
                      {pendingAttachments.some((a) => a.mimeType.startsWith("image/")) && (
                        <button
                          onClick={async () => {
                            setShowUnifiedMenu(false);
                            if (onVisionAnalyze) {
                              const result = await onVisionAnalyze(pendingAttachments.filter((a) => a.mimeType.startsWith("image/")));
                              if (result) {
                                await onSend(result, undefined, undefined);
                              }
                            }
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                          Analyze with Vision
                        </button>
                      )}
                      <button onClick={() => { setShowSkillPicker(true); setShowUnifiedMenu(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-aether-text/90 hover:bg-aether-panelSoft">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        Skills ({activeSkills.length})
                      </button>
                      <button onClick={() => { setShowSkillCreator(true); setShowUnifiedMenu(false); }} className="flex w-full items-center gap-2 border-t border-aether-border/40 px-3 py-2 text-left text-sm text-aether-muted hover:bg-aether-panelSoft">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Create skill with AI
                      </button>
                    </div>
                  )}
                  {showSkillPicker && (
                    <div className="absolute bottom-full left-0 z-50 mb-1 w-56 rounded-xl border border-aether-border/40 bg-aether-panel shadow-glow max-h-60 overflow-auto">
                      <div className="border-b border-aether-border/40 px-3 py-2 text-[10px] uppercase tracking-widest text-aether-muted">Choose skills</div>
                      {skills.map((skill) => (
                        <button
                          key={skill.id}
                          onClick={() => {
                            onToggleSkill(skill);
                            setShowSkillPicker(false);
                          }}
                          className={`flex w-full items-center gap-2 px-3 py-2 text-sm transition hover:bg-aether-panelSoft ${activeSkillIds.has(skill.id) ? "text-aether-purple" : "text-aether-text/80"}`}
                        >
                          <span>{skill.icon}</span>
                          <span>{skill.name}</span>
                          {activeSkillIds.has(skill.id) && <span className="ml-auto text-aether-purple">On</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex-1" />
                <div className="relative">
                  <button
                    onClick={() => setShowConfigMenu((v) => !v)}
                    className="rounded-lg border border-aether-border/40 bg-aether-panel px-2 py-1 text-[11px] text-aether-muted outline-none transition hover:border-aether-purple/50 flex items-center gap-1"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                    Config
                  </button>
                  {showConfigMenu && (
                    <div className="absolute bottom-full right-0 z-50 mb-1 w-56 rounded-xl border border-aether-border/40 bg-aether-panel shadow-glow">
                      <div className="flex items-center justify-between border-b border-aether-border/20 px-3 py-2 text-xs">
                        <span className="text-aether-muted">Provider</span>
                        <div className="relative">
                          <button
                            onClick={() => { setShowProviderMenu((v) => { if (!v) setShowModelMenu(false); return !v; }); }}
                            className="text-aether-text/90 hover:text-aether-purple transition-colors"
                          >
                            {activeProvider?.label ?? "Select"}
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-1 inline align-[-1px]"><polyline points="6 9 12 15 18 9"/></svg>
                          </button>
                          {showProviderMenu && (
                            <div className="absolute left-0 z-[60] top-0 -translate-x-full -translate-y-2 w-44 max-h-36 overflow-y-auto rounded-xl border border-aether-border/40 bg-aether-panel shadow-glow custom-scroll">
                              {providers.map((p) => (
                                <button
                                  key={p.id}
                                  onClick={() => { onSelectProvider(p.id); setShowProviderMenu(false); }}
                                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition hover:bg-aether-panelSoft ${p.id === activeProviderId ? "text-aether-purple" : "text-aether-text/80"}`}
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-b border-aether-border/20 px-3 py-2 text-xs">
                        <span className="text-aether-muted">Model</span>
                        <div className="relative">
                          <button
                            onClick={() => { setShowModelMenu((v) => { if (!v) setShowProviderMenu(false); return !v; }); }}
                            className="text-aether-text/70 hover:text-aether-purple transition-colors truncate max-w-[160px]"
                          >
                            {selectedModelId || "Select"}
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-1 inline align-[-1px] shrink-0"><polyline points="6 9 12 15 18 9"/></svg>
                          </button>
                          {showModelMenu && (
                            <div className="absolute left-0 z-[60] top-0 -translate-x-full -translate-y-2 w-48 max-h-36 overflow-y-auto rounded-xl border border-aether-border/40 bg-aether-panel shadow-glow custom-scroll">
                              {activeProvider?.models.map((m) => (
                                <button
                                  key={m.id}
                                  onClick={() => { onSelectModel(m.id); setShowModelMenu(false); }}
                                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition hover:bg-aether-panelSoft ${m.id === selectedModelId ? "text-aether-purple" : "text-aether-text/80"}`}
                                >
                                  <span className="truncate">{m.id}</span>
                                </button>
                              ))}
                              <div className="border-t border-aether-border/40">
                                <button
                                  onClick={() => { setShowModelMenu(false); onOpenProviderSettings(); }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-aether-muted transition hover:bg-aether-panelSoft"
                                >
                                  + Manage models
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-b border-aether-border/20 px-3 py-2 text-xs">
                        <span className="text-aether-muted">Effort</span>
                        <div className="flex gap-1">
                          {["low", "medium", "high", "max"].map((level) => (
                            <button
                              key={level}
                              onClick={() => setReasoningEffort(level)}
                              className={`rounded px-1.5 py-0.5 text-[10px] uppercase transition ${
                                reasoningEffort === level
                                  ? "bg-aether-purple/20 text-aether-purple"
                                  : "text-aether-muted hover:text-aether-text"
                              }`}
                            >
                              {level}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="text-aether-muted">Thinking</span>
                        <button
                          onClick={() => setThinkingEnabled((v) => !v)}
                          className={`rounded px-2 py-0.5 text-[10px] uppercase transition ${
                            thinkingEnabled
                              ? "bg-aether-purple/20 text-aether-purple"
                              : "bg-aether-bg text-aether-muted hover:text-aether-text"
                          }`}
                        >
                          {thinkingEnabled ? "On" : "Off"}
                        </button>
                      </div>
                      <div className="flex items-center justify-between border-t border-aether-border/20 px-3 py-2 text-xs">
                        <span className="text-aether-muted">Web search</span>
                        <button
                          onClick={onToggleWebSearch}
                          className={`rounded px-2 py-0.5 text-[10px] uppercase transition ${
                            webSearchEnabled
                              ? "bg-aether-purple/20 text-aether-purple"
                              : "bg-aether-bg text-aether-muted hover:text-aether-text"
                          }`}
                        >
                          {webSearchEnabled ? "On" : "Off"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {streamPhase && ["searching", "reading"].includes(streamPhase) ? (
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-aether-purple" />
                    <span className="text-xs text-aether-muted">
                      {streamPhase === "searching" ? "Searching web..." : "Reading sources..."}
                    </span>
                  </div>
                ) : null}

                {busy && !input.trim() && queuedMessages.length === 0 ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="grid h-9 w-9 place-items-center rounded-xl border border-red-400/40 bg-red-500/10 text-red-400 transition hover:bg-red-500/20 hover:shadow-[0_0_16px_rgba(239,68,68,0.3)]"
                    title="Stop"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-aether-purple to-aether-purpleDeep text-white shadow-[0_0_16px_rgba(139,92,246,0.3)] transition hover:brightness-110 hover:shadow-[0_0_24px_rgba(139,92,246,0.5)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
                  </button>
                )}
              </div>
          </div>
          <p className="mt-1.5 text-center text-[10px] text-aether-muted/50">Aether can make mistakes. Verify critical information.</p>
        </form>
        </div>
      </div>
    </section>
  );
}
