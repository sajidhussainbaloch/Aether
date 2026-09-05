# Aether Desktop — Engine Rebuild Plan v2

## Phase 1: Core Chat Fix
- Smooth streaming (token buffer, 30-50ms emit, typewriter cursor)
- Remove `<thinking>` block UI (keep internal state, thinking invisible)
- Strip raw XML/tool tags from output
- Fix Markdown (tables, spacing, bullets, headings)
- Consolidate duplicate types
- Phase out old Cline engine

## Phase 2: Provider + Embedding Abstraction
- Unified LLM Provider Interface (chat, vision, tool calling)
- Unified Embedding Provider Interface (OpenAI, Voyage, Jina, Nomic, Ollama, Transformers.js)

## Phase 3: Tool Registry
- `registerTool({ name, description, schema, handler })`
- Agent calls `use tool "diagram"` — no hardcoded routing

## Phase 4: Analysis Engine ✅
- `services/analysis-engine/` — types, parser registry, chunker, retriever (BM25), RAG service, analysis agent, cache, context builder
- Text parsers: txt, markdown, html, json, csv, xml
- Code parser: JS/TS/Python/Rust/Go/Java/C++/C#/Ruby/Swift/Kotlin/PHP — regex-based structural extraction (functions, classes, imports, TODOs, comments)
- RAG pipeline: BM25 + optional hybrid re-ranking via embedding provider
- `analyze_file` tool registered in tool registry — LLM can read & analyze files during chat
- Caching: parsed docs cached for 30 min (expires + eviction)

## Phase 5: Vision Engine
- Image chat → OCR → table extraction → object detection → diagram understanding
- Separate vision model selector in Settings

## Phase 6: Hybrid Diagram Engine
- React Flow + ELK.js (primary), D3.js, Excalidraw, draw.io
- AI auto-selects renderer from typed JSON spec

## Phase 7: Document Generation (.NET Sidecar)
- PDF (QuestPDF), PPTX (COM→pptxgenjs), Excel (COM→exceljs), DOCX (COM→docx)
- Bootstrap installer: auto-detect .NET, auto-install if missing, check Office COM

## Phase 8: Agent Engine (Planner + Refinement)
- Thinking → Planning → Tool Selection → Execution → Refinement → Response
- Invisible self-critique loop (max 5 cycles)
- "Thinking..." / "Finalizing response..." status only

## Phase 9: Web Intelligence Engine
- Web Search (SearXNG→DDG→Mojeek), URL reading, crawling, GitHub/Docs/SO/Reddit search

## Phase 10: Memory Engine
- Conversation / Project / User Preferences / Episodic memory
- Uses embedding provider for semantic retrieval

## Phase 11: Workspace Abstraction
- One project: chat, files, diagrams, documents, images, code

## Phase 12: Background Job Queue
- Pending → Running → Completed → Failed → Cancelled
- Cancel/retry per job, progress events to renderer

---

## Execution Order
P1 → P2 → P3 → P4 → P8 → P9 → P5 → P6 → P10 → P7 → P11 → P12
