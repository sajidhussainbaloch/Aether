import { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, safeStorage } from "electron";
import { spawn } from "node:child_process";
import { readFile, readdir, stat, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import JSZip from "jszip";
import { analyzeImages, clearCache as clearVisionCache } from "./vision-engine";
import type { VisionAnalysisRequest, VisionProgress } from "./vision-engine/types";
import { initialize as initWebEngine, webSearch, readUrl, cancelSearch, clearCache as clearWebCache } from "./web-engine";
import type { WebProgress } from "./web-engine/types";

declare const process: NodeJS.Process & {
  env: NodeJS.ProcessEnv & { VITE_DEV_SERVER_URL?: string };
};

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

function resolveIconPath(): string {
  const devPath = path.join(process.cwd(), "public", "logo-64.png");
  const packagedPath = path.join(app.getAppPath(), "public", "logo-64.png");
  return app.isPackaged ? packagedPath : devPath;
}

function setupTray(): void {
  const icon = nativeImage.createFromPath(resolveIconPath());
  tray = new Tray(icon);
  tray.setToolTip("Aether Desktop");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "Show Aether",
        click: () => {
          if (!mainWindow) return;
          mainWindow.show();
          mainWindow.focus();
        }
      },
      {
        label: "Quit",
        click: () => app.quit()
      }
    ])
  );
  tray.on("click", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.focus();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    frame: true,
    autoHideMenuBar: true,
    icon: resolveIconPath(),
    backgroundColor: "#0B0B0F",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
  setupTray();

  initWebEngine(app.getPath("userData"));

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  tray?.destroy();
});

// ── Generic IPC ──────────────────────────────────────────
ipcMain.handle("aether:ping", () => "pong");



// ── PDF text extraction ─────────────────────────────────────
function extractPdfText(buffer: Buffer): string {
  try {
    const pdfStr = buffer.toString("latin1");
    const lines: string[] = [];

    const objRegex = /(\d+ \d+ obj[\s\S]*?endobj)/g;
    const objects: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = objRegex.exec(pdfStr)) !== null) {
      objects.push(match[1]);
    }

    const streamRegex = /stream\n([\s\S]*?)endstream/g;

    for (const obj of objects) {
      const isFlate = /\/Filter\s*\/FlateDecode/i.test(obj);
      const streamMatch = streamRegex.exec(obj);
      if (!streamMatch) continue;

      let raw = streamMatch[1].trim();

      if (isFlate) {
        try {
          const compressed = Buffer.from(raw, "latin1");
          const decompressed = zlib.inflateSync(compressed);
          raw = decompressed.toString("latin1");
        } catch {
          continue;
        }
      }

      // Normalize positioning operators into newlines
      let normalized = raw
        .replace(/\bT\*\b/g, "\n")
        .replace(/(-?[\d.]+)\s+(-?[\d.]+)\s+Td\b/g, "\n")
        .replace(/(-?[\d.]+)\s+(-?[\d.]+)\s+TD\b/g, "\n")
        .replace(/'\s*\(/g, "\n(")
        .replace(/"\s*\(/g, "\n(");

      const btEtRegex = /BT\s*([\s\S]*?)\s*ET/g;
      let btMatch: RegExpExecArray | null;
      while ((btMatch = btEtRegex.exec(normalized)) !== null) {
        const block = btMatch[1];

        const tjRegex = /\(((?:[^()\\]|\\.)*)\)\s*Tj/g;
        let tjMatch: RegExpExecArray | null;
        while ((tjMatch = tjRegex.exec(block)) !== null) {
          let text = tjMatch[1].replace(/\\(.)/g, "$1").replace(/\\n/g, "\n");
          if (text.trim()) lines.push(text);
        }

        const tjArrayRegex = /\[([\s\S]*?)\]\s*TJ/g;
        let tjArrayMatch: RegExpExecArray | null;
        while ((tjArrayMatch = tjArrayRegex.exec(block)) !== null) {
          const parts: string[] = [];
          const itemRegex = /\(((?:[^()\\]|\\.)*)\)/g;
          let itemMatch: RegExpExecArray | null;
          while ((itemMatch = itemRegex.exec(tjArrayMatch[1])) !== null) {
            const text = itemMatch[1].replace(/\\(.)/g, "$1").replace(/\\n/g, "\n");
            if (text.trim()) parts.push(text);
          }
          if (parts.length) lines.push(parts.join(""));
        }
      }
    }

    const result = lines.join("\n").trim();
    return result || "[PDF text extraction returned no content]";
  } catch (err) {
    return `[PDF text extraction failed: ${err instanceof Error ? err.message : String(err)}]`;
  }
}

// ── Office document text extraction (DOCX/XLSX/PPTX) ─────
function extractXmlText(xml: string, tag: string): string[] {
  const results: string[] = [];
  const regex = new RegExp(`<${tag}[^>]*>([^<]+)</${tag}>`, "g");
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const text = match[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c))).trim();
    if (text) results.push(text);
  }
  return results;
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const docFile = zip.file("word/document.xml");
    if (!docFile) return "[DOCX: no document.xml found]";
    const xml = await docFile.async("text");
    const paragraphs: string[] = [];
    const pRegex = /<w:p[ >][\s\S]*?<\/w:p>/g;
    let pMatch: RegExpExecArray | null;
    while ((pMatch = pRegex.exec(xml)) !== null) {
      const texts = extractXmlText(pMatch[0], "w:t");
      if (texts.length) paragraphs.push(texts.join(""));
    }
    return paragraphs.join("\n").trim() || "[DOCX: no text content found]";
  } catch (err) {
    return `[DOCX extraction error: ${err instanceof Error ? err.message : String(err)}]`;
  }
}

