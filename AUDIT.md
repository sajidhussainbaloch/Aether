# Aether Desktop — Codebase Audit

## Stack
- **Shell**: Electron 33 + TypeScript, `contextIsolation: true`, `nodeIntegration: false`
- **UI**: React 18 + Vite 6 + TailwindCSS 3 + Zustand 4
- **Build**: `electron-builder` (NSIS), TypeScript compiled via `tsc` for main/preload, Vite for renderer
- **Typography**: Space Grotesk (UI), JetBrains Mono (code)
- **Design**: Dark-first (`#0B0B0F`), purple accent (`#8B5CF6`), custom Tailwind theme

## Folder Structure
```
Aether/
├── src/
│   ├── main/main.ts          # Electron main process (IPC handlers)
│   ├── preload/index.ts      # Context bridge (exposes window.aether API)
│   └── renderer/
│       ├── App.tsx            # Root: tab routing (mode state), chat send logic
│       ├── main.tsx           # React entry point
│       ├── views/
│       │   ├── ChatView.tsx       # Full chat UI (messages, input, skills, sub-agent)
│       │   ├── CodeView.tsx       # Code agent UI (workspace selector, task stream)
│       │   ├── CoworkView.tsx     # Placeholder with mock document content
│       │   └── settings/
│       │       └── SettingsView.tsx  # Full settings (models, search, skills, MCP, code)
│       ├── components/
│       │   ├── TopBar.tsx          # App header with mode tabs
│       │   ├── WorkspaceSidebar.tsx # Left sidebar (chat sessions + workspaces)
│       │   ├── CodeTaskStream.tsx   # Code agent input/output panel
│       │   ├── BashCommand.tsx, FileTree.tsx, FileWorkbench.tsx, DiffStatsPanel.tsx,
│       │   │   CodeInput.tsx, LeftRail.tsx, Mascot.tsx, WorkspaceRail.tsx
│       ├── store/
│       │   ├── chatStore.ts        # Chat sessions & messages (Zustand + localStorage)
│       │   ├── codeStore.ts        # Workspaces, file tabs, stats
│       │   ├── modelSettingsStore.ts # Providers, API keys, models
│       │   ├── codeSettingsStore.ts # Cline engine settings (plan/act models, safety)
│       │   ├── skillStore.ts       # Built-in + custom skills
│       │   └── mcpStore.ts         # MCP server definitions
│       ├── lib/
│       │   ├── chatEngine.ts       # Core chat completion (multi-provider OpenAI-compat)
│       │   ├── clineEngine.ts      # Cline agent loop (plan/act modes, tool-calling)
│       │   ├── chatTypes.ts        # Chat message/session/provider types
│       │   ├── codeTypes.ts        # Workspace/file types
│       │   ├── codeSettingsTypes.ts # Cline settings types
│       │   └── webSearch.ts        # DuckDuckGo + Brave web search
│       └── styles/
│           └── globals.css         # Tailwind base, animations, scrollbar
```

## Existing AI Integrations

### Chat Engine (`src/renderer/lib/chatEngine.ts`)
- Custom multi-provider chat completion via OpenAI-compatible REST API
- Supports Mistral, OpenRouter, Groq, OpenCode Zen providers
- Features: system prompt building, failover between providers, skill creator mode, web search context injection, sub-agent task runner
- No streaming — all requests are single-shot POST with full response

### Code Engine (`src/renderer/lib/clineEngine.ts`)
- Custom agent loop called "Cline" (named after the VS Code extension)
- Two modes: Plan (generates a plan) + Act (executes a plan via tool-calling loop)
- Tool calls: bash, readFile, writeFile, listDir, searchFiles, subAgent, askQuestion, attemptCompletion
- All LLM calls via `window.aether.httpRequest` (IPC to main process fetch)
- No streaming — iterative loop with callLLM + tool execution

### Cowork View (`src/renderer/views/CoworkView.tsx`)
- Pure placeholder with mock document content ("Market_Analysis_Q4.doc")
- Static HTML with no interactive functionality

## Current Architecture
- App.tsx owns `mode` state (Chat/Cowork/Code) and routes between views
- Chat send logic lives in App.tsx (handleSend, handleRunSubAgent, failover)
- SettingsView.tsx handles all configuration screens
- No dedicated service layer — chat/engine logic is in lib/ directly
