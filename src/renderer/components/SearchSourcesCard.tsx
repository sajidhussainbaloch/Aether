import { useState, useMemo } from "react";

type SourceItem = {
  title: string;
  url: string;
  snippet?: string;
};

type Props = {
  sources: SourceItem[];
  query?: string;
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function Favicon({ url }: { url: string }) {
  const domain = useMemo(() => extractDomain(url), [url]);
  const [src] = useState(`https://www.google.com/s2/favicons?domain=${domain}&sz=32`);
  const [error, setError] = useState(false);

  if (error) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-aether-muted/40 shrink-0">
        <circle cx="12" cy="12" r="10"/>
        <line x1="2" y1="12" x2="22" y2="12"/>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      </svg>
    );
  }

  return (
    <img
      src={src}
      alt=""
      className="h-3.5 w-3.5 rounded-sm shrink-0"
      onError={() => setError(true)}
    />
  );
}

export function SearchSourcesCard({ sources, query }: Props) {
  const [showAll, setShowAll] = useState(false);

  if (sources.length === 0) return null;
  const visible = showAll ? sources : sources.slice(0, 5);
  const remaining = sources.length - 5;

  return (
    <div className="mt-2 rounded-lg border border-aether-border/30 overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-aether-border/20 bg-aether-panel/50 px-3 py-2">
        <span className="truncate text-xs font-medium text-aether-text/80">
          {query || "Search results"}
        </span>
        <span className="shrink-0 text-[10px] text-aether-muted/60">
          {sources.length} {sources.length === 1 ? "result" : "results"}
        </span>
      </div>
      <div className="flex flex-col gap-0.5 px-3 py-2">
        {visible.map((s, i) => (
          <a
            key={i}
            href={s.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-aether-panel/50 transition-colors"
          >
            <Favicon url={s.url} />
            <div className="min-w-0 flex-1">
              <span className="text-xs text-aether-text/80 transition-colors block truncate">
                {s.title}
              </span>
              {s.snippet && (
                <span className="text-[10px] text-aether-muted/50 leading-relaxed line-clamp-1 block">
                  {s.snippet.slice(0, 200)}
                </span>
              )}
            </div>
            <span className="text-[10px] text-aether-muted/40 shrink-0">
              {extractDomain(s.url)}
            </span>
          </a>
        ))}
        {remaining > 0 && !showAll && (
          <button
            onClick={() => setShowAll(true)}
            className="pt-0.5 text-[10px] text-aether-muted/40 hover:text-aether-muted/70 text-left cursor-pointer transition-colors"
          >
            +{remaining} more {remaining === 1 ? "result" : "results"}
          </button>
        )}
      </div>
    </div>
  );
}