async function extractXlsxText(buffer: Buffer): Promise<string> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    // Shared strings
    const sharedStringsFile = zip.file("xl/sharedStrings.xml");
    const sharedStrings: string[] = [];
    if (sharedStringsFile) {
      const ssXml = await sharedStringsFile.async("text");
      const texts = extractXmlText(ssXml, "t");
      sharedStrings.push(...texts);
    }

    // Sheet files
    const lines: string[] = [];
    const sheetFiles = Object.keys(zip.files).filter((f) => f.startsWith("xl/worksheets/sheet") && f.endsWith(".xml")).sort();
    for (const sf of sheetFiles) {
      const sheetName = sf.replace("xl/worksheets/", "").replace(".xml", "");
      const file = zip.file(sf);
      if (!file) continue;
      const xml = await file.async("text");
      const rowRegex = /<row[ >][\s\S]*?<\/row>/g;
      let rowMatch: RegExpExecArray | null;
      while ((rowMatch = rowRegex.exec(xml)) !== null) {
        const cellRegex = /<c[ >][\s\S]*?<\/c>/g;
        const cells: string[] = [];
        let cellMatch: RegExpExecArray | null;
        while ((cellMatch = cellRegex.exec(rowMatch[0])) !== null) {
          const vMatch = cellMatch[0].match(/<v>([^<]*)<\/v>/);
          const tMatch = cellMatch[0].match(/<t>([^<]*)<\/t>/);
          const isStr = /t\s*=\s*["']s["']/.test(cellMatch[0]);
          if (isStr && vMatch) {
            const idx = parseInt(vMatch[1], 10);
            cells.push(sharedStrings[idx] ?? `[ref ${idx}]`);
          } else if (tMatch) {
            cells.push(tMatch[1]);
          } else if (vMatch) {
            cells.push(vMatch[1]);
          }
        }
        if (cells.length) lines.push(cells.join("\t"));
      }
    }

    return lines.join("\n").trim() || "[XLSX: no text content found]";
  } catch (err) {
    return `[XLSX extraction error: ${err instanceof Error ? err.message : String(err)}]`;
  }
}

async function extractPptxText(buffer: Buffer): Promise<string> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files).filter((f) => f.startsWith("ppt/slides/slide") && f.endsWith(".xml")).sort();
    const slides: string[] = [];

    for (const sf of slideFiles) {
      const file = zip.file(sf);
      if (!file) continue;
      const xml = await file.async("text");
      const slideNum = sf.match(/slide(\d+)/)?.[1] ?? "?";
      const texts = extractXmlText(xml, "a:t");
      if (texts.length) {
        slides.push(`--- Slide ${slideNum} ---`);
        slides.push(texts.join("\n"));
      }
    }

    return slides.join("\n\n").trim() || "[PPTX: no text content found]";
  } catch (err) {
    return `[PPTX extraction error: ${err instanceof Error ? err.message : String(err)}]`;
  }
}

