import { ReactNode, useState } from "react";

type SidebarGroupProps = {
  name: string;
  count?: number;
  defaultOpen?: boolean;
  onRename?: (name: string) => void;
  onDelete?: () => void;
  onDrop?: (itemId: string) => void;
  children: ReactNode;
};

export function SidebarGroup({
  name,
  count,
  defaultOpen = true,
  onRename,
  onDelete,
  onDrop,
  children,
}: SidebarGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [dragOver, setDragOver] = useState(false);

  const commitRename = () => {
    const next = draft.trim();
    if (next && next !== name) onRename?.(next);
    else setDraft(name);
    setEditing(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!onDrop) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e: React.DragEvent) => {
    setDragOver(false);
    if (!onDrop) return;
    e.preventDefault();
    const itemId = e.dataTransfer.getData("text/plain");
    if (itemId) onDrop(itemId);
  };

  return (
    <div
      className={`mb-1 rounded-lg transition ${dragOver ? "bg-aether-purple/10 ring-1 ring-aether-purple/40" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="group flex items-center gap-1 px-2 py-1.5">
        <button
          onClick={() => setOpen(!open)}
          className="grid h-4 w-4 place-items-center text-aether-muted/40 hover:text-aether-muted transition"
        >
          <svg
            className={`h-3 w-3 transition ${open ? "rotate-90" : ""}`}
            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>

        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraft(name);
                setEditing(false);
              }
            }}
            className="flex-1 rounded border border-aether-purple/40 bg-aether-bg px-1.5 py-0.5 text-xs outline-none"
          />
        ) : (
          <span
            className="flex-1 text-[10px] uppercase tracking-widest text-aether-muted/50"
            onDoubleClick={() => {
              setDraft(name);
              setEditing(true);
            }}
          >
            {name}
          </span>
        )}

        {count !== undefined && (
          <span className="text-[10px] text-aether-muted/30">{count}</span>
        )}

        <div className="hidden group-hover:flex items-center gap-0.5">
          <button
            onClick={() => {
              setDraft(name);
              setEditing(true);
            }}
            className="grid h-4 w-4 place-items-center rounded text-aether-muted/30 hover:text-aether-text/60"
            title="Rename group"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 20h4l10-10-4-4L4 16v4Z" /><path d="m12 6 4 4" />
            </svg>
          </button>
          {onDelete && (
            <button
              onClick={onDelete}
              className="grid h-4 w-4 place-items-center rounded text-aether-muted/30 hover:text-red-400/60"
              title="Delete group"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>
      {open && <div className="ml-1">{children}</div>}
    </div>
  );
}
