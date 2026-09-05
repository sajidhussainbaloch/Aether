export type ChatRole = "user" | "assistant" | "system";

export type Attachment = {
  name: string;
  mimeType: string;
  data: string;
};

export type ActivityState = "pending" | "running" | "completed" | "failed";

export type ActivityStep = {
  id: string;
  title: string;
  state: ActivityState;
  startedAt?: number;
  completedAt?: number;
};

export type TimelineStatus = "running" | "completed" | "failed";

export type ActivityTimeline = {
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
  description?: string;
};

export type TimelineEvent =
  | { type: "start"; timelineType: string; completedTitle: string; badge?: string; description?: string }
  | { type: "step"; stepId: string; title: string }
  | { type: "complete" }
  | { type: "error"; message: string }
  | { type: "duration"; ms: number; description?: string };

export type TimelineCallback = (event: TimelineEvent) => void;

export type ThinkingPhase = "thinking" | "searching" | "tool_call" | "done";

export type ThinkingPhaseData = {
  content: string;
  startTime: number;
  endTime?: number;
  status: "thinking" | "done";
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  thinking?: string;
  thinkingDurationMs?: number;
  thinkingStatus?: ThinkingPhase;
  thinkingPhases?: ThinkingPhaseData[];
  attachments?: Attachment[];
  citations?: Array<{ title: string; url: string }>;
  providerId?: string;
  modelId?: string;
  subAgent?: string;
  skillDraft?: SkillDraft;
  skillDraftSaved?: boolean;
  searchQuery?: string;
  searchContext?: string;
  timelines?: ActivityTimeline[];
  searchSources?: Array<{ title: string; url: string; snippet?: string }>;
};

export type SkillDraft = {
  name: string;
  description: string;
  systemPrompt: string;
  icon: string;
};

export type ChatSession = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  pinned?: boolean;
  activeSkillIds?: string[];
  webSearchEnabled?: boolean;
};

export type ProviderModel = {
  id: string;
  maxTokens?: number;
  contextWindow?: number;
  supportsVision?: boolean;
};

export type ProviderConfig = {
  id: string;
  label: string;
  enabled: boolean;
  baseUrl: string;
  endpoint: string;
  apiKey: string;
  models: ProviderModel[];
};

export type EngineResult = {
  content: string;
  thinking?: string;
  citations: Array<{ title: string; url: string }>;
  skillDraft?: SkillDraft;
  searchQuery?: string;
};

export type RefinementStatus = {
  round: number;
  phase: "drafting" | "critiquing" | "refining" | "passed" | "failed";
  message?: string;
};

export type RefinementConfig = {
  enabled: boolean;
  maxIterations: number;
  visionProviderId?: string;
  visionModelId?: string;
};


