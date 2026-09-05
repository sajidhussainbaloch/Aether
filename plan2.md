# Professional Architecture Plan: Activity Timeline System

---

## Core Philosophy

Replace ad-hoc loading indicators (the pulsing dot + "Searching web..." in the toolbar) with a **unified, generic Activity Timeline System** that every engine, tool, and feature uses consistently. This is not a component — it is a **system** with three layers:

```
Layer 1: Model Layer  (types.ts)            — Generic interfaces
Layer 2: Engine Layer (services/timeline.ts) — API for creating/updating timelines
Layer 3: UI Layer     (ActivityTimeline.tsx) — Pure rendering component
```

---

## Layer 1 — The Model (types.ts)

```typescript
// ─── Activity Step ───
export type ActivityState = "pending" | "running" | "completed" | "failed";

export interface ActivityStep {
  id: string;
  title: string;
  state: ActivityState;
  startedAt?: number;
  completedAt?: number;
}

// ─── Activity Timeline ───
export type TimelineStatus = "running" | "completed" | "failed";

export interface ActivityTimeline {
  id: string;
  type: string;
  title: string;
  completedTitle: string;
  status: TimelineStatus;
  steps: ActivityStep[];
  startedAt: number;
  completedAt?: number;
  durationMs?: number;
  error?: string;
  badge?: string;
}

// ─── On ChatMessage ───
export interface ChatMessage {
  // ...existing fields
  timelines?: ActivityTimeline[];
}
```

---

## Layer 2 — The Engine API (timeline.ts)

```typescript
export type TimelineEvent =
  | { type: "start"; timelineType: string; completedTitle: string; badge?: string }
  | { type: "step"; stepId: string; title: string }
  | { type: "complete" }
  | { type: "error"; message: string }
  | { type: "duration"; ms: number };

export type TimelineCallback = (event: TimelineEvent) => void;

export class ActivityTracker {
  private timelines: Map<string, ActivityTimeline> = new Map();
  start(id: string, type: string, title: string, completedTitle: string, badge?: string): void;
  step(timelineId: string, stepId: string, title: string): void;
  complete(timelineId: string): void;
  fail(timelineId: string, error: string): void;
  getAll(): ActivityTimeline[];
  getLatest(): ActivityTimeline | null;
  reset(): void;
  handleEvent(event: TimelineEvent): void;
}
```

**Every engine uses the same 5 event types**: `start`, `step`, `complete`, `error`, `duration`. No custom events.

---

## Layer 3 — The UI Component (ActivityTimeline.tsx)

### Props

```typescript
interface ActivityTimelineProps {
  timeline: ActivityTimeline;
  isLatest?: boolean;
}
```

### State Machine

```
Collapsed (default)
  │
  ├── Running:  "badge Searching the web ▸"
  ├── Completed: "badge Searched the web ▸" (auto-collapse after ~1.5s)
  └── Failed:    "badge Search failed ▸"
  
  On hover: subtle chevron hint
  On click: expand to show full steps
```

### Collapsed State

Single line. No steps. No descriptions. No paragraphs.

```
[badge] Title  2.1s  ▸
```

### Expanded State

Only when clicked. Shows steps with vertical connector lines, staggered fade-in animation.

### Auto-collapse Behavior

When status transitions from "running" → "completed":
1. Keep expanded for 1.5s
2. Smoothly collapse back
3. Title switches from present to past tense

### Tool Badge SVGs

12×12 SVG icons, single-colored, `stroke="currentColor"`, `strokeWidth="2"`. No emojis.

---

## Source Preview Card (SearchSourcesCard.tsx)

Enhanced compact card showing title + domain per result:

```
Query Title                  5 sources
──────────────────────────────────────
Title                     domain.com
Title                     domain.org
Title                     domain.io
Title                     domain.net
Title                     domain.dev
+2 more results
```

---

## Multi-Tool Support

`ChatMessage.timelines[]` — array of independent timelines, one per tool/engine call. Rendered in order, each independently collapsible.

---

## Timeline Title Registry

```typescript
// components/timelineTitles.ts
export const TIMELINE_TITLES: Record<string, { present: string; past: string; badge: string }> = {
  "tool:web_search":        { present: "Searching the web",       past: "Searched the web",       badge: "search" },
  "tool:read_url":          { present: "Reading webpage",        past: "Read webpage",           badge: "search" },
  "tool:analyze_image":     { present: "Analyzing Image",        past: "Analyzed Image",         badge: "eye" },
  "tool:analyze_file":      { present: "Analyzing File",         past: "Analyzed File",          badge: "doc" },
  "tool:generate_diagram":  { present: "Creating Diagram",       past: "Created Diagram",        badge: "diagram" },
  "tool:current_datetime":  { present: "Checking date",          past: "Checked date",           badge: "tool" },
  "vision":                 { present: "Analyzing Image",        past: "Analyzed Image",         badge: "eye" },
  "search":                 { present: "Searching the web",      past: "Searched the web",       badge: "search" },
  "research":               { present: "Researching",            past: "Research Completed",     badge: "research" },
  "memory":                 { present: "Searching memory",       past: "Searched memory",        badge: "memory" },
  "diagram":                { present: "Creating Diagram",       past: "Created Diagram",        badge: "diagram" },
  "image":                  { present: "Generating Image",       past: "Generated Image",        badge: "image" },
  "pdf":                    { present: "Generating PDF",         past: "Generated PDF",          badge: "pdf" },
  "pptx":                   { present: "Generating Presentation", past: "Generated Presentation", badge: "pptx" },
  "xlsx":                   { present: "Generating Spreadsheet", past: "Generated Spreadsheet",  badge: "excel" },
  "docx":                   { present: "Generating Document",    past: "Generated Document",     badge: "doc" },
  "code":                   { present: "Writing Code",           past: "Generated Code",         badge: "code" },
  "plan":                   { present: "Planning",               past: "Completed Planning",     badge: "plan" },
  "think":                  { present: "Thinking",               past: "Thought about request",  badge: "think" },
};

export function getTimelineTitle(type: string, status: TimelineStatus): string;
```

