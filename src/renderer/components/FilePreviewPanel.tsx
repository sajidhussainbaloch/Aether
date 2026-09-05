import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownComponents } from "./MarkdownComponents";
import mermaid from "mermaid";
import { useTheme } from "../lib/useTheme";
import type { FilePreviewData } from "../lib/fileTypes";

type FilePreviewPanelProps = {
  file: FilePreviewData;
  onClose: () => void;
  onResize?: (width: number) => void;
  onSaveSkill?: () => void;
  onSendSuggestion?: (text: string) => void;
  onManageSkills?: () => void;
  savingSkill?: boolean;
  skillSaved?: boolean;
};

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function codeLanguage(file: FilePreviewData): string {
  if (file.type === "diagram") return "mermaid";
  const ext = file.name.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    js: "javascript", ts: "typescript", tsx: "tsx", jsx: "jsx",
    py: "python", rb: "ruby", go: "go", rs: "rust",
    java: "java", cpp: "cpp", c: "c", cs: "csharp",
    html: "html", css: "css", scss: "scss", json: "json",
    xml: "xml", yaml: "yaml", yml: "yaml", md: "markdown",
    sh: "bash", bash: "bash", sql: "sql", csv: "csv",
  };
  return ext ? map[ext] || ext : "text";
}

function getDownloadOptions(file: FilePreviewData) {
  const name = file.name.replace(/\.\w+$/, "");
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (file.type === "diagram")
    return [
      { label: `Download ${name}.svg`, format: "svg", mime: "image/svg+xml" },
      { label: `Download ${name}.png`, format: "png", mime: "image/png" },
    ];
  if (file.type === "markdown" || ext === "md")
    return [
      { label: `Download ${name}.md`, format: "md", mime: "text/markdown" },
      { label: `Download ${name}.txt`, format: "txt", mime: "text/plain" },
    ];
  if (file.type === "html" || ext === "html" || ext === "htm")
    return [
      { label: `Download ${name}.html`, format: "html", mime: "text/html" },
      { label: `Download ${name}.txt`, format: "txt", mime: "text/plain" },
    ];
  return [
    { label: `Download ${name}.${ext || "txt"}`, format: ext || "txt", mime: file.mimeType || "text/plain" },
  ];
}

function paragraphGroups(code: string): string[] {
  return code.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
}

const OFFICE_ICONS: Record<string, string> = {
  pptx: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
  ppt: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
  docx: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
  doc: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8",
  xlsx: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M8 13h2M8 17h2M14 13h2M14 17h2",
  xls: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M8 13h2M8 17h2M14 13h2M14 17h2",
};

function OfficePlaceholder({ ext }: { ext: string }) {
  const iconPath = OFFICE_ICONS[ext] || OFFICE_ICONS.docx;
  const labels: Record<string, string> = {
    pptx: "PowerPoint Presentation", ppt: "PowerPoint Presentation",
    docx: "Word Document", doc: "Word Document",
    xlsx: "Excel Spreadsheet", xls: "Excel Spreadsheet",
  };
  return (
    <div className="flex flex-col items-center gap-4 py-12">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--aether-muted))" strokeWidth="1.5" className="opacity-40">
        <path d={iconPath} />
      </svg>
      <p className="text-xs text-aether-muted/60">{(labels[ext] || ext.toUpperCase()) + " — preview not yet available"}</p>
    </div>
  );
}

