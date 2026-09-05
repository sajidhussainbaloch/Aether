import type { ParsedDocument, ParsedSection, ParsedCodeBlock } from "../types";

type LangConfig = {
  extensions: string[];
  singleComment: string[];
  multiComment: [string, string][];
  keywords: string[];
};

const LANG_CONFIGS: Record<string, LangConfig> = {
  javascript: {
    extensions: ["js", "jsx", "mjs", "cjs"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["function", "class", "const", "let", "var", "import", "export", "return", "if", "else", "for", "while", "async", "await"],
  },
  typescript: {
    extensions: ["ts", "tsx", "mts", "cts"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["function", "class", "const", "let", "var", "import", "export", "return", "if", "else", "for", "while", "async", "await", "interface", "type", "enum"],
  },
  python: {
    extensions: ["py", "pyw"],
    singleComment: ["#"],
    multiComment: [['"""', '"""'], ["'''", "'''"]],
    keywords: ["def", "class", "import", "from", "return", "if", "elif", "else", "for", "while", "async", "await", "with", "try", "except", "raise"],
  },
  rust: {
    extensions: ["rs"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["fn", "struct", "enum", "impl", "trait", "pub", "use", "mod", "let", "mut", "return", "if", "else", "for", "while", "async", "await"],
  },
  go: {
    extensions: ["go"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["func", "struct", "interface", "type", "package", "import", "return", "if", "else", "for", "range", "defer", "go"],
  },
  java: {
    extensions: ["java"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["class", "interface", "enum", "public", "private", "protected", "static", "void", "return", "import", "package", "extends", "implements"],
  },
  cpp: {
    extensions: ["cpp", "cxx", "cc", "c", "h", "hpp"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["class", "struct", "enum", "namespace", "using", "template", "void", "int", "return", "if", "else", "for", "while", "auto", "const", "static", "public", "private", "protected"],
  },
  csharp: {
    extensions: ["cs"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["class", "struct", "enum", "interface", "namespace", "using", "void", "int", "string", "return", "if", "else", "for", "foreach", "while", "async", "await", "public", "private", "protected", "static"],
  },
  ruby: {
    extensions: ["rb"],
    singleComment: ["#"],
    multiComment: [["=begin", "=end"]],
    keywords: ["def", "class", "module", "require", "include", "extend", "return", "if", "elsif", "else", "for", "while", "each", "do", "end"],
  },
  swift: {
    extensions: ["swift"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["func", "class", "struct", "enum", "protocol", "extension", "import", "return", "if", "else", "for", "while", "guard", "let", "var", "public", "private", "internal"],
  },
  kotlin: {
    extensions: ["kt", "kts"],
    singleComment: ["//"],
    multiComment: [["/*", "*/"]],
    keywords: ["fun", "class", "data", "object", "interface", "enum", "sealed", "package", "import", "return", "if", "else", "for", "while", "val", "var", "public", "private", "internal"],
  },
  php: {
    extensions: ["php"],
    singleComment: ["//", "#"],
    multiComment: [["/*", "*/"]],
    keywords: ["function", "class", "interface", "trait", "namespace", "use", "require", "include", "return", "if", "else", "foreach", "for", "while", "public", "private", "protected", "static"],
  },
};

const LANG_BY_EXT = new Map<string, string>();
for (const [lang, cfg] of Object.entries(LANG_CONFIGS)) {
  for (const ext of cfg.extensions) {
    LANG_BY_EXT.set(ext, lang);
  }
}

function detectLanguage(fileName: string): string | undefined {
  const ext = fileName.split(".").pop()?.toLowerCase();
  return ext ? LANG_BY_EXT.get(ext) : undefined;
}

function extractDefinitions(content: string, config: LangConfig): ParsedSection[] {
  const sections: ParsedSection[] = [];
  const lines = content.split("\n");

  let inMultiComment = false;
  let multiCommentEnd = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (inMultiComment) {
      if (trimmed.includes(multiCommentEnd)) {
        inMultiComment = false;
      }
      continue;
    }

    for (const [start, end] of config.multiComment) {
      if (trimmed.includes(start)) {
        if (!trimmed.includes(end)) {
          inMultiComment = true;
          multiCommentEnd = end;
        }
        break;
      }
    }

    const stripped = config.singleComment.reduce((s, c) => {
      const idx = s.indexOf(c);
      return idx >= 0 ? s.slice(0, idx) : s;
    }, trimmed);

    for (const keyword of config.keywords) {
      const kwRegex = new RegExp(`\\b${keyword}\\b\\s+(\\w+)`);
      const match = stripped.match(kwRegex);
      if (match) {
        sections.push({
          heading: `${keyword} ${match[1]}`,
          level: keyword === "class" || keyword === "interface" || keyword === "struct" || keyword === "enum" ? 2 : 3,
          text: `Line ${i + 1}: ${trimmed}`,
        });
      }
    }
  }

  return sections;
}

function extractImports(content: string, config: LangConfig): string[] {
  const imports: string[] = [];
  const lines = content.split("\n");

  const importPatterns: [RegExp, (m: RegExpExecArray) => string][] = [
    [/^import\s+(?:type\s+)?\{[^}]+\}\s+from\s+['"]([^'"]+)['"]/gm, (m) => m[0].trim()],
    [/^import\s+(?:\w+\s+)?from\s+['"]([^'"]+)['"]/gm, (m) => m[0].trim()],
    [/^import\s+(?:static\s+)?['"]([^'"]+)['"]/gm, (m) => m[0].trim()],
    [/^#\s*include\s+[<"]([^>"]+)[>"]/gm, (m) => m[0].trim()],
    [/^use\s+[\w:]+/gm, (m) => m[0].trim()],
    [/^require\s+['"]([^'"]+)['"]/gm, (m) => m[0].trim()],
    [/^import\s+[\w.]+/gm, (m) => m[0].trim()],
    [/^package\s+[\w.]+/gm, (m) => m[0].trim()],
    [/^from\s+[\w.]+\s+import\s+/gm, (m) => m[0].trim()],
  ];

  for (const [pattern, extract] of importPatterns) {
    const matches = content.matchAll(pattern);
    for (const m of matches) {
      imports.push(extract(m));
    }
  }

  return imports;
}

function extractTodos(content: string): string[] {
  const todos: string[] = [];
  const lines = content.split("\n");
  const regex = /\b(TODO|FIXME|HACK|XXX|BUG|OPTIMIZE|WORKAROUND)\b[:]?\s*(.*)/gi;

  for (let i = 0; i < lines.length; i++) {
    const match = regex.exec(lines[i]);
    if (match) {
      todos.push(`Line ${i + 1}: ${match[0].trim()}`);
    }
  }

  return todos;
}

function extractComments(content: string, config: LangConfig): string[] {
  const comments: string[] = [];
  const lines = content.split("\n");
  let inBlock = false;
  let blockAccum = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (inBlock) {
      blockAccum += line + "\n";
      for (const [, end] of config.multiComment) {
        if (line.includes(end)) {
          comments.push(blockAccum.trim());
          blockAccum = "";
          inBlock = false;
        }
      }
      continue;
    }

    for (const marker of config.singleComment) {
      const idx = line.indexOf(marker);
      if (idx >= 0) {
        const comment = line.slice(idx + marker.length).trim();
        if (comment) comments.push(comment);
        break;
      }
    }

    for (const [start, end] of config.multiComment) {
      if (line.includes(start)) {
        if (line.includes(end)) {
          const inner = line.slice(line.indexOf(start) + start.length, line.indexOf(end)).trim();
          if (inner) comments.push(inner);
        } else {
          inBlock = true;
          blockAccum = line.slice(line.indexOf(start) + start.length) + "\n";
        }
        break;
      }
    }
  }

  return comments;
}

export function parseCode(content: string, fileName: string): ParsedDocument {
  const lang = detectLanguage(fileName) || "text";
  const config = LANG_CONFIGS[lang];
  const lines = content.split("\n");

  const definitions: ParsedSection[] = config ? extractDefinitions(content, config) : [];
  const imports = config ? extractImports(content, config) : [];
  const todos = extractTodos(content);
  const comments = config ? extractComments(content, config) : [];

  const codeBlock: ParsedCodeBlock = { language: lang, code: content };
  const sections: ParsedSection[] = [...definitions];

  const importsText = imports.length ? `\n\nImports:\n${imports.join("\n")}` : "";
  const todosText = todos.length ? `\n\nMarkers:\n${todos.join("\n")}` : "";
  const extractedText = [content, importsText, todosText].join("").trim();

  return {
    text: extractedText,
    metadata: {
      fileName,
      language: lang,
      definitions: String(definitions.length),
      imports: String(imports.length),
      todos: String(todos.length),
      comments: String(comments.length),
    },
    sections,
    headings: definitions.map((d) => d.heading || "").filter(Boolean),
    tables: [],
    codeBlocks: [codeBlock],
    images: [],
    lineCount: lines.length,
    charCount: content.length,
  };
}
