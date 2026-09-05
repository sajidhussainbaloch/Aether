import type { AnalysisRequest, AnalysisResult, Chunk } from "./types";
import { parseFile } from "./parserRegistry";
import { chunkDocument } from "./chunker";
import { RagService } from "./ragService";
import { AnalysisCache } from "./cache";
import type { LlmProvider } from "../llm/interface";
import type { EmbeddingProvider } from "../embedding/interface";

const ANALYSIS_PROMPT = `You are a precise document analyst. You have been given the contents of a file and, where available, relevant excerpts retrieved from it.

Answer the user's question based solely on the document content. If the document does not contain enough information to answer, say so clearly.

Document metadata:
- File: {fileName}
- Lines: {lineCount}
- Characters: {charCount}
- Sections: {sectionCount}
- Format: {format}

{context}

Question: {question}

Provide a thorough, well-structured analysis. If the document contains code, explain what it does. If it contains data, identify patterns and insights.`;

export class AnalysisAgent {
  private rag: RagService;
  private cache: AnalysisCache;
  private llmProvider: LlmProvider | null = null;
  private modelId: string = "";

  constructor(embeddingProvider?: EmbeddingProvider | null) {
    this.rag = new RagService(embeddingProvider ?? null);
    this.cache = new AnalysisCache();
  }

  setLlmProvider(provider: LlmProvider | null, modelId?: string): void {
    this.llmProvider = provider;
    if (modelId) this.modelId = modelId;
  }

  setModelId(modelId: string): void {
    this.modelId = modelId;
  }

  setEmbeddingProvider(provider: EmbeddingProvider | null): void {
    this.rag.setEmbeddingProvider(provider);
  }

  private buildCacheKey(req: AnalysisRequest): string {
    return `${req.fileName}:${req.content.length}:${req.question || ""}`;
  }

  async analyze(req: AnalysisRequest): Promise<AnalysisResult> {
    const cacheKey = this.buildCacheKey(req);
    const cached = this.cache.get(cacheKey);

    let document = cached?.document;
    let chunks: Chunk[] | undefined = cached?.chunks;

    // Parse
    if (!cached || !document) {
      try {
        document = parseFile(req.content, req.fileName);
        // Only cache parse results for files > 1KB
        if (req.content.length > 1024 && req.question) {
          chunks = chunkDocument(document);
          this.cache.set(cacheKey, document, chunks);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          document: {
            text: req.content,
            metadata: { fileName: req.fileName, error: msg },
            sections: [],
            headings: [],
            tables: [],
            codeBlocks: [],
            images: [],
            lineCount: req.content.split("\n").length,
            charCount: req.content.length,
          },
          answer: `Failed to parse file: ${msg}`,
          usedRag: false,
          error: msg,
        };
      }
    }

    // If no question, just return the parsed document overview
    if (!req.question?.trim()) {
      const headings = document!.headings.slice(0, 20);
      const codeInfo = document!.codeBlocks.map(
        (b) => `${b.language || "unknown"} (${b.code.split("\n").length} lines)`,
      );
      const overview = [
        `# ${req.fileName}`,
        "",
        `**${document!.lineCount}** lines | **${document!.charCount}** characters`,
        document!.metadata.format ? `Format: ${document!.metadata.format}` : "",
        document!.metadata.language ? `Language: ${document!.metadata.language}` : "",
        "",
        headings.length > 0
          ? `## Sections\n${headings.map((h) => `- ${h}`).join("\n")}`
          : "",
        codeInfo.length > 0 ? `## Code\n${codeInfo.map((c) => `- ${c}`).join("\n")}` : "",
        document!.tables.length > 0
          ? `## Tables (${document!.tables.length})`
          : "",
        document!.codeBlocks.length > 0
          ? `## Code Blocks (${document!.codeBlocks.length})`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      return {
        document: document!,
        answer: overview,
        usedRag: false,
      };
    }

    // Retrieve relevant chunks
    const localChunks = chunks ?? chunkDocument(document!);
    let retrieved = await this.rag.retrieve(req.question, localChunks, {
      topK: 5,
      useEmbeddings: true,
    });

    if (retrieved.length === 0) {
      // Fall back to BM25-only
      retrieved = await this.rag.retrieve(req.question, localChunks, {
        topK: 5,
        useEmbeddings: false,
      });
    }

    const context = retrieved
      .map(
        (r, i) =>
          `[Excerpt ${i + 1}]${r.chunk.metadata.heading ? ` (from "${r.chunk.metadata.heading}")` : ""}:\n${r.chunk.text}`,
      )
      .join("\n\n---\n\n");

    // Generate answer via LLM if available
    if (this.llmProvider && this.modelId) {
      try {
        const prompt = ANALYSIS_PROMPT
          .replace("{fileName}", req.fileName)
          .replace("{lineCount}", String(document!.lineCount))
          .replace("{charCount}", String(document!.charCount))
          .replace("{sectionCount}", String(document!.sections.length))
          .replace("{format}", document!.metadata.format || document!.metadata.language || "text")
          .replace("{context}", context ? `## Relevant excerpts\n\n${context}` : "No relevant excerpts found.")
          .replace("{question}", req.question);

        const response = await this.llmProvider.chatComplete(
          this.modelId,
          [{ role: "user", content: prompt }],
          { temperature: 0.2, maxTokens: 4096 },
        );

        return {
          document: document!,
          answer: response.text || "",
          usedRag: retrieved.length > 0,
          chunksRetrieved: retrieved.length,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          document: document!,
          answer: `Analysis engine encountered an error: ${msg}\n\nFalling back to excerpt-based response.\n\n${context || "No relevant content found."}`,
          usedRag: retrieved.length > 0,
          chunksRetrieved: retrieved.length,
          error: msg,
        };
      }
    }

    // No LLM — return excerpts
    return {
      document: document!,
      answer: context
        ? `Found ${retrieved.length} relevant excerpts:\n\n${context}`
        : "No relevant content found in the document.",
      usedRag: retrieved.length > 0,
      chunksRetrieved: retrieved.length,
    };
  }

  clearCache(): void {
    this.cache.clear();
  }
}