// ── File system: read text file ──────────────────────────
ipcMain.handle("aether:fs:readTextFile", async (_evt, filePath: string) => {
  try {
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB for text; PDFs can be larger
    const s = await stat(filePath);
    if (s.size > MAX_SIZE) {
      return { ok: false, error: "File too large (max 10MB)", truncated: true, content: "" };
    }
    const ext = path.extname(filePath).toLowerCase();
    const buffer = await readFile(filePath);
    switch (ext) {
      case ".pdf": {
        const content = extractPdfText(buffer);
        return { ok: true, content, truncated: false };
      }
      case ".docx":
      case ".xlsx":
      case ".pptx": {
        const extractors: Record<string, (b: Buffer) => Promise<string>> = {
          ".docx": extractDocxText,
          ".xlsx": extractXlsxText,
          ".pptx": extractPptxText,
        };
        const content = await extractors[ext](buffer);
        return { ok: true, content, truncated: false };
      }
      default: {
        const content = buffer.toString("utf8");
        return { ok: true, content, truncated: false };
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return { ok: false, error: message, content: "" };
  }
});



// ── Legacy handlers ──────────────────────────────────────
ipcMain.handle("aether:keys:store", (_evt, keyName: string, value: string) => {
  if (!safeStorage.isEncryptionAvailable()) {
    return { ok: false, message: "OS encryption unavailable." };
  }
  const encrypted = safeStorage.encryptString(value);
  return { ok: true, keyName, bytes: encrypted.byteLength };
});

ipcMain.handle("aether:file:pick", async () => {
  const result = await dialog.showOpenDialog({
    properties: ["openFile", "multiSelections"],
    filters: [{ name: "All Files", extensions: ["*"] }],
  });
  if (result.canceled) return [];
  return result.filePaths;
});

const MIME_MAP: Record<string, string> = {
  // Images
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  ico: "image/x-icon", bmp: "image/bmp",
  // Documents
  txt: "text/plain", md: "text/markdown", mdx: "text/mdx",
  html: "text/html", htm: "text/html", xhtml: "application/xhtml+xml",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv", tsv: "text/tab-separated-values",
  xml: "application/xml", json: "application/json", jsonc: "application/json",
  yaml: "application/x-yaml", yml: "application/x-yaml",
  toml: "application/toml", ini: "text/plain", cfg: "text/plain",
  // Code
  js: "text/javascript", jsx: "text/javascript", mjs: "text/javascript",
  ts: "text/typescript", tsx: "text/typescript", mts: "text/typescript", cts: "text/typescript",
  py: "text/x-python", pyw: "text/x-python",
  rs: "text/x-rust", go: "text/x-go",
  java: "text/x-java", kt: "text/x-kotlin", kts: "text/x-kotlin",
  cs: "text/x-csharp", fs: "text/x-fsharp",
  cpp: "text/x-c++", cxx: "text/x-c++", cc: "text/x-c++", c: "text/x-c", h: "text/x-c-header", hpp: "text/x-c++-header",
  swift: "text/x-swift", rb: "text/x-ruby", php: "text/x-php",
  scala: "text/x-scala", dart: "text/x-dart", lua: "text/x-lua",
  r: "text/x-r", pl: "text/x-perl", pm: "text/x-perl",
  sh: "application/x-sh", bash: "application/x-sh", zsh: "application/x-sh",
  ps1: "text/x-powershell", bat: "application/x-bat", cmd: "application/x-bat",
  sql: "text/x-sql",
  // Config
  env: "text/plain", editorconfig: "text/plain", gitignore: "text/plain",
  dockerignore: "text/plain", dockerfile: "text/plain",
  // Other
  css: "text/css", scss: "text/x-scss", less: "text/x-less",
  log: "text/plain",
};

const IMAGE_EXTS = new Set(["jpg", "jpeg", "png", "gif", "webp", "bmp", "ico"]);

const OFFICE_EXTRACTORS: Record<string, (b: Buffer) => Promise<string>> = {
  pdf: async (b) => extractPdfText(b),
  docx: extractDocxText,
  xlsx: extractXlsxText,
  pptx: extractPptxText,
};

ipcMain.handle("aether:file:read", async (_evt, filePath: string) => {
  try {
    const buffer = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase().replace(".", "");
    const mimeType = MIME_MAP[ext] ?? "application/octet-stream";

    let data: string;
    if (IMAGE_EXTS.has(ext)) {
      data = buffer.toString("base64");
    } else if (OFFICE_EXTRACTORS[ext]) {
      const text = await OFFICE_EXTRACTORS[ext](buffer);
      const MAX_TEXT_CHARS = 200_000;
      data = text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) + `\n\n[File truncated — ${text.length - MAX_TEXT_CHARS} characters omitted]` : text;
    } else {
      const text = buffer.toString("utf8");
      const MAX_TEXT_CHARS = 100_000;
      data = text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) + `\n\n[File truncated — ${text.length - MAX_TEXT_CHARS} characters omitted]` : text;
    }

    return { name: path.basename(filePath), mimeType, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { name: path.basename(filePath), mimeType: "text/plain", data: `[File read error: ${msg}]` };
  }
});

ipcMain.handle(
  "aether:http:request",
  async (
    _evt,
    req: { url: string; method?: string; headers?: Record<string, string>; body?: string }
  ) => {
    try {
      const response = await fetch(req.url, {
        method: req.method ?? "GET",
        headers: req.headers ?? {},
        body: req.body
      });

      const text = await response.text();
      return {
        ok: response.ok,
        status: response.status,
        text,
        networkError: false
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown network error";
      return {
        ok: false,
        status: 0,
        text: message,
        networkError: true
      };
    }
  }
);

// Streaming HTTP request handler (SSE chunks sent back via events)
const activeStreams = new Map<string, AbortController>();

ipcMain.on(
  "aether:http:request:stream",
  async (event, req: { id: string; url: string; method?: string; headers?: Record<string, string>; body?: string }) => {
    const abortController = new AbortController();
    activeStreams.set(req.id, abortController);

    try {
      const response = await fetch(req.url, {
        method: req.method ?? "GET",
        headers: req.headers ?? {},
        body: req.body,
        signal: abortController.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        event.reply("aether:http:stream:chunk", {
          id: req.id,
          done: true,
          error: `HTTP ${response.status}: ${text.slice(0, 400)}`,
        });
        activeStreams.delete(req.id);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        event.reply("aether:http:stream:chunk", {
          id: req.id,
          done: true,
          error: "Stream not supported",
        });
        activeStreams.delete(req.id);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6).trim();
              if (data === "[DONE]") continue;
              event.reply("aether:http:stream:chunk", {
                id: req.id,
                data,
              });
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          event.reply("aether:http:stream:chunk", { id: req.id, done: true, error: "Cancelled" });
          activeStreams.delete(req.id);
          return;
        }
        throw err;
      }

      event.reply("aether:http:stream:chunk", { id: req.id, done: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown network error";
      event.reply("aether:http:stream:chunk", { id: req.id, done: true, error: msg });
    }
    activeStreams.delete(req.id);
  }
);

ipcMain.on("aether:http:stream:cancel", (_event, id: string) => {
  const controller = activeStreams.get(id);
  if (controller) {
    controller.abort();
    activeStreams.delete(id);
  }
});

// ── Vision Engine ──────────────────────────────────────────
ipcMain.handle("aether:vision:analyze", async (event, request: VisionAnalysisRequest) => {
  const sendProgress = (status: VisionProgress) => {
    event.sender.send("aether:vision:progress", status);
  };

  try {
    return await analyzeImages(request, sendProgress);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false, error: msg,
      summary: "", description: "", ocrText: "", tables: [],
      detectedObjects: [], diagrams: [], metadata: {
        format: "", width: 0, height: 0, sizeBytes: 0, preprocessedSizeBytes: 0,
      },
      confidence: 0, provider: "", model: "", cached: false,
    };
  }
});

ipcMain.handle("aether:vision:clearCache", () => {
  clearVisionCache();
  return { ok: true };
});

// ── Web Intelligence Engine ─────────────────────────────────
ipcMain.handle("aether:web:search", async (event, request) => {
  const sendProgress = (status: WebProgress) => {
    event.sender.send("aether:web:progress", status);
  };
  try {
    return await webSearch(request, sendProgress);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
});

ipcMain.handle("aether:web:readUrl", async (event, request) => {
  const sendProgress = (status: WebProgress) => {
    event.sender.send("aether:web:progress", status);
  };
  try {
    return await readUrl(request, sendProgress);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
});

ipcMain.handle("aether:web:cancel", () => {
  cancelSearch();
  return { ok: true };
});

ipcMain.handle("aether:web:clearCache", () => {
  clearWebCache();
  return { ok: true };
});