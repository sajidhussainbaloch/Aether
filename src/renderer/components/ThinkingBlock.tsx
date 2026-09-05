import { useEffect, useRef, useState, useMemo } from "react";
import type { ActivityTimeline as ActivityTimelineData, ActivityState, ThinkingPhase } from "../services/aether-backend/types";
import { getRotatingKeyword, formatThinkingDuration } from "./thinkingKeywords";
import { ActivityTimeline } from "./ActivityTimeline";

type SearchSource = { title: string; url: string; snippet?: string };

type Props = {
  thinking?: string;
  timelines?: ActivityTimelineData[];
  searchSources?: SearchSource[];
  searchQuery?: string;
  isStreaming?: boolean;
  durationMs?: number;
  status: ThinkingPhase;
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function Favicon({ url }: { url: string }) {
  const domain = useMemo(() => extractDomain(url), [url]);
  const [src] = useState(`https://www.google.com/s2/favicons?domain=${domain}&sz=32`);
  const [error, setError] = useState(false);

  if (error) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-aether-muted/40 shrink-0">
        <circle cx="12" cy="12" r="10"/>
        <line x1="2" y1="12" x2="22" y2="12"/>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      </svg>
    );
  }

  return (
    <img
      src={src}
      alt=""
      className="h-3.5 w-3.5 rounded-sm shrink-0"
      onError={() => setError(true)}
    />
  );
}

function Spinner() {
  return (
    <svg className="animate-spin" width="12" height="12" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" className="opacity-20"/>
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="opacity-90"/>
    </svg>
  );
}

function Checkmark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function StatusDot({ state }: { state: ActivityState }) {
  switch (state) {
    case "running":
      return <span className="status-dot" data-kind="running" />;
    case "completed":
      return <Checkmark />;
    case "failed":
      return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      );
    default:
      return <span className="status-dot" data-kind="awaiting" />;
  }
}

function ThinkingIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
      <circle cx="12" cy="12" r="10"/>
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function ToolIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
    </svg>
  );
}

const BADGE_ICONS: Record<string, JSX.Element> = {
  search: <SearchIcon />,
  eye: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  ),
  code: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
    </svg>
  ),
  diagram: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5"/>
    </svg>
  ),
  doc: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
    </svg>
  ),
  tool: <ToolIcon />,
  think: <ThinkingIcon />,
};

function BadgeIcon({ badge }: { badge?: string }) {
  return badge ? (BADGE_ICONS[badge] ?? <ThinkingIcon />) : <ThinkingIcon />;
}

export function ThinkingBlock({
  thinking,
  timelines = [],
  searchSources,
  searchQuery,
  isStreaming,
  durationMs,
  status,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const autoCollapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasStreaming = useRef(isStreaming);
  const [rotatingKeyword, setRotatingKeyword] = useState("Musing");

  const isDone = status === "done" || (!isStreaming && durationMs != null);
  const isSearching = status === "searching";
  const isToolCall = status === "tool_call";
  const hasSearchResults = searchSources && searchSources.length > 0;
  const hasTimelineSteps = timelines.length > 0;
  const hasThinkingContent = thinking && thinking.trim().length > 0;
  const hasContent = hasThinkingContent || hasSearchResults || hasTimelineSteps;

  useEffect(() => {
    if (!isStreaming) return;
    const interval = setInterval(() => {
      setRotatingKeyword(getRotatingKeyword());
    }, 2500);
    return () => clearInterval(interval);
  }, [isStreaming]);

  useEffect(() => {
    if (wasStreaming.current && !isStreaming && isDone && !hasSearchResults) {
      autoCollapseTimer.current = setTimeout(() => {
        setExpanded(false);
      }, 2000);
    }
    if (isStreaming) {
      wasStreaming.current = true;
      setExpanded(true);
    }
    return () => {
      if (autoCollapseTimer.current) clearTimeout(autoCollapseTimer.current);
    };
  }, [isStreaming, isDone, hasSearchResults]);

  const toggle = () => setExpanded((v) => !v);

  const headerLabel = useMemo(() => {
    if (isDone && durationMs != null) {
      return `Thought for ${formatThinkingDuration(durationMs)}`;
    }
    if (isSearching) return "Searching the web";
    if (isToolCall) return "Working";
    if (isStreaming) return rotatingKeyword;
    return "Thinking";
  }, [isDone, durationMs, isSearching, isToolCall, isStreaming, rotatingKeyword]);

  const statusIcon = isDone
    ? <Checkmark />
    : isSearching
      ? <Spinner />
      : <span className="status-dot" data-kind="running" />;

  const statusColor = isDone
    ? "text-aether-text/70"
    : isSearching
      ? "text-blue-400"
      : "text-aether-purple";

  return (
    <div className="select-none w-full max-w-[680px]">
      <button
        onClick={toggle}
        className="flex w-full items-center gap-2 py-0.5 group text-left"
      >
        <span className={`shrink-0 ${statusColor}`}>
          {statusIcon}
        </span>
        <span className={`text-xs font-medium transition-colors ${statusColor}`}>
          {headerLabel}
        </span>
        {hasContent && (
          <span className="ml-auto text-aether-muted/30 group-hover:text-aether-muted/70 transition text-[10px]">
            {expanded ? "▾" : "▸"}
          </span>
        )}
      </button>

      <div
        className="timeline-block transition-[grid-template-rows,opacity] duration-200 ease-out"
        style={{
          gridTemplateRows: expanded ? "1fr" : "0fr",
          opacity: expanded ? 1 : 0,
        }}
      >
        <div>
          <div className="flex flex-col mt-1">
            {hasThinkingContent && (
              <div className="flex items-start gap-2">
                <div className="flex flex-col items-center w-[18px] shrink-0">
                  <div className="grid w-[18px] h-[16px] place-items-center text-aether-muted/50">
                    <ThinkingIcon />
                  </div>
                </div>
                <p className="text-xs text-aether-text/60 italic leading-relaxed max-w-[600px]">
                  {thinking!.trim()}
                </p>
              </div>
            )}

            {hasThinkingContent && !isStreaming && (
              <div className="flex items-center gap-2 ml-[26px] mt-0.5">
                <span className="text-xs text-aether-text/50">Done</span>
              </div>
            )}

            {hasThinkingContent && hasTimelineSteps && (
              <div className="ml-[26px] my-1.5 border-t border-aether-border/10" />
            )}

            {hasSearchResults && (
              <div className="flex items-start gap-2">
                <div className="flex flex-col items-center w-[18px] shrink-0">
                  <div className="w-px h-[3px] bg-aether-border/15"/>
                  <div className="grid w-[18px] h-[16px] place-items-center text-blue-400">
                    <SearchIcon />
                  </div>
                  <div className="w-px flex-1 min-h-[3px] bg-aether-border/15"/>
                </div>
                <div className="flex flex-col gap-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-blue-400">
                      {searchQuery || "Search results"}
                    </span>
                    <span className="text-[11px] text-aether-muted/50">
                      {searchSources!.length} results
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {searchSources!.slice(0, 8).map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-aether-panel/50 transition-colors"
                      >
                        <Favicon url={s.url} />
                        <span className="text-[11px] text-aether-text/80 truncate flex-1">
                          {s.title}
                        </span>
                        <span className="text-[11px] text-aether-muted/40 shrink-0">
                          {extractDomain(s.url)}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {hasTimelineSteps && timelines.map((tl) => (
              <ActivityTimeline key={tl.id} timeline={tl} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
