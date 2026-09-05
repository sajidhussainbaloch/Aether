import { create } from "zustand";
import { ChatMessage, ChatSession } from "../services/aether-backend/types";

const STORAGE_KEY = "aether.chat.sessions.v2";

export type SessionGroup = {
  id: string;
  name: string;
  sessionIds: string[];
};

type ChatStore = {
  sessions: ChatSession[];
  activeSessionId: string | null;
  groups: SessionGroup[];
  bootstrap: () => void;
  createSession: () => string;
  setActiveSession: (sessionId: string) => void;
  appendMessage: (sessionId: string, message: ChatMessage) => void;
  updateMessage: (sessionId: string, messageId: string, patch: Partial<ChatMessage>) => void;
  updateSessionTitle: (sessionId: string, title: string) => void;
  setSessionSkillIds: (sessionId: string, skillIds: string[]) => void;
  setSessionWebSearchEnabled: (sessionId: string, enabled: boolean) => void;
  deleteSession: (sessionId: string) => void;
  togglePin: (sessionId: string) => void;
  clearAll: () => void;
  addGroup: (name: string) => string;
  renameGroup: (groupId: string, name: string) => void;
  deleteGroup: (groupId: string) => void;
  moveSessionToGroup: (sessionId: string, groupId: string | null) => void;
  pendingInput: string | null;
  setPendingInput: (text: string | null) => void;
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function persist(sessions: ChatSession[], activeSessionId: string | null, groups: SessionGroup[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessions, activeSessionId, groups }));
}

function defaultSession(): ChatSession {
  const now = Date.now();
  return {
    id: makeId("session"),
    title: "New chat",
    createdAt: now,
    updatedAt: now,
    messages: [],
    pinned: false,
    activeSkillIds: [],
  };
}

function sortSessions(sessions: ChatSession[]): ChatSession[] {
  return [...sessions].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return b.updatedAt - a.updatedAt;
  });
}

export const useChatStore = create<ChatStore>((set, get) => ({
  sessions: [],
  activeSessionId: null,
  groups: [],
  pendingInput: null,

  bootstrap: () => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const session = defaultSession();
      set({ sessions: [session], activeSessionId: session.id, groups: [] });
      persist([session], session.id, []);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as {
        sessions?: ChatSession[];
        activeSessionId?: string | null;
        groups?: SessionGroup[];
      };
      const sessions = parsed.sessions && parsed.sessions.length > 0 ? parsed.sessions : [defaultSession()];
      const active = parsed.activeSessionId ?? sessions[0].id;
      set({ sessions, activeSessionId: active, groups: parsed.groups ?? [] });
    } catch {
      const session = defaultSession();
      set({ sessions: [session], activeSessionId: session.id, groups: [] });
      persist([session], session.id, []);
    }
  },

  createSession: () => {
    const session = defaultSession();
    const sessions = sortSessions([session, ...get().sessions]);
    set({ sessions, activeSessionId: session.id });
    persist(sessions, session.id, get().groups);
    return session.id;
  },

  setActiveSession: (sessionId) => {
    set({ activeSessionId: sessionId });
    persist(get().sessions, sessionId, get().groups);
  },

  appendMessage: (sessionId, message) => {
    const sessions = sortSessions(
      get().sessions.map((session) => {
        if (session.id !== sessionId) return session;
        return { ...session, messages: [...session.messages, message], updatedAt: Date.now() };
      })
    );
    set({ sessions });
    persist(sessions, get().activeSessionId, get().groups);
  },

  updateSessionTitle: (sessionId, title) => {
    const sessions = sortSessions(
      get().sessions.map((session) =>
        session.id === sessionId ? { ...session, title, updatedAt: Date.now() } : session
      )
    );
    set({ sessions });
    persist(sessions, get().activeSessionId, get().groups);
  },

  updateMessage: (sessionId, messageId, patch) => {
    const sessions = get().sessions.map((session) => {
      if (session.id !== sessionId) return session;
      return { ...session, messages: session.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)) };
    });
    set({ sessions });
    persist(sessions, get().activeSessionId, get().groups);
  },

  setSessionSkillIds: (sessionId, skillIds) => {
    const sessions = get().sessions.map((session) =>
      session.id === sessionId ? { ...session, activeSkillIds: skillIds, updatedAt: Date.now() } : session
    );
    set({ sessions });
    persist(sessions, get().activeSessionId, get().groups);
  },

  setSessionWebSearchEnabled: (sessionId, enabled) => {
    const sessions = get().sessions.map((session) =>
      session.id === sessionId ? { ...session, webSearchEnabled: enabled, updatedAt: Date.now() } : session
    );
    set({ sessions });
    persist(sessions, get().activeSessionId, get().groups);
  },

  deleteSession: (sessionId) => {
    const remaining = get().sessions.filter((s) => s.id !== sessionId);
    const nextSessions = remaining.length > 0 ? remaining : [defaultSession()];
    const nextActive = get().activeSessionId === sessionId ? nextSessions[0].id : get().activeSessionId;
    const groups = get().groups.map((g) => ({
      ...g,
      sessionIds: g.sessionIds.filter((id) => id !== sessionId),
    }));
    set({ sessions: nextSessions, activeSessionId: nextActive, groups });
    persist(nextSessions, nextActive, groups);
  },

  togglePin: (sessionId) => {
    const sessions = sortSessions(
      get().sessions.map((s) => (s.id === sessionId ? { ...s, pinned: !s.pinned } : s))
    );
    set({ sessions });
    persist(sessions, get().activeSessionId, get().groups);
  },

  clearAll: () => {
    const session = defaultSession();
    set({ sessions: [session], activeSessionId: session.id, groups: [] });
    persist([session], session.id, []);
  },

  addGroup: (name) => {
    const id = makeId("group");
    const groups = [...get().groups, { id, name, sessionIds: [] }];
    set({ groups });
    persist(get().sessions, get().activeSessionId, groups);
    return id;
  },

  renameGroup: (groupId, name) => {
    const groups = get().groups.map((g) => (g.id === groupId ? { ...g, name } : g));
    set({ groups });
    persist(get().sessions, get().activeSessionId, groups);
  },

  deleteGroup: (groupId) => {
    const groups = get().groups.filter((g) => g.id !== groupId);
    set({ groups });
    persist(get().sessions, get().activeSessionId, groups);
  },

  moveSessionToGroup: (sessionId, groupId) => {
    const groups = get().groups.map((g) => ({
      ...g,
      sessionIds: g.sessionIds.filter((id) => id !== sessionId),
    }));
    if (groupId) {
      groups.find((g) => g.id === groupId)?.sessionIds.push(sessionId);
    }
    set({ groups });
    persist(get().sessions, get().activeSessionId, groups);
  },

  setPendingInput: (text) => {
    set({ pendingInput: text });
  },
}));
