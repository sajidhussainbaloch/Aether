import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";
import { toPng, toSvg } from "html-to-image";
import { useTheme } from "../lib/useTheme";

type MermaidDiagramProps = {
  code: string;
  title?: string;
  onPreview?: (code: string, renderedHtml: string, name: string) => void;
};

export function MermaidDiagram({ code, title, onPreview }: MermaidDiagramProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const renderedSvgRef = useRef("");

  useEffect(() => {
    const t = theme;
    mermaid.initialize({
      theme: t === "light" ? "neutral" : "dark",
      themeVariables: t === "light"
        ? {
            primaryColor: "#ffffff",
            primaryTextColor: "#1a1a2e",
            primaryBorderColor: "#7c3aed",
            lineColor: "#7c3aed",
            secondaryColor: "#f0f0f4",
            tertiaryColor: "#f5f5f8",
            fontFamily: "JetBrains Mono, monospace",
            fontSize: "13px",
          }
        : {
            primaryColor: "#1e1e2e",
            primaryTextColor: "#f4f4f6",
            primaryBorderColor: "#8b5cf6",
            lineColor: "#8b5cf6",
            secondaryColor: "#17171c",
            tertiaryColor: "#0b0b0f",
            fontFamily: "JetBrains Mono, monospace",
            fontSize: "13px",
          },
      flowchart: { useMaxWidth: true, htmlLabels: true, curve: "basis" },
      sequence: { showSequenceNumbers: true },
    });
    if (!containerRef.current || !code.trim()) return;
    const id = `mermaid-${Date.now()}`;
    mermaid
      .render(id, code)
      .then(({ svg }) => {
        if (containerRef.current) {
          containerRef.current.innerHTML = svg;
          renderedSvgRef.current = svg;
          setRendered(true);
          setError(null);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to render diagram");
        setRendered(false);
      });
  }, [code, theme]);

  const handleDownloadPng = async () => {
    if (!containerRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(containerRef.current, { quality: 1, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `${title || "diagram"}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSvg = async () => {
    if (!containerRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toSvg(containerRef.current, { pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `${title || "diagram"}.svg`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  if (error) {
    return (
      <div className="my-3 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-300/70">
        Diagram render error: {error}
      </div>
    );
  }

  return (
    <div className="my-4 rounded-xl border border-aether-border/40 bg-aether-panel overflow-hidden">
      {(title || rendered) && (
        <div className="flex items-center justify-between border-b border-aether-border/30 px-4 py-2">
          {title ? (
            <span className="text-xs font-medium text-aether-muted/70">{title}</span>
          ) : (
            <span />
          )}
          {rendered && (
            <div className="flex gap-1.5">
              <button
                onClick={handleDownloadSvg}
                disabled={downloading}
                className="rounded-md border border-aether-border/40 px-2 py-1 text-[10px] text-aether-muted hover:border-aether-purple/60 hover:text-aether-text transition disabled:opacity-50"
              >
                SVG
              </button>
              <button
                onClick={handleDownloadPng}
                disabled={downloading}
                className="rounded-md border border-aether-border/40 px-2 py-1 text-[10px] text-aether-muted hover:border-aether-purple/60 hover:text-aether-text transition disabled:opacity-50"
              >
                PNG
              </button>
            </div>
          )}
        </div>
      )}
      <div className="flex items-center justify-center p-4 overflow-auto cursor-pointer" onClick={() => onPreview?.(code, renderedSvgRef.current, title || "diagram")}>
        <div ref={svgRef}>
          <div ref={containerRef} className="mermaid-container" />
        </div>
        {!rendered && !error && (
          <div className="flex items-center gap-2 text-xs text-aether-muted/50">
            <span className="inline-block h-2 w-2 rounded-full bg-aether-purple animate-pulse" />
            Rendering diagram...
          </div>
        )}
      </div>
    </div>
  );
}
