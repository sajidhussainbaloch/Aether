import type { ActivityTimeline, ActivityStep, TimelineEvent, TimelineStatus } from "./types";
import { getTimelineTitle, getTimelineBadge } from "../../components/timelineTitles";

function makeId(): string {
  return `tl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export class ActivityTracker {
  private timelines: Map<string, ActivityTimeline> = new Map();
  private idStack: string[] = [];

  handleEvent(event: TimelineEvent): void {
    switch (event.type) {
      case "start": {
        const id = makeId();
        this.idStack.push(id);
        this.timelines.set(id, {
          id,
          type: event.timelineType,
          title: event.completedTitle,
          completedTitle: event.completedTitle,
          status: "running",
          steps: [],
          startedAt: Date.now(),
          badge: event.badge ?? getTimelineBadge(event.timelineType),
          description: event.description,
        });
        break;
      }
      case "step": {
        const tl = this.getCurrent();
        if (!tl) return;
        const existing = tl.steps.findIndex((s) => s.id === event.stepId);
        if (existing >= 0) {
          const steps = [...tl.steps];
          steps[existing] = { ...steps[existing], title: event.title, state: "completed" as const, completedAt: Date.now() };
          this.timelines.set(tl.id, { ...tl, steps });
        } else {
          this.timelines.set(tl.id, {
            ...tl,
            steps: [
              ...tl.steps.map((s) => (s.state === "running" ? { ...s, state: "completed" as const, completedAt: Date.now() } : s)),
              { id: event.stepId, title: event.title, state: "running" as const, startedAt: Date.now() },
            ],
          });
        }
        break;
      }
      case "complete": {
        const tl = this.getCurrent();
        if (!tl) return;
        const now = Date.now();
        this.timelines.set(tl.id, {
          ...tl,
          title: getTimelineTitle(tl.type, "completed"),
          status: "completed",
          completedAt: now,
          durationMs: now - tl.startedAt,
          steps: tl.steps.map((s) => (s.state === "running" ? { ...s, state: "completed" as const, completedAt: now } : s)),
        });
        break;
      }
      case "error": {
        const tl = this.getCurrent();
        if (!tl) return;
        const now = Date.now();
        this.timelines.set(tl.id, {
          ...tl,
          title: getTimelineTitle(tl.type, "failed"),
          status: "failed",
          completedAt: now,
          durationMs: now - tl.startedAt,
          error: event.message,
          steps: tl.steps.map((s) =>
            s.state === "running" ? { ...s, state: "failed" as const, completedAt: now } : s
          ),
        });
        break;
      }
      case "duration": {
        const tl = this.getCurrent();
        if (!tl) return;
        this.timelines.set(tl.id, { ...tl, durationMs: event.ms });
        break;
      }
    }
  }

  start(type: string, completedTitle: string, badge?: string): string {
    const id = makeId();
    this.idStack.push(id);
    this.timelines.set(id, {
      id,
      type,
      title: getTimelineTitle(type, "running"),
      completedTitle,
      status: "running",
      steps: [],
      startedAt: Date.now(),
      badge: badge ?? getTimelineBadge(type),
    });
    return id;
  }

  step(timelineId: string, stepId: string, title: string): void {
    const tl = this.timelines.get(timelineId);
    if (!tl) return;
    const existing = tl.steps.findIndex((s) => s.id === stepId);
    if (existing >= 0) {
      const steps = [...tl.steps];
      steps[existing] = { ...steps[existing], title, state: "completed" as const, completedAt: Date.now() };
      this.timelines.set(tl.id, { ...tl, steps });
    } else {
      this.timelines.set(tl.id, {
        ...tl,
        steps: [
          ...tl.steps.map((s) => (s.state === "running" ? { ...s, state: "completed" as const, completedAt: Date.now() } : s)),
          { id: stepId, title, state: "running" as const, startedAt: Date.now() },
        ],
      });
    }
  }

  complete(timelineId: string): void {
    const tl = this.timelines.get(timelineId);
    if (!tl) return;
    const now = Date.now();
    this.timelines.set(tl.id, {
      ...tl,
      title: getTimelineTitle(tl.type, "completed"),
      status: "completed",
      completedAt: now,
      durationMs: now - tl.startedAt,
      steps: tl.steps.map((s) => (s.state === "running" ? { ...s, state: "completed" as const, completedAt: now } : s)),
    });
  }

  fail(timelineId: string, error: string): void {
    const tl = this.timelines.get(timelineId);
    if (!tl) return;
    const now = Date.now();
    this.timelines.set(tl.id, {
      ...tl,
      title: getTimelineTitle(tl.type, "failed"),
      status: "failed",
      completedAt: now,
      durationMs: now - tl.startedAt,
      error,
      steps: tl.steps.map((s) =>
        s.state === "running" ? { ...s, state: "failed" as const, completedAt: now } : s
      ),
    });
  }

  getAll(): ActivityTimeline[] {
    return Array.from(this.timelines.values());
  }

  getLatest(): ActivityTimeline | null {
    if (this.idStack.length === 0) return null;
    return this.timelines.get(this.idStack[this.idStack.length - 1]) ?? null;
  }

  reset(): void {
    this.timelines.clear();
    this.idStack = [];
  }

  private getCurrent(): ActivityTimeline | undefined {
    if (this.idStack.length === 0) return undefined;
    return this.timelines.get(this.idStack[this.idStack.length - 1]);
  }
}
