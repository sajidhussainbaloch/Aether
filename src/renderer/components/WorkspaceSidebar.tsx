import { useEffect, useMemo, useRef, useState } from "react";
import { ChatSession } from "../services/aether-backend/types";
import { SidebarGroup } from "./SidebarGroup";
import { useChatStore, SessionGroup } from "../store/chatStore";

type Mode = "Chat";

type WorkspaceSidebarProps = {
  mode: Mode;
  chatSessions: ChatSession[];
  activeSessionId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNewChat: () => void;
  onSelectChat: (sessionId: string) => void;
  onRenameChat: (sessionId: string, title: string) => void;
  onDeleteChat: (sessionId: string) => void;
  onTogglePin: (sessionId: string) => void;
  onOpenSettings: () => void;
};

export function WorkspaceSidebar({
  mode,
  chatSessions,
  activeSessionId,
  collapsed,
  onToggleCollapse,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat,
  onTogglePin,
  onOpenSettings,
}: WorkspaceSidebarProps) {
  const [hoveredChatId, setHoveredChatId] = useState<string | null>(null);

  const chatStore = useChatStore();

  const pinned = useMemo(() => chatSessions.filter((s) => s.pinned), [chatSessions]);
  const recents = useMemo(() => chatSessions.filter((s) => !s.pinned), [chatSessions]);

  const ungroupedSessions = useMemo(
    () => recents.filter((s) => !chatStore.groups.some((g) => g.sessionIds.includes(s.id))),
    [recents, chatStore.groups]
  );

  return (
    <aside className={`flex h-full flex-col border-r border-aether-border/40 bg-aether-bg transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${collapsed ? "w-[74px] p-2" : "w-[280px] p-3"}`}>
      {/* Header */}
      <div className={`mb-3 flex items-center ${collapsed ? "justify-center" : "justify-between"}`}>
        {!collapsed && (
          <div className="flex items-center gap-2 px-1">
            <img src="/logo-64.png" alt="Aether" className="h-6 w-6 rounded" />
            <span className="text-sm font-semibold text-aether-text/80">Sessions</span>
          </div>
        )}
        <button
          onClick={onToggleCollapse}
          className="grid h-8 w-8 place-items-center rounded-lg border border-aether-border/40 text-aether-muted hover:border-aether-purple/60 hover:text-aether-text"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transition-transform ${collapsed ? "" : "rotate-180"}`}><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
        </button>
      </div>

      {/* ── CHAT SESSIONS ── */}
      {!collapsed && (
        <div className="custom-scroll flex-1 overflow-auto space-y-2">
          <button
            onClick={onNewChat}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-aether-border/40 bg-transparent px-3 py-2 text-sm text-aether-muted transition hover:border-aether-purple/60 hover:text-aether-text"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            New Chat
          </button>

          {pinned.length > 0 && (
            <SidebarGroup name="Pinned" count={pinned.length}>
              {pinned.map((session) => (
                <SessionRow
                  key={session.id}
                  id={session.id}
                  label={session.title}
                  pinned
                  active={activeSessionId === session.id}
                  hovered={hoveredChatId === session.id}
                  onHover={setHoveredChatId}
                  onSelect={() => onSelectChat(session.id)}
                  onRename={(title) => onRenameChat(session.id, title)}
                  onDelete={() => onDeleteChat(session.id)}
                  onTogglePin={() => onTogglePin(session.id)}
                />
              ))}
            </SidebarGroup>
          )}

          {chatStore.groups.map((group) => {
            const groupSessions = chatSessions.filter((s) => group.sessionIds.includes(s.id));
            return (
              <SidebarGroup
                key={group.id}
                name={group.name}
                count={groupSessions.length}
                onRename={(name) => chatStore.renameGroup(group.id, name)}
                onDelete={() => chatStore.deleteGroup(group.id)}
                onDrop={(sessionId) => chatStore.moveSessionToGroup(sessionId, group.id)}
              >
                {groupSessions.length === 0 ? (
                  <p className="px-3 py-2 text-[11px] text-aether-muted/40 italic">Drag sessions here</p>
                ) : (
                  groupSessions.map((session) => (
                    <SessionRow
                      key={session.id}
                      id={session.id}
                      label={session.title}
                      pinned={session.pinned ?? false}
                      active={activeSessionId === session.id}
                      hovered={hoveredChatId === session.id}
                      onHover={setHoveredChatId}
                      onSelect={() => onSelectChat(session.id)}
                      onRename={(title) => onRenameChat(session.id, title)}
                      onDelete={() => onDeleteChat(session.id)}
                      onTogglePin={() => onTogglePin(session.id)}
                    />
                  ))
                )}
              </SidebarGroup>
            );
          })}

          {ungroupedSessions.length > 0 && (
            <SidebarGroup name="Recent" count={ungroupedSessions.length} onDrop={(sessionId) => chatStore.moveSessionToGroup(sessionId, null)}>
              {ungroupedSessions.map((session) => (
                <SessionRow
                  key={session.id}
                  id={session.id}
                  label={session.title}
                  pinned={session.pinned ?? false}
                  active={activeSessionId === session.id}
                  hovered={hoveredChatId === session.id}
                  onHover={setHoveredChatId}
                  onSelect={() => onSelectChat(session.id)}
                  onRename={(title) => onRenameChat(session.id, title)}
                  onDelete={() => onDeleteChat(session.id)}
                  onTogglePin={() => onTogglePin(session.id)}
                />
              ))}
            </SidebarGroup>
          )}

          {chatSessions.length === 0 && (
            <p className="px-2 py-4 text-center text-xs text-aether-muted/60">No sessions yet.</p>
          )}

          <GroupCreateInput onAdd={(name) => chatStore.addGroup(name)} />
        </div>
      )}

      {/* Collapsed fallback */}
      {collapsed && (
        <div className="flex flex-1 flex-col items-center gap-2 pt-2">
          <button
            onClick={onNewChat}
            className="grid h-9 w-9 place-items-center rounded-lg border border-aether-border/40 text-aether-muted transition hover:border-aether-purple/60 hover:text-aether-text"
            title="New chat"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          </button>
        </div>
      )}

      {/* Settings */}
      <div className={`mt-auto space-y-1 border-t border-aether-border/30 pt-3 text-sm ${collapsed ? "flex justify-center" : ""}`}>
        <button
          onClick={onOpenSettings}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-aether-muted transition hover:bg-aether-panelSoft hover:text-aether-text ${collapsed ? "justify-center w-full" : "w-full"}`}
          title="Settings"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.7l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.7-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.7.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.7 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.7.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.7-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.7v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1Z" />
          </svg>
          {!collapsed && "Settings"}
        </button>
      </div>
    </aside>
  );
}

