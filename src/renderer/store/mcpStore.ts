import { create } from "zustand";

export type McpServer = {
  id: string;
  name: string;
  transport: "sse" | "http" | "stdio";
  url: string;
  command?: string;
  enabled: boolean;
  createdAt: number;
};

const STORAGE_KEY = "aether.mcp.servers.v1";

type McpStore = {
  servers: McpServer[];
  bootstrap: () => void;
  addServer: (server: Omit<McpServer, "id" | "createdAt">) => void;
  updateServer: (id: string, patch: Partial<Omit<McpServer, "id" | "createdAt">>) => void;
  removeServer: (id: string) => void;
  toggleEnabled: (id: string) => void;
};

function makeId(): string {
  return `mcp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function persist(servers: McpServer[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(servers));
}

export const useMcpStore = create<McpStore>((set, get) => ({
  servers: [],

  bootstrap: () => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const servers = JSON.parse(raw) as McpServer[];
      set({ servers });
    } catch {
      /* keep defaults */
    }
  },

  addServer: (partial) => {
    const server: McpServer = { ...partial, id: makeId(), createdAt: Date.now() };
    const servers = [...get().servers, server];
    set({ servers });
    persist(servers);
  },

  updateServer: (id, patch) => {
    const servers = get().servers.map((server) => (server.id === id ? { ...server, ...patch } : server));
    set({ servers });
    persist(servers);
  },

  removeServer: (id) => {
    const servers = get().servers.filter((server) => server.id !== id);
    set({ servers });
    persist(servers);
  },

  toggleEnabled: (id) => {
    const servers = get().servers.map((server) => (server.id === id ? { ...server, enabled: !server.enabled } : server));
    set({ servers });
    persist(servers);
  }
}));
