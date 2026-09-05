import { ReactNode, useEffect, useMemo, useState } from "react";
import { useModelSettingsStore } from "../../store/modelSettingsStore";
import { useSkillStore } from "../../store/skillStore";
import { useMcpStore } from "../../store/mcpStore";
import { useChatStore } from "../../store/chatStore";

import { useTheme } from "../../lib/useTheme";

export type SettingsSection = "general" | "models" | "search" | "skills" | "mcp" | "usage";

type SettingsViewProps = {
  onClose: () => void;
  initialSection?: SettingsSection;
  onOpenSkillCreator: () => void;
};

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: ReactNode }> = [
  {
    id: "general",
    label: "General",
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.7l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.7-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.7.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.7 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.7.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.7-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.7v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1Z"/></svg>
  },
  {
    id: "models",
    label: "Model settings",
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2 3 7l9 5 9-5-9-5Z"/><path d="M3 17l9 5 9-5"/><path d="M3 12l9 5 9-5"/></svg>
  },
  {
    id: "search",
    label: "Web Intelligence",
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
  },
  {
    id: "skills",
    label: "Skills",
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
  },
  {
    id: "mcp",
    label: "MCP Servers",
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
  },

];

export function SettingsView({ onClose, initialSection = "models", onOpenSkillCreator }: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSection>(initialSection);

  const settingsStore = useModelSettingsStore();
  const appTheme = useTheme();
  const {
    providers,
    activeProviderId,
    activeModelByProvider,
    searchApiKey,
    searchEnabled,
    visionEnabled,
    visionProviderId,
    visionModelId,
    visionPreprocessing,
    webSearchEnabled,
    setActiveProvider,
    setActiveModel,
    setProviderEnabled,
    updateProvider,
    addModel,
    updateModel,
    removeModel,
    setSearchApiKey,
    setSearchEnabled,
    setVisionEnabled,
    setVisionProvider,
    setVisionModel,
    setVisionPreprocessing,
    setWebSearchEnabled
  } = settingsStore;

  const { skills, deleteSkill } = useSkillStore();
  const {
    servers,
    addServer,
    updateServer,
    removeServer,
    toggleEnabled
  } = useMcpStore();
  const sessions = useChatStore((state) => state.sessions);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === activeProviderId) ?? providers[0],
    [providers, activeProviderId]
  );

  const selectedModelId = activeModelByProvider[activeProvider?.id ?? ""] ?? activeProvider?.models[0]?.id ?? "";

  return (
    <section className="grid h-full grid-cols-[220px_1fr] gap-4 overflow-hidden">
      <aside className="flex flex-col rounded-xl border border-aether-border/40 bg-aether-panel p-3">
        <button
          onClick={onClose}
          className="mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-aether-muted transition hover:bg-aether-panelSoft hover:text-aether-text"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          Back to workspace
        </button>

        <div className="space-y-0.5">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                section === item.id
                  ? "bg-aether-panelSoft text-aether-text"
                  : "text-aether-muted hover:bg-aether-panelSoft hover:text-aether-text/90"
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="custom-scroll overflow-auto rounded-xl border border-aether-border/40 bg-aether-panel p-5">
        {section === "general" && (
          <div className="fade-in space-y-4">
            <div>
              <h2 className="mb-1 text-xl font-semibold">General</h2>
              <p className="text-sm text-aether-muted">App-level preferences and workspace defaults.</p>
            </div>

            {/* App Theme */}
            <div className="rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-aether-text/90">App Theme</p>
                  <p className="mt-0.5 text-xs text-aether-muted">Switch between dark and light mode.</p>
                </div>
                <select
                  value={appTheme.theme}
                  onChange={(e) => appTheme.setTheme(e.target.value as "dark" | "light")}
                  className="rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-1.5 text-sm outline-none focus:border-aether-purple"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>
            </div>

            {/* Storage */}
            <div className="rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <p className="text-sm text-aether-text/90">Storage</p>
              <p className="mt-1 text-xs text-aether-muted">Chat sessions, model settings, and skills are stored locally on this device.</p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => {
                    if (confirm("Clear all local data? This cannot be undone.")) {
                      localStorage.clear();
                      window.location.reload();
                    }
                  }}
                  className="rounded-lg border border-red-400/30 px-3 py-1.5 text-xs text-red-400/70 hover:border-red-400/60 hover:text-red-400"
                >
                  Clear All Data
                </button>
              </div>
            </div>
          </div>
        )}

        {section === "models" && activeProvider ? (
          <div className="fade-in">
            <h2 className="mb-1 text-xl font-semibold">Model settings</h2>
            <p className="mb-5 text-sm text-aether-muted">Configure providers, API keys, and model lists.</p>

            {/* Provider pills (shared) */}
            <div className="mb-4 flex flex-wrap gap-1.5">
              {providers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setActiveProvider(p.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition ${
                    activeProvider.id === p.id
                      ? "border-aether-purple bg-aether-purple/15 text-aether-text"
                      : "border-aether-border/40 text-aether-muted hover:border-aether-purple/50 hover:text-aether-text"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${p.enabled ? "bg-green-400" : "bg-zinc-600"}`} />
                  {p.label}
                </button>
              ))}
            </div>

            <div className="mb-4 space-y-3 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <h3 className="text-sm font-medium text-aether-text">Chat Default Model</h3>
                  <p className="text-xs text-aether-muted">Default provider and model for the Chat tab. Can be changed per-session in the chat input bar.</p>

                  <Field label="Provider">
                    <select
                      value={activeProviderId}
                      onChange={(e) => setActiveProvider(e.target.value)}
                      className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                    >
                      {providers.filter((p) => p.enabled).map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Model">
                    <select
                      value={selectedModelId}
                      onChange={(e) => setActiveModel(activeProvider.id, e.target.value)}
                      className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                    >
                      {activeProvider.models.map((m) => (
                        <option key={m.id} value={m.id}>{m.id}</option>
                      ))}
                    </select>
                  </Field>

                  <div className="flex items-center justify-between rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2">
                    <div>
                      <p className="text-xs text-aether-muted">Web Search</p>
                      <p className="text-[10px] text-aether-muted/50">Let the model search the web when needed</p>
                    </div>
                    <button
                      onClick={() => settingsStore.setSearchEnabled(!settingsStore.searchEnabled)}
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${
                        settingsStore.searchEnabled
                          ? "border-green-500/60 bg-green-500/15 text-green-300"
                          : "border-aether-border/40 text-aether-muted"
                      }`}
                    >
                      {settingsStore.searchEnabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>

                  <div className="space-y-3 rounded-lg border border-aether-border/40 bg-aether-bg p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-aether-muted">Vision Analysis</p>
                        <p className="text-[10px] text-aether-muted/50">Automatically route image analysis to a dedicated vision model</p>
                      </div>
                      <button
                        onClick={() => setVisionEnabled(!visionEnabled)}
                        className={`rounded-full border px-2.5 py-0.5 text-xs ${
                          visionEnabled
                            ? "border-green-500/60 bg-green-500/15 text-green-300"
                            : "border-aether-border/40 text-aether-muted"
                        }`}
                      >
                        {visionEnabled ? "Enabled" : "Disabled"}
                      </button>
                    </div>

                    {visionEnabled && (
                      <>
                        <Field label="Vision Provider">
                          <select
                            value={visionProviderId}
                            onChange={(e) => setVisionProvider(e.target.value)}
                            className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                          >
                            <option value="">Select a vision provider</option>
                            {providers.filter((p) => p.enabled).map((p) => (
                              <option key={p.id} value={p.id}>{p.label}</option>
                            ))}
                          </select>
                        </Field>

                        {visionProviderId && (
                          <Field label="Vision Model">
                            <select
                              value={visionModelId}
                              onChange={(e) => setVisionModel(e.target.value)}
                              className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                            >
                              <option value="">Select a vision-capable model</option>
                              {(providers.find((p) => p.id === visionProviderId)?.models ?? [])
                                .filter((m) => m.supportsVision !== false)
                                .map((m) => (
                                  <option key={m.id} value={m.id}>{m.id}</option>
                                ))}
                            </select>
                          </Field>
                        )}

                        <div className="border-t border-aether-border/20 pt-2">
                          <p className="mb-2 text-[10px] text-aether-muted/50">Preprocessing</p>
                          <Field label="Max dimension (px)">
                            <input
                              type="number"
                              value={visionPreprocessing.maxDimension}
                              onChange={(e) => setVisionPreprocessing({ maxDimension: parseInt(e.target.value) || 4096 })}
                              className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                              min={256}
                              max={8192}
                            />
                          </Field>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-[10px] text-aether-muted/50">Strip metadata</span>
                            <button
                              onClick={() => setVisionPreprocessing({ stripMetadata: !visionPreprocessing.stripMetadata })}
                              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                                visionPreprocessing.stripMetadata
                                  ? "border-green-500/60 bg-green-500/15 text-green-300"
                                  : "border-aether-border/40 text-aether-muted"
                              }`}
                            >
                              {visionPreprocessing.stripMetadata ? "On" : "Off"}
                            </button>
                          </div>
                          <Field label="Quality (%)">
                            <input
                              type="number"
                              value={visionPreprocessing.quality}
                              onChange={(e) => setVisionPreprocessing({ quality: parseInt(e.target.value) || 85 })}
                              className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none focus:border-aether-purple"
                              min={10}
                              max={100}
                            />
                          </Field>
                        </div>
                      </>
                    )}
                  </div>

              </div>

            {/* -- Provider config (shared) -- */}
            <div className="space-y-4 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold lowercase">{activeProvider.id}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${activeProvider.enabled ? "bg-green-500/20 text-green-300" : "bg-zinc-700/40 text-zinc-400"}`}>
                    {activeProvider.enabled ? "Enabled" : "Disabled"}
                  </span>
                </div>
                <div className="flex gap-2">
                  <ActionBtn onClick={() => setProviderEnabled(activeProvider.id, true)}>Enable</ActionBtn>
                  <ActionBtn onClick={() => setProviderEnabled(activeProvider.id, false)}>Disable</ActionBtn>
                </div>
              </div>

              <Field label="Base URL">
                <TextInput
                  value={activeProvider.baseUrl}
                  onChange={(v) => updateProvider(activeProvider.id, { baseUrl: v })}
                />
              </Field>

              <Field label="API endpoint">
                <TextInput
                  value={activeProvider.endpoint}
                  onChange={(v) => updateProvider(activeProvider.id, { endpoint: v })}
                />
              </Field>

              <Field label="API key">
                <TextInput
                  value={activeProvider.apiKey}
                  onChange={(v) => updateProvider(activeProvider.id, { apiKey: v })}
                  type="password"
                  placeholder="sk-..."
                />
              </Field>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm text-aether-muted">Model list</p>
                  <button
                    onClick={() => addModel(activeProvider.id)}
                    className="flex items-center gap-1 rounded-md border border-aether-border/40 px-2 py-1 text-xs text-aether-muted transition hover:border-aether-purple/60 hover:text-aether-text"
                  >
                    Add model
                  </button>
                </div>

                <div className="space-y-2">
                  {activeProvider.models.map((model) => (
                    <div key={model.id} className="flex items-center gap-2 rounded-lg border border-aether-border/40 bg-aether-bg p-2">
                      <div className="flex flex-1 flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="w-16 shrink-0 text-[10px] text-aether-muted/60">Model ID</span>
                          <input
                            value={model.id}
                            onChange={(e) => updateModel(activeProvider.id, model.id, { id: e.target.value })}
                            className="flex-1 border-b border-transparent bg-transparent px-2 py-0.5 text-sm outline-none focus:border-aether-purple/60"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-16 shrink-0 text-[10px] text-aether-muted/60">Context</span>
                          <input
                            type="number"
                            value={model.contextWindow ?? ""}
                            onChange={(e) =>
                              updateModel(activeProvider.id, model.id, { contextWindow: parseInt(e.target.value) || undefined })
                            }
                            placeholder="32000"
                            className="w-28 border-b border-transparent bg-transparent px-2 py-0.5 text-sm text-aether-muted outline-none focus:border-aether-purple/60"
                          />
                          <span className="text-xs text-aether-muted/40">tokens</span>
                        </div>
                      </div>
                      <button
                        onClick={() => removeModel(activeProvider.id, model.id)}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-aether-border/40 text-red-400/60 transition hover:border-red-400/60 hover:text-red-400"
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {section === "search" && (
          <div className="fade-in space-y-6">
            <div>
              <h2 className="mb-1 text-xl font-semibold">Web Intelligence</h2>
              <p className="mb-5 text-sm text-aether-muted">
                Search the web, read URLs, and retrieve current information. DuckDuckGo works out of the box (no setup needed). Brave Search can be added as a fallback.
              </p>
            </div>

            <div className="space-y-4 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Web search in Chat</span>
                <button
                  onClick={() => setWebSearchEnabled(!webSearchEnabled)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    webSearchEnabled
                      ? "border-green-500/60 bg-green-500/15 text-green-300"
                      : "border-aether-border/40 text-aether-muted hover:border-aether-purple/60"
                  }`}
                >
                  {webSearchEnabled ? "Enabled" : "Disabled"}
                </button>
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <h3 className="text-sm font-medium">Search Provider</h3>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm">DuckDuckGo</span>
                  <p className="text-[10px] text-aether-muted/50">No API key needed — works immediately</p>
                </div>
                <span className="rounded bg-green-500/15 px-2 py-0.5 text-[10px] text-green-300">Default</span>
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <Field label="Brave Search API key (fallback)">
                <TextInput
                  value={searchApiKey}
                  onChange={setSearchApiKey}
                  type="password"
                  placeholder="BSA..."
                />
              </Field>
              <p className="text-[10px] text-aether-muted/50">
                Optional. Used when DuckDuckGo is unavailable. Get a free API key at brave.com/search/api/ (2,000 queries/month).
              </p>
            </div>
          </div>
        )}

        {section === "skills" && (
          <div className="fade-in space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="mb-1 text-xl font-semibold">Skills</h2>
                <p className="text-sm text-aether-muted">Manage built-in and custom behavior skills.</p>
              </div>
              <button
                onClick={onOpenSkillCreator}
                className="rounded-lg border border-aether-border/40 px-3 py-2 text-sm text-aether-muted hover:border-aether-purple/60 hover:text-aether-text"
              >
                Add Skill with AI
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              {skills.map((skill) => (
                <div key={skill.id} className="flex items-center gap-3 rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-aether-border/40 bg-aether-panelSoft text-xs font-semibold text-aether-text">
                    {skill.icon}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-aether-text">{skill.name}</p>
                    <p className="text-xs text-aether-muted">{skill.description}</p>
                  </div>
                  {skill.createdAt !== 0 && (
                    <button
                      onClick={() => deleteSkill(skill.id)}
                      className="rounded-md border border-aether-border/40 px-2 py-1 text-xs text-red-400/70 hover:border-red-400/60 hover:text-red-400"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "mcp" && (
          <div className="fade-in space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="mb-1 text-xl font-semibold">MCP Servers</h2>
                <p className="text-sm text-aether-muted">Manage external MCP endpoints that can be referenced in chat slash commands.</p>
              </div>
              <button
                onClick={() =>
                  addServer({
                    name: "new-server",
                    transport: "http",
                    url: "https://example.com/mcp",
                    enabled: true
                  })
                }
                className="rounded-lg border border-aether-border/40 px-3 py-2 text-sm text-aether-muted hover:border-aether-purple/60 hover:text-aether-text"
              >
                Add MCP Server
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              {servers.length === 0 && (
                <p className="text-sm text-aether-muted">No MCP servers yet. Add one to use /mcp: commands in chat.</p>
              )}

              {servers.map((server) => (
                <div key={server.id} className="space-y-2 rounded-lg border border-aether-border/40 bg-aether-bg p-3">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={server.name}
                      onChange={(e) => updateServer(server.id, { name: e.target.value })}
                      className="w-56 rounded border border-aether-border/40 bg-aether-bg px-2 py-1 text-sm outline-none focus:border-aether-purple"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleEnabled(server.id)}
                        className={`rounded-full border px-2.5 py-0.5 text-xs ${
                          server.enabled
                            ? "border-green-500/60 bg-green-500/15 text-green-300"
                            : "border-aether-border/40 text-aether-muted"
                        }`}
                      >
                        {server.enabled ? "Enabled" : "Disabled"}
                      </button>
                      <button
                        onClick={() => removeServer(server.id)}
                        className="rounded-md border border-aether-border/40 px-2 py-1 text-xs text-red-400/70 hover:border-red-400/60 hover:text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 md:grid-cols-[140px_1fr]">
                    <select
                      value={server.transport}
                      onChange={(e) => updateServer(server.id, { transport: e.target.value as "sse" | "http" | "stdio" })}
                      className="rounded border border-aether-border/40 bg-aether-bg px-2 py-1 text-sm outline-none focus:border-aether-purple"
                    >
                      <option value="http">http</option>
                      <option value="sse">sse</option>
                      <option value="stdio">stdio</option>
                    </select>
                    <input
                      value={server.url}
                      onChange={(e) => updateServer(server.id, { url: e.target.value })}
                      placeholder="https://..."
                      className="rounded border border-aether-border/40 bg-aether-bg px-2 py-1 text-sm outline-none focus:border-aether-purple"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}


        {section === "usage" && (
          <div className="fade-in space-y-4">
            <div>
              <h2 className="mb-1 text-xl font-semibold">Usage</h2>
              <p className="text-sm text-aether-muted">Local usage overview for this workspace profile.</p>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <StatCard label="Sessions" value={sessions.length.toString()} />
              <StatCard
                label="Messages"
                value={sessions.reduce((sum, session) => sum + session.messages.length, 0).toString()}
              />
              <StatCard label="Skills" value={skills.length.toString()} />
            </div>

            <div className="rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
              <p className="text-sm text-aether-text/90">Provider presence in conversation history</p>
              <div className="mt-2 space-y-1 text-xs text-aether-muted">
                {Object.entries(
                  sessions
                    .flatMap((session) => session.messages)
                    .filter((message) => message.role === "assistant")
                    .reduce<Record<string, number>>((acc, message) => {
                      const key = message.providerId ?? "unknown";
                      acc[key] = (acc[key] ?? 0) + 1;
                      return acc;
                    }, {})
                ).map(([providerId, count]) => (
                  <p key={providerId} className="flex items-center justify-between rounded border border-aether-border/40 bg-aether-bg px-2 py-1">
                    <span>{providerId}</span>
                    <span>{count}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-aether-border/40 bg-aether-panelSoft p-4">
      <p className="text-xs uppercase tracking-widest text-aether-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-aether-text">{value}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <p className="text-xs text-aether-muted">{label}</p>
      {children}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  type = "text",
  placeholder
}: {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      type={type}
      placeholder={placeholder}
      className="w-full rounded-lg border border-aether-border/40 bg-aether-bg px-3 py-2 text-sm outline-none transition focus:border-aether-purple"
    />
  );
}

function ActionBtn({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-md border border-aether-border/40 px-3 py-1 text-xs text-aether-muted transition hover:border-aether-purple/60 hover:text-aether-text"
    >
      {children}
    </button>
  );
}
