import { useState, useRef, useEffect } from "react";
import type { ReactNode } from "react";

function FileSvgIcon({ ext, name }: { ext: string; name: string }) {
  const cls = "w-4 h-4 text-gray-400 transition-colors";
  const extLower = ext.toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "ico", "svg"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
      </svg>
    );
  if (["pdf"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
      </svg>
    );
  if (["pptx", "ppt"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
      </svg>
    );
  if (["docx", "doc"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
      </svg>
    );
  if (["xlsx", "xls", "csv"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="10" y2="17"/><line x1="14" y1="17" x2="16" y2="17"/>
      </svg>
    );
  if (["mp3", "wav", "flac", "ogg", "aac"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
      </svg>
    );
  if (["mp4", "mov", "avi", "webm", "mkv"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
      </svg>
    );
  if (["zip", "rar", "7z", "tar", "gz"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
      </svg>
    );
  if (["md", "markdown"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
      </svg>
    );
  if (["html", "htm"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
    );
  if (["json"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
    );
  if (["yaml", "yml"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
    );
  if (["ts", "tsx", "js", "jsx", "py", "rs", "go", "java", "cpp", "c", "cs", "rb", "sh", "bash", "sql"].includes(extLower))
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
    );
  if (extLower === "mermaid" || extLower === "mmd")
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
      </svg>
    );
  return (
    <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  );
}

function fileSubtitle(name: string, mimeType?: string): string {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const subs: Record<string, string> = {
    pdf: "PDF Document",
    pptx: "Presentation \u00B7 PPTX", ppt: "Presentation \u00B7 PPT",
    docx: "Document \u00B7 DOCX", doc: "Document \u00B7 DOC",
    xlsx: "Spreadsheet \u00B7 XLSX", xls: "Spreadsheet \u00B7 XLS",
    png: "Image \u00B7 PNG", jpg: "Image \u00B7 JPG", jpeg: "Image \u00B7 JPEG", gif: "Image \u00B7 GIF", svg: "Image \u00B7 SVG",
    mp3: "Audio \u00B7 MP3", wav: "Audio \u00B7 WAV", flac: "Audio \u00B7 FLAC",
    mp4: "Video \u00B7 MP4", mov: "Video \u00B7 MOV", avi: "Video \u00B7 AVI",
    zip: "Archive \u00B7 ZIP", rar: "Archive \u00B7 RAR",
    json: "JSON File", yaml: "YAML File", yml: "YAML File", csv: "CSV File",
    md: "Markdown", html: "HTML File", htm: "HTML File",
    ts: "TypeScript", tsx: "TypeScript (React)", js: "JavaScript", jsx: "JavaScript (React)",
    py: "Python", rs: "Rust", go: "Go",
    mermaid: "Diagram", mmd: "Diagram",
    txt: "Text File",
  };
  return subs[ext] || (mimeType ? mimeType : "File");
}

function getDefaultFormats(name: string): { label: string; format: string }[] {
  const ext = name.split(".").pop()?.toLowerCase();
  const base = name.replace(/\.\w+$/, "");
  if (ext === "svg" || ext === "png" || ext === "mermaid" || ext === "mmd")
    return [{ label: `Download ${base}.svg`, format: "svg" }, { label: `Download ${base}.png`, format: "png" }];
  if (ext === "md")
    return [{ label: `Download ${base}.md`, format: "md" }, { label: `Download ${base}.txt`, format: "txt" }];
  if (ext === "html" || ext === "htm")
    return [{ label: `Download ${base}.html`, format: "html" }, { label: `Download ${base}.txt`, format: "txt" }];
  return [{ label: `Download ${base}.${ext || "txt"}`, format: ext || "txt" }];
}

type AttachmentCardProps = {
  name: string;
  mimeType?: string;
  icon?: ReactNode;
  onClick?: () => void;
  onDownload?: (format?: string) => void;
  downloadFormats?: { label: string; format: string }[];
};

export function AttachmentCard({ name, mimeType, icon, onClick, onDownload, downloadFormats }: AttachmentCardProps) {
  const formats = downloadFormats || getDefaultFormats(name);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = dropdownRef.current;
    if (!el || !showDropdown) return;
    const handleClick = (e: MouseEvent) => {
      if (!el.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showDropdown]);

  const ext = name.split(".").pop()?.toLowerCase() || "";
  const resolvedIcon = icon || <FileSvgIcon ext={ext} name={name} />;
  const subtitle = fileSubtitle(name, mimeType);

  return (
    <div
      onClick={onClick}
      className="flex cursor-pointer items-center gap-3 rounded-xl border border-aether-border/40 bg-aether-panel px-4 py-3 transition hover:border-aether-purple/40 hover:bg-aether-panelSoft group"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-aether-panelSoft transition-colors group-hover:bg-aether-purple/10">
        {resolvedIcon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="truncate text-sm font-medium text-white">{name.replace(/\.\w+$/, "")}</div>
        <div className="truncate text-[11px] text-gray-400">{subtitle}</div>
      </div>
      {onDownload && (
        <div className="relative shrink-0" ref={dropdownRef} onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => {
              if (formats.length > 1) setShowDropdown((v) => !v);
              else onDownload(formats[0]?.format);
            }}
            className="rounded-lg border border-aether-border/50 px-3 py-1 text-[11px] text-white transition hover:border-white/40"
          >
            {formats.length > 1 ? (
              <span className="flex items-center gap-1">
                Download <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
              </span>
            ) : "Download"}
          </button>
          {showDropdown && formats.length > 1 && (
            <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-lg border border-aether-border/30 bg-aether-panel py-1 shadow-glow">
              {formats.map((f) => (
                <button
                  key={f.format}
                  onClick={() => { setShowDropdown(false); onDownload(f.format); }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-[11px] text-gray-300 transition hover:bg-white/5"
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
