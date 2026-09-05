import { create } from "zustand";
import { ProviderConfig, RefinementConfig } from "../services/aether-backend/types";

const STORAGE_KEY = "aether.model.settings.v2";

export type VisionPreprocessingConfig = {
  maxDimension: number;
  stripMetadata: boolean;
  quality: number;
  useCache: boolean;
};

type ModelSettingsStore = {
  providers: ProviderConfig[];
  activeProviderId: string;
  activeModelByProvider: Record<string, string>;
  searchApiKey: string;
  searchEnabled: boolean;
  refinement: RefinementConfig;
  visionEnabled: boolean;
  visionProviderId: string;
  visionModelId: string;
  visionPreprocessing: VisionPreprocessingConfig;
  webSearchEnabled: boolean;
  bootstrap: () => void;
  updateProvider: (providerId: string, patch: Partial<ProviderConfig>) => void;
  setProviderEnabled: (providerId: string, enabled: boolean) => void;
  setActiveProvider: (providerId: string) => void;
  setActiveModel: (providerId: string, modelId: string) => void;
  addModel: (providerId: string) => void;
  updateModel: (providerId: string, modelId: string, patch: { id?: string; contextWindow?: number; supportsVision?: boolean }) => void;
  removeModel: (providerId: string, modelId: string) => void;
  setSearchApiKey: (key: string) => void;
  setSearchEnabled: (enabled: boolean) => void;
  setRefinement: (patch: Partial<RefinementConfig>) => void;
  setVisionEnabled: (enabled: boolean) => void;
  setVisionProvider: (providerId: string) => void;
  setVisionModel: (modelId: string) => void;
  setVisionPreprocessing: (patch: Partial<VisionPreprocessingConfig>) => void;
  setWebSearchEnabled: (enabled: boolean) => void;
};

const defaultProviders: ProviderConfig[] = [
  {
    id: "mistral",
    label: "Mistral",
    enabled: true,
    baseUrl: "https://api.mistral.ai",
    endpoint: "/v1/chat/completions",
    apiKey: "",
    models: [{ id: "mistral-small-latest" }, { id: "mistral-medium-latest" }]
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    enabled: true,
    baseUrl: "https://openrouter.ai/api/v1",
    endpoint: "/chat/completions",
    apiKey: "",
    models: [{ id: "deepseek/deepseek-chat-v3-0324:free" }, { id: "qwen/qwen3-coder:free" }]
  },
  {
    id: "groq",
    label: "Groq",
    enabled: true,
    baseUrl: "https://api.groq.com/openai/v1",
    endpoint: "/chat/completions",
    apiKey: "",
    models: [{ id: "llama-3.1-8b-instant" }, { id: "llama-3.3-70b-versatile" }]
  },
  {
    id: "opencode",
    label: "OpenCode Zen",
    enabled: true,
    baseUrl: "https://opencode.ai/zen/v1",
    endpoint: "/chat/completions",
    apiKey: "",
    models: [{ id: "deepseek-v4-flash-free" }, { id: "big-pickle" }]
  }
];

type PersistState = {
  providers: ProviderConfig[];
  activeProviderId: string;
  activeModelByProvider: Record<string, string>;
  searchApiKey: string;
  searchEnabled: boolean;
  refinement: RefinementConfig;
  visionEnabled: boolean;
  visionProviderId: string;
  visionModelId: string;
  visionPreprocessing: VisionPreprocessingConfig;
  webSearchEnabled: boolean;
};

const defaultVisionPreprocessing: VisionPreprocessingConfig = {
  maxDimension: 4096,
  stripMetadata: true,
  quality: 85,
  useCache: true,
};