---

## Backend Integration (chat.ts)

Every function signature gets `onActivity?: TimelineCallback`. Passed through:
- `sendVisionRoutedMessage` → `sendMessageWithRefinement` → `sendMessageStreaming`

Tool execution loop emits start/step/complete events around each tool call.

---

## Timeline Engine Registry (future)

```typescript
// services/timelineEngine.ts
type TimelineEngine = {
  type: string;
  presentTitle: string;
  pastTitle: string;
  badge: string;
  steps: string[];
  handler: (params: any, onActivity: TimelineCallback) => Promise<any>;
};

export function registerEngine(engine: TimelineEngine): void;
export function getEngine(type: string): TimelineEngine | undefined;
```

---

## Animation Specifications

| Element | Property | Duration | Easing | Delay |
|---------|----------|----------|--------|-------|
| Collapse/expand | max-height + opacity | 200ms | cubic-bezier(0.16,1,0.3,1) | 0 |
| Step entry | opacity + translateX(-4px) | 180ms | ease-out | index × 40ms |
| Step status change | opacity + color | 180ms | ease-out | 0 |
| Spinner rotation | transform: rotate | 800ms | linear | 0 (infinite) |
| Auto-collapse delay | — | — | — | 1500ms after complete |
| Duration fade-in | opacity | 200ms | ease-out | 100ms after complete |

---

## State Flow

```
                    start()
                       │
                       ▼
                 ┌─────────────┐
        ┌────────│  RUNNING    │────────┐
        │        └─────────────┘        │
        │                               │
        ▼                               ▼
  ┌──────────┐                   ┌──────────┐
  │COMPLETED │                   │  FAILED   │
  └──────────┘                   └──────────┘
        │                               │
        ▼                               ▼
  auto-collapse                   collapsed with
  after 1.5s                      red "failed" badge
```

---

## Implementation Order

| Phase | What | Depends On | Testable Alone |
|-------|------|------------|----------------|
| P1 | Types + titles + CSS | Nothing | Yes |
| P2 | ActivityTracker class | P1 | Yes |
| P3 | ActivityTimeline component | P1, P2 | Yes (mock data) |
| P4 | SearchSourcesCard component | Nothing | Yes |
| P5 | Backend onActivity plumbing | P1 | No |
| P6 | App.tsx integration | P2, P3, P5 | No |
| P7 | ChatView.tsx integration | P3, P4, P6 | No |
| P8 | timelineEngine.ts registry | P1 | Yes |
| P9 | Build + verify | All | — |

---

## Files to Create / Modify

| Action | File |
|--------|------|
| MODIFY | `src/renderer/services/aether-backend/types.ts` |
| CREATE | `src/renderer/services/aether-backend/timeline.ts` |
| CREATE | `src/renderer/components/ActivityTimeline.tsx` |
| CREATE | `src/renderer/components/SearchSourcesCard.tsx` |
| CREATE | `src/renderer/components/timelineTitles.ts` |
| MODIFY | `src/renderer/styles/globals.css` |
| MODIFY | `src/renderer/services/aether-backend/chat.ts` |
| MODIFY | `src/renderer/App.tsx` |
| MODIFY | `src/renderer/views/ChatView.tsx` |
| CREATE | `src/renderer/services/aether-backend/timelineEngine.ts` |

---

## Verification

- [ ] `npm run build` passes with zero errors
- [ ] Existing messages render identically — no layout shift
- [ ] No timelines on user messages
- [ ] Assistant messages without timelines show no timeline UI
- [ ] Timeline renders collapsed by default
- [ ] Hover shows interactive hint
- [ ] Click expands with staggered step reveal
- [ ] Active step shows animated spinner
- [ ] Completed steps show green checkmarks
- [ ] Failed timeline shows red X + error
- [ ] Title switches present→past on completion
- [ ] Auto-collapse after 1.5s
- [ ] Duration shown in tiny text
- [ ] Multiple timelines stack vertically
- [ ] Source card shows title + domain
- [ ] Source links are clickable
- [ ] Retry clears old timelines
- [ ] Session reload preserves timelines
- [ ] No console errors
- [ ] No visual regressions
