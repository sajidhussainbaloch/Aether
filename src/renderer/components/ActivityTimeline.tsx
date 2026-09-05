import { useEffect, useRef, useState } from "react";
import type { ActivityTimeline as ActivityTimelineData, ActivityState } from "../services/aether-backend/types";

type Props = {
  timeline: ActivityTimelineData;
  isLatest?: boolean;
};

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const BADGE_SVGS: Record<string, JSX.Element> = {
  search: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  ),
  eye: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  ),
  diagram: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5"/>
    </svg>
  ),
  code: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
    </svg>
  ),
  image: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
    </svg>
  ),
  pdf: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
    </svg>
  ),
  pptx: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>
    </svg>
  ),
  excel: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/>
    </svg>
  ),
  doc: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  ),
  research: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
    </svg>
  ),
  memory: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
    </svg>
  ),
  plan: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  ),
  think: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="12" rx="10" ry="7"/><path d="M12 22c-3.31 0-6-2.24-6-5v-5"/>
    </svg>
  ),
  tool: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
    </svg>
  ),
};

function BadgeIcon({ badge }: { badge?: string }) {
  const svg = badge ? BADGE_SVGS[badge] : undefined;
  if (svg) return svg;
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
    </svg>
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

export function ActivityTimeline({ timeline, isLatest }: Props) {
  const [expanded, setExpanded] = useState(false);
  const autoCollapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasRunning = useRef(timeline.status === "running");

  useEffect(() => {
    if (wasRunning.current && timeline.status === "completed" && isLatest) {
      autoCollapseTimer.current = setTimeout(() => {
        setExpanded(false);
      }, 1500);
    }
    if (timeline.status === "running") {
      wasRunning.current = true;
      setExpanded(true);
    }
    return () => {
      if (autoCollapseTimer.current) clearTimeout(autoCollapseTimer.current);
    };
  }, [timeline.status, isLatest]);

  const toggle = () => setExpanded((v) => !v);

  const hasActive = timeline.steps.some((s) => s.state === "running");
  const statusColor =
    timeline.status === "failed" ? "text-red-400" :
    timeline.status === "running" ? "text-aether-purple" :
    "text-aether-text/90";

  return (
    <div className="select-none">
      <button
        onClick={toggle}
        className="flex w-full items-center gap-2 py-0.5 group text-left"
      >
        <span className={`shrink-0 ${statusColor}`}>
          <BadgeIcon badge={hasActive ? undefined : timeline.badge} />
        </span>
        <span className={`text-xs font-medium transition-colors ${statusColor}`}>
          {timeline.title}
        </span>
        {timeline.description && (
          <span className="text-[11px] text-aether-muted/50 truncate max-w-[300px] italic">
            {timeline.description}
          </span>
        )}
        {timeline.durationMs != null && (
          <span className="text-[11px] text-aether-muted/50 tabular-nums ml-auto">
            {formatDuration(timeline.durationMs)}
          </span>
        )}
        {timeline.status === "failed" && timeline.error && (
          <span className="text-[11px] text-red-400/70 truncate max-w-[200px]">
            {timeline.error}
          </span>
        )}
        <span className="text-aether-muted/30 group-hover:text-aether-muted/70 transition text-[10px] ml-1">
          {expanded ? "▾" : "▸"}
        </span>
      </button>

      <div
        className="timeline-block transition-[grid-template-rows,opacity] duration-200 ease-out"
        style={{
          gridTemplateRows: expanded ? "1fr" : "0fr",
          opacity: expanded ? 1 : 0,
        }}
      >
        <div>
          <div className="mt-1 flex flex-col">
            {timeline.description && (
              <div className="flex items-center gap-2 pb-1 mb-1 border-b border-aether-border/10 mx-0.5">
                <span className="text-[11px] text-aether-muted/60 italic truncate">
                  {timeline.description}
                </span>
              </div>
            )}
            {timeline.steps.map((step, i) => (
              <div
                key={step.id}
                className="flex items-start gap-2 min-h-[22px]"
              >
                <div className="flex flex-col items-center w-[18px] shrink-0">
                  {i > 0 && (
                    <div className="w-px h-[3px] bg-aether-border/15" />
                  )}
                  <div className="grid w-[18px] h-[16px] place-items-center">
                    <StatusDot state={step.state} />
                  </div>
                  {i < timeline.steps.length - 1 && (
                    <div className="w-px flex-1 min-h-[3px] bg-aether-border/15" />
                  )}
                </div>
                <span
                  className={`text-xs leading-[22px] transition-colors duration-200 ${
                    step.state === "pending" ? "text-aether-muted/30" :
                    step.state === "running" ? "text-aether-text/90" :
                    step.state === "completed" ? "text-aether-text/70" :
                    "text-red-400"
                  }`}
                >
                  {step.title}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