function persistAll(): void {
  const s = useModelSettingsStore.getState();
  const state: PersistState = {
    providers: s.providers,
    activeProviderId: s.activeProviderId,
    activeModelByProvider: s.activeModelByProvider,
    searchApiKey: s.searchApiKey,
    searchEnabled: s.searchEnabled,
    refinement: s.refinement,
    visionEnabled: s.visionEnabled,
    visionProviderId: s.visionProviderId,
    visionModelId: s.visionModelId,
    visionPreprocessing: s.visionPreprocessing,
    webSearchEnabled: s.webSearchEnabled,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getInitialModels(): Record<string, string> {
  return Object.fromEntries(defaultProviders.map((provider) => [provider.id, provider.models[0]?.id ?? ""]));
}

export const useModelSettingsStore = create<ModelSettingsStore>((set, get) => ({
  providers: defaultProviders,
  activeProviderId: "mistral",
  activeModelByProvider: getInitialModels(),
  searchApiKey: "",
  searchEnabled: true,
  refinement: { enabled: true, maxIterations: 7, visionProviderId: undefined, visionModelId: undefined },
  visionEnabled: true,
  visionProviderId: "",
  visionModelId: "",
  visionPreprocessing: { ...defaultVisionPreprocessing },
  webSearchEnabled: true,

  bootstrap: () => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<PersistState>;
      set({
        providers: parsed.providers ?? defaultProviders,
        activeProviderId: parsed.activeProviderId ?? "mistral",
        activeModelByProvider: parsed.activeModelByProvider ?? getInitialModels(),
        searchApiKey: parsed.searchApiKey ?? "",
        searchEnabled: parsed.searchEnabled ?? true,
        refinement: parsed.refinement ?? { enabled: true, maxIterations: 7, visionProviderId: undefined, visionModelId: undefined },
        visionEnabled: parsed.visionEnabled ?? true,
        visionProviderId: parsed.visionProviderId ?? "",
        visionModelId: parsed.visionModelId ?? "",
        visionPreprocessing: parsed.visionPreprocessing ?? { ...defaultVisionPreprocessing },
        webSearchEnabled: parsed.webSearchEnabled ?? true,
      });
    } catch {
      /* keep defaults */
    }
  },

  setSearchApiKey: (key) => {
    set({ searchApiKey: key });
    const s = get();
    persistAll();
  },

  setSearchEnabled: (enabled) => {
    set({ searchEnabled: enabled });
    persistAll();
  },

  setRefinement: (patch) => {
    const refinement = { ...get().refinement, ...patch };
    set({ refinement });
    persistAll();
  },

  updateProvider: (providerId, patch) => {
    const providers = get().providers.map((p) => (p.id === providerId ? { ...p, ...patch } : p));
    set({ providers });
    persistAll();
  },

  setProviderEnabled: (providerId, enabled) => {
    const providers = get().providers.map((p) => (p.id === providerId ? { ...p, enabled } : p));
    set({ providers });
    persistAll();
  },

  setActiveProvider: (providerId) => {
    set({ activeProviderId: providerId });
    persistAll();
  },

  setActiveModel: (providerId, modelId) => {
    const next = { ...get().activeModelByProvider, [providerId]: modelId };
    set({ activeModelByProvider: next });
    persistAll();
  },

  addModel: (providerId) => {
    const providers = get().providers.map((p) => {
      if (p.id !== providerId) return p;
      return { ...p, models: [...p.models, { id: "new-model-id", contextWindow: 32000 }] };
    });
    set({ providers });
    persistAll();
  },

  updateModel: (providerId, modelId, patch) => {
    const providers = get().providers.map((p) => {
      if (p.id !== providerId) return p;
      return { ...p, models: p.models.map((m) => (m.id === modelId ? { ...m, ...patch } : m)) };
    });
    const activeModelByProvider = { ...get().activeModelByProvider };
    if (patch.id && activeModelByProvider[providerId] === modelId) {
      activeModelByProvider[providerId] = patch.id;
    }
    set({ providers, activeModelByProvider });
    persistAll();
  },

  removeModel: (providerId, modelId) => {
    const providers = get().providers.map((p) => {
      if (p.id !== providerId) return p;
      const filtered = p.models.filter((m) => m.id !== modelId);
      return { ...p, models: filtered.length > 0 ? filtered : [{ id: "fallback-model" }] };
    });
    const activeModelByProvider = { ...get().activeModelByProvider };
    if (activeModelByProvider[providerId] === modelId) {
      const found = providers.find((p) => p.id === providerId);
      activeModelByProvider[providerId] = found?.models[0]?.id ?? "";
    }
    set({ providers, activeModelByProvider });
    persistAll();
  },

  setVisionEnabled: (enabled) => {
    set({ visionEnabled: enabled });
    persistAll();
  },

  setVisionProvider: (providerId) => {
    set({ visionProviderId: providerId, visionModelId: "" });
    persistAll();
  },

  setVisionModel: (modelId) => {
    set({ visionModelId: modelId });
    persistAll();
  },

  setVisionPreprocessing: (patch) => {
    const visionPreprocessing = { ...get().visionPreprocessing, ...patch };
    set({ visionPreprocessing });
    persistAll();
  },

  setWebSearchEnabled: (enabled) => {
    set({ webSearchEnabled: enabled });
    persistAll();
  },


}));