// ── GroupCreateInput ──

function GroupCreateInput({ onAdd }: { onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const commit = () => {
    const name = draft.trim();
    if (name) {
      onAdd(name);
      setDraft("");
      setOpen(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-aether-border/30 px-3 py-2 text-xs text-aether-muted/50 hover:border-aether-purple/40 hover:text-aether-muted transition"
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
        Add group
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-lg border border-aether-purple/40 bg-aether-bg px-2 py-1">
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") { setOpen(false); setDraft(""); }
        }}
        onBlur={() => { if (!draft.trim()) setOpen(false); }}
        placeholder="Group name"
        className="flex-1 bg-transparent px-1 py-1 text-xs outline-none placeholder:text-aether-muted/30"
      />
      <button onClick={commit} disabled={!draft.trim()} className="rounded px-2 py-0.5 text-[10px] text-aether-purple hover:bg-aether-purple/20 disabled:opacity-30">
        Add
      </button>
    </div>
  );
}

// ── SessionRow ──

function SessionRow({
  id,
  label,
  pinned,
  active,
  hovered,
  onHover,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
}: {
  id: string;
  label: string;
  pinned: boolean;
  active: boolean;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onTogglePin: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(label);

  const commitRename = () => {
    const next = titleDraft.trim();
    if (next && next !== label) onRename(next);
    else setTitleDraft(label);
    setEditing(false);
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={`group relative flex items-center rounded-lg transition ${
        active ? "bg-aether-panelSoft text-aether-text" : "text-aether-muted hover:bg-aether-panelSoft hover:text-aether-text/90"
      }`}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
    >
      {editing ? (
        <input
          autoFocus
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitRename();
            if (e.key === "Escape") { setTitleDraft(label); setEditing(false); }
          }}
          className="mx-2 my-1 w-full rounded border border-aether-purple/40 bg-aether-bg px-2 py-1 text-sm outline-none"
        />
      ) : (
        <button
          onClick={onSelect}
          onDoubleClick={() => setEditing(true)}
          className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap px-3 py-2 text-left text-sm"
          title={label}
        >
          {pinned && (
            <svg className="mr-1.5 inline-block h-3 w-3 align-[-2px] text-aether-purple" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M9 3h6l-1.2 5.2 3.6 3.3v1H6.6v-1l3.6-3.3L9 3Z" /><path d="m12 12.5 0 8" />
            </svg>
          )}
          {label}
        </button>
      )}

      {(hovered || active) && (
        <div className="fade-in flex items-center gap-0.5 pr-1.5">
          <button onClick={(e) => { e.stopPropagation(); onTogglePin(); }} title={pinned ? "Unpin" : "Pin"} className="grid h-6 w-6 place-items-center rounded text-aether-muted transition hover:text-aether-purple">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 3h6l-1.2 5.2 3.6 3.3v1H6.6v-1l3.6-3.3L9 3Z" /><path d="m12 12.5 0 8" /></svg>
          </button>
          <button onClick={(e) => { e.stopPropagation(); setTitleDraft(label); setEditing(true); }} title="Rename" className="grid h-6 w-6 place-items-center rounded text-aether-muted transition hover:text-aether-text">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 20h4l10-10-4-4L4 16v4Z" /><path d="m12 6 4 4" /></svg>
          </button>
          <button onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Delete" className="grid h-6 w-6 place-items-center rounded text-aether-muted transition hover:text-red-400">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}


