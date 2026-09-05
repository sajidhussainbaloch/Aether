import type { TimelineCallback } from "./types";

export type TimelineEngine = {
  type: string;
  presentTitle: string;
  pastTitle: string;
  badge: string;
  defaultSteps: string[];
  handler: (params: Record<string, unknown>, onActivity: TimelineCallback) => Promise<string>;
};

const engines = new Map<string, TimelineEngine>();

export function registerEngine(engine: TimelineEngine): void {
  engines.set(engine.type, engine);
}

export function getEngine(type: string): TimelineEngine | undefined {
  return engines.get(type);
}

export function getRegisteredTypes(): string[] {
  return Array.from(engines.keys());
}

export function hasEngine(type: string): boolean {
  return engines.has(type);
}

export function createActivitySteps(stepLabels: string[]): Array<{ id: string; title: string }> {
  return stepLabels.map((label, i) => ({
    id: `step_${i}_${label.toLowerCase().replace(/\s+/g, "_")}`,
    title: label,
  }));
}
