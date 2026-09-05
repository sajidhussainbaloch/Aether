import { useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useTheme } from "../lib/useTheme";

function extName(lang: string): string {
  const map: Record<string, string> = {
    javascript: "js", typescript: "ts", python: "py", ruby: "rb",
    go: "go", rust: "rs", java: "java", cpp: "cpp", c: "c",
    html: "html", css: "css", json: "json", xml: "xml",
    yaml: "yaml", markdown: "md", bash: "sh", sql: "sql",
  };
  return map[lang] || lang;
}

type CodeBlockProps = {
  language: string;
  value: string;
  onFilePreview?: (code: string, renderedHtml: string, name: string) => void;
  onMarkLine?: (data: { lineNumber: number; code: string; language: string }) => void;
};

export function CodeBlock({ language, value, onFilePreview, onMarkLine }: CodeBlockProps) {
  const { theme } = useTheme();
  const [copied, setCopied] = useState(false);
  const lines = value.split("\n");

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="group relative my-3 overflow-hidden rounded-xl border border-aether-border/40 bg-aether-panel">
      <div className="flex items-center justify-between border-b border-aether-border/30 px-4 py-1.5">
        <span className="text-[10px] uppercase tracking-wider text-aether-muted/50">
          {language || "code"}
        </span>
        <div className="flex items-center gap-2">
          {onFilePreview && (
            <button
              onClick={() => onFilePreview(value, "", `${language || "code"}.${extName(language)}`)}
              className="rounded-md px-2 py-0.5 text-[10px] text-aether-muted/50 transition hover:text-aether-text"
            >
              Preview
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); handleCopy(); }}
            className="rounded-md px-2 py-0.5 text-[10px] text-aether-muted/50 transition hover:text-aether-text"
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>
      <div className="relative">
        <SyntaxHighlighter
          language={language || "text"}
          style={theme === "light" ? oneLight : oneDark}
          customStyle={{
            margin: 0,
            padding: "16px 16px 16px 8px",
            fontSize: "13px",
            background: theme === "light" ? "#f8f8fa" : "#0c0d15",
          }}
          showLineNumbers
          wrapLines
          wrapLongLines
          lineNumberStyle={{ minWidth: "2.5em", paddingRight: "0.5em", color: "rgb(var(--aether-muted))", opacity: 0.3, fontSize: "11px", userSelect: "none", position: "relative" }}
          lineProps={(lineNumber) => ({
            className: "code-line cursor-pointer transition-colors hover:bg-white/[0.03]",
            "data-line": lineNumber,
            onClick: () => {
              const lineCode = lines[lineNumber - 1] || "";
              onMarkLine?.({ lineNumber, code: lineCode, language });
            },
          })}
        >
          {value}
        </SyntaxHighlighter>
      </div>
    </div>
  );
}