function MermaidPreview({ code }: { code: string }) {
  const { theme } = useTheme();
  const [svg, setSvg] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setSvg("");
    if (!code.trim()) { setLoading(false); return; }
    mermaid.initialize({
      theme: theme === "light" ? "neutral" : "dark",
      themeVariables: theme === "light"
        ? { primaryColor: "#ffffff", primaryTextColor: "#1a1a2e", primaryBorderColor: "#7c3aed", lineColor: "#7c3aed", secondaryColor: "#f0f0f4", tertiaryColor: "#f5f5f8", fontFamily: "JetBrains Mono, monospace", fontSize: "13px" }
        : { primaryColor: "#1e1e2e", primaryTextColor: "#f4f4f6", primaryBorderColor: "#8b5cf6", lineColor: "#8b5cf6", secondaryColor: "#17171c", tertiaryColor: "#0b0b0f", fontFamily: "JetBrains Mono, monospace", fontSize: "13px" },
      flowchart: { useMaxWidth: true, htmlLabels: true, curve: "basis" },
      sequence: { showSequenceNumbers: true },
    });
    const id = "mermaid-pv-" + Date.now();
    mermaid.render(id, code)
      .then(({ svg: out }) => { setSvg(out); setLoading(false); })
      .catch((err) => { setError(err instanceof Error ? err.message : "Render failed"); setLoading(false); });
  }, [code, theme]);

  if (error) return <p className="text-xs text-red-300/70">{error}</p>;
  if (loading) return <div className="flex items-center gap-2 text-xs text-aether-muted/50 py-4"><span className="inline-block h-2 w-2 rounded-full bg-aether-purple animate-pulse" />Rendering diagram...</div>;
  return <div className="w-full overflow-auto" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function FilePreviewPanel({
  file,
  onClose,
  onResize,
  onSaveSkill,
  onSendSuggestion,
  onManageSkills,
  savingSkill = false,
  skillSaved = false,
}: FilePreviewPanelProps) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<"code" | "preview">("preview");
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedGroups, setSelectedGroups] = useState<Set<number>>(new Set());
  const panelRef = useRef<HTMLDivElement>(null);
  const downloadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = downloadRef.current;
    if (!el || !showDownloadMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (!el.contains(e.target as Node)) setShowDownloadMenu(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showDownloadMenu]);

  const lang = codeLanguage(file);
  const paragraphs = useMemo(() => paragraphGroups(file.code), [file.code]);
  const lines = useMemo(() => file.code.split("\n"), [file.code]);

  const canSaveSkill = file.type === "text" || file.type === "markdown" || lang === "html" || lang === "javascript" || lang === "typescript" || lang === "python" || lang === "css" || lang === "json" || lang === "yaml" || lang === "bash" || lang === "sh";

  // Resize handle logic
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let startX = 0;
    let startW = 0;
    const onMouseMove = (e: MouseEvent) => {
      const delta = startX - e.clientX;
      const newW = startW + delta;
      onResize?.(Math.max(300, Math.min(window.innerWidth * 0.7, newW)));
    };
    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    const handleMouseDown = (e: MouseEvent) => {
      startX = e.clientX;
      startW = panel.offsetWidth;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    };
    const handle = panel.querySelector(".resize-handle") as HTMLElement;
    if (handle) handle.addEventListener("mousedown", handleMouseDown);
    return () => {
      if (handle) handle.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, [onResize]);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(file.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [file.code]);

  const handleDownload = useCallback(
    (mime: string, ext: string) => {
      setShowDownloadMenu(false);
      const name = file.name.replace(/\.\w+$/, "");
      downloadBlob(file.code, `${name}.${ext}`, mime);
    },
    [file.code, file.name]
  );

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
    setTab("preview");
  };

  const handleMarkLine = (num: number) => {
    const lineCode = lines[num - 1] || "";
    onSendSuggestion?.(`Regarding ${file.name} line ${num}:\n\`\`\`\n${lineCode}\n\`\`\`\n\n`);
  };

  const toggleGroupSelection = (index: number) => {
    setSelectedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const copySelectedGroup = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleMarkParagraph = (text: string) => {
    onSendSuggestion?.(`Regarding this section:\n\n${text}\n\n`);
  };

  const downloadOptions = getDownloadOptions(file);

  const ext = file.name.split(".").pop()?.toLowerCase() || "";

  return (
    <div className="flex h-full flex-col" key={refreshKey} ref={panelRef}>
      <div className="resize-handle absolute left-0 top-0 bottom-0 z-50 w-1.5 cursor-col-resize hover:bg-aether-purple/30 transition-colors" />

      <div className="flex items-center justify-between border-b border-aether-border/30 px-4 py-2 pl-6">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex overflow-hidden rounded-lg border border-aether-border/30 shrink-0">
            <button
              onClick={() => setTab("code")}
              className={`px-3 py-1 text-[11px] transition ${tab === "code" ? "bg-aether-purple text-white" : "text-aether-muted hover:text-aether-text"}`}
            >
              Code
            </button>
            <button
              onClick={() => setTab("preview")}
              className={`px-3 py-1 text-[11px] transition ${tab === "preview" ? "bg-aether-purple text-white" : "text-aether-muted hover:text-aether-text"}`}
            >
              Preview
            </button>
          </div>
          <span className="truncate text-xs font-medium text-aether-text/90">{file.name}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canSaveSkill && onSaveSkill && (
            <div className="flex items-center gap-1">
              <button
                onClick={onSaveSkill}
                disabled={savingSkill || skillSaved}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[10px] text-aether-muted transition hover:text-aether-purple disabled:opacity-50"
              >
                {savingSkill ? (
                  <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" strokeDasharray="31.4 31.4" strokeLinecap="round"/></svg>
                ) : skillSaved ? (
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                ) : null}
                {skillSaved ? "Saved" : savingSkill ? "Saving..." : "Save Skill"}
              </button>
              {skillSaved && onManageSkills && (
                <button onClick={onManageSkills} className="text-[10px] text-aether-purple underline transition hover:text-aether-purpleDeep">Manage</button>
              )}
            </div>
          )}

          <button onClick={handleCopy} className="rounded-md px-2 py-1 text-[10px] text-aether-muted transition hover:text-aether-text" title="Copy">
            {copied ? "Copied!" : "Copy"}
          </button>

          <div className="relative" ref={downloadRef}>
            <button onClick={() => setShowDownloadMenu((v) => !v)} className="rounded-md px-1 py-1 text-aether-muted transition hover:text-aether-text" title="Download">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </button>
            {showDownloadMenu && (
              <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-lg border border-aether-border/30 bg-aether-panel py-1 shadow-glow">
                {downloadOptions.map((opt) => (
                  <button key={opt.format} onClick={() => handleDownload(opt.mime, opt.format)} className="flex w-full items-center gap-2 px-3 py-1.5 text-[11px] text-aether-text/80 transition hover:bg-aether-panelSoft">
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button onClick={handleRefresh} className="rounded-md px-1 py-1 text-aether-muted transition hover:text-aether-text" title="Refresh">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          </button>

          <button onClick={onClose} className="rounded-md px-1 py-1 text-aether-muted transition hover:text-aether-text" title="Close">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {tab === "code" ? (
          <div className="h-full">
            {file.type === "markdown" && paragraphs.length > 1 ? (
              <div className="p-4 space-y-3">
                {paragraphs.map((para, idx) => (
                  <div key={idx} className={`group relative rounded-lg border-l-2 pl-3 transition ${
                    selectedGroups.has(idx) ? "border-aether-purple bg-aether-purple/5" : "border-aether-border/20 hover:border-aether-border/40"
                  }`}>
                    <div className="flex items-start justify-between gap-2">
                      <pre className="flex-1 whitespace-pre-wrap text-xs leading-relaxed text-aether-text/90 [word-break:break-word]">{para}</pre>
                      <div className="mt-0.5 flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button onClick={() => toggleGroupSelection(idx)} className="rounded px-1.5 py-0.5 text-[10px] text-aether-muted transition hover:text-aether-purple" title={selectedGroups.has(idx) ? "Deselect" : "Select"}>
                          {selectedGroups.has(idx) ? "\u00D7" : "Select"}
                        </button>
                        <button onClick={() => copySelectedGroup(para)} className="rounded px-1.5 py-0.5 text-[10px] text-aether-muted transition hover:text-aether-text" title="Copy">Copy</button>
                        <button onClick={() => handleMarkParagraph(para)} className="rounded px-1.5 py-0.5 text-[10px] text-aether-muted transition hover:text-aether-purple" title="Mark in chat">+</button>
                      </div>
                    </div>
                    {idx < paragraphs.length - 1 && <div className="my-2 border-t border-dashed border-aether-border/10" />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="relative h-full">
                    <SyntaxHighlighter
                      language={lang}
                      style={theme === "light" ? oneLight : oneDark}
                      customStyle={{ margin: 0, padding: "16px 16px 16px 8px", fontSize: "13px", height: "100%", background: theme === "light" ? "#f8f8fa" : "#0c0d15" }}
                      showLineNumbers
                      wrapLines
                      wrapLongLines
                      lineNumberStyle={{ minWidth: "2.5em", paddingRight: "0.5em", color: "rgb(var(--aether-muted))", opacity: 0.3, fontSize: "11px", userSelect: "none", position: "relative" }}
                      lineProps={(lineNumber) => ({
                        className: "code-line cursor-pointer transition-colors hover:bg-white/[0.03]",
                        "data-line": lineNumber,
                        onClick: () => handleMarkLine(lineNumber),
                      })}
                    >
                      {file.code}
                    </SyntaxHighlighter>
                </div>
            )}
          </div>
        ) : (
          <div className="flex items-start justify-center p-6">
            {file.type === "diagram" ? (
              <MermaidPreview code={file.code} />
            ) : file.type === "html" || ext === "html" || ext === "htm" ? (
              <iframe srcDoc={file.code} className="h-[70vh] w-full rounded-lg border border-aether-border/20 bg-white" title="HTML Preview" sandbox="allow-scripts" />
            ) : file.type === "markdown" || ext === "md" ? (
              <div className="w-full max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{file.code}</ReactMarkdown>
              </div>
            ) : file.type === "pdf" || ext === "pdf" ? (
              <div className="flex flex-col items-center gap-4 py-12">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                <p className="text-xs text-aether-muted">PDF preview not yet available</p>
              </div>
            ) : file.type === "image" || ["png", "jpg", "jpeg", "gif", "webp", "ico", "svg"].includes(ext) ? (
              file.mimeType?.startsWith("image/") ? (
                <img src={`data:${file.mimeType};base64,${file.code}`} alt={file.name} className="max-w-full max-h-[70vh] rounded-lg object-contain" />
              ) : ext === "svg" ? (
                <div className="w-full overflow-auto" dangerouslySetInnerHTML={{ __html: file.code }} />
              ) : (
                <div className="flex flex-col items-center gap-4 py-12">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--aether-muted))" strokeWidth="1.5" className="opacity-40"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                  <p className="text-xs text-aether-muted/60">Image preview not available</p>
                </div>
              )
            ) : file.type === "audio" || ["mp3", "wav", "flac", "ogg"].includes(ext) ? (
              <audio controls className="w-full max-w-md" src={`data:${file.mimeType || "audio/mpeg"};base64,${file.code}`} />
            ) : file.type === "video" || ["mp4", "mov", "avi", "webm"].includes(ext) ? (
              <video controls className="w-full max-w-lg rounded-lg" src={`data:${file.mimeType || "video/mp4"};base64,${file.code}`}>
                <source src={`data:${file.mimeType || "video/mp4"};base64,${file.code}`} />
              </video>
            ) : ["pptx", "ppt", "docx", "doc", "xlsx", "xls"].includes(ext) ? (
              <OfficePlaceholder ext={ext} />
            ) : ext === "archive" || ["zip", "rar", "7z", "tar", "gz"].includes(ext) ? (
              <div className="flex flex-col items-center gap-2 py-12">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--aether-muted))" strokeWidth="1.5" className="opacity-40"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                <p className="text-xs text-aether-muted/60">Archive preview not available</p>
              </div>
            ) : (
              <pre className="w-full whitespace-pre-wrap text-xs text-aether-muted/60 leading-relaxed">{file.code}</pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
