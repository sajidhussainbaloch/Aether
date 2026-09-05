import { useTheme } from "../lib/useTheme";

type Mode = "Chat";

type TopBarProps = {
  activeMode: Mode;
  onModeChange: (mode: Mode) => void;
  onOpenSettings: () => void;
};

export function TopBar({ activeMode, onModeChange, onOpenSettings }: TopBarProps) {
  const { theme, toggleTheme } = useTheme();
  const modes: Mode[] = ["Chat"];
  return (
    <header className="border-b border-aether-border/40 bg-aether-bg/90 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo-64.png" alt="Aether" className="h-7 w-7 rounded-md" />
            <span className="text-xl font-semibold">Aether AI</span>
          </div>
          <nav className="rounded-xl border border-aether-border/40 bg-aether-panel p-1">
            {modes.map((mode) => (
              <button
                key={mode}
                onClick={() => onModeChange(mode)}
                className={`rounded-lg px-4 py-1.5 text-sm transition ${
                  activeMode === mode
                    ? "bg-gradient-to-r from-aether-purple to-aether-purpleDeep text-white shadow-glow"
                    : "text-aether-muted hover:text-aether-text"
                }`}
              >
                {mode}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="grid h-9 w-9 place-items-center rounded-full border border-aether-border/40 bg-aether-panel text-sm text-aether-muted transition hover:border-aether-purple/70 hover:text-aether-text"
          >
            {theme === "dark" ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>
          <button
            onClick={onOpenSettings}
            title="Settings"
            className="grid h-9 w-9 place-items-center rounded-full border border-aether-border/40 bg-aether-panel text-sm text-aether-muted transition hover:border-aether-purple/70 hover:text-aether-text"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.7l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.7-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.7.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.7 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.7.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.7-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.7v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1Z"/></svg>
          </button>
          <button className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-aether-border/40 bg-gradient-to-r from-aether-purple to-aether-purpleDeep text-white" title="Profile">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </button>
        </div>
      </div>
    </header>
  );
}