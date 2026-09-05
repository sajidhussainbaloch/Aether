import { contextBridge, ipcRenderer } from "electron";

type ReadTextFileResponse = {
  ok: boolean;
  content: string;
  error?: string;
  truncated?: boolean;
};

const api = {
  ping: async (): Promise<string> => ipcRenderer.invoke("aether:ping"),

  // File system APIs
  readTextFile: async (filePath: string): Promise<ReadTextFileResponse> =>
    ipcRenderer.invoke("aether:fs:readTextFile", filePath),

  // Legacy APIs
  storeKey: async (keyName: string, value: string) => ipcRenderer.invoke("aether:keys:store", keyName, value),
  pickFiles: async (): Promise<string[]> => ipcRenderer.invoke("aether:file:pick"),
  readFile: async (filePath: string): Promise<{ name: string; mimeType: string; data: string }> =>
    ipcRenderer.invoke("aether:file:read", filePath),
  httpRequest: async (req: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  }): Promise<{ ok: boolean; status: number; text: string; networkError: boolean }> =>
    ipcRenderer.invoke("aether:http:request", req),

  httpRequestStream: (
    req: { id: string; url: string; method?: string; headers?: Record<string, string>; body?: string },
    onChunk: (chunk: { id: string; data?: string; done?: boolean; error?: string }) => void
  ) => {
    lastStreamId = req.id;
    const handler = (_event: unknown, data: { id: string; data?: string; done?: boolean; error?: string }) => {
      onChunk(data);
      if (data.done || data.error) {
        ipcRenderer.removeListener("aether:http:stream:chunk", handler);
      }
    };
    ipcRenderer.on("aether:http:stream:chunk", handler);
    ipcRenderer.send("aether:http:request:stream", req);
  },

  stopStreaming: () => {
    if (lastStreamId) {
      ipcRenderer.send("aether:http:stream:cancel", lastStreamId);
      lastStreamId = "";
    }
  },

  // Vision Engine API
  visionAnalyze: (request: any, onProgress?: (status: any) => void): Promise<any> => {
    if (onProgress) {
      const handler = (_event: unknown, status: any) => onProgress(status);
      ipcRenderer.on("aether:vision:progress", handler);
      return ipcRenderer.invoke("aether:vision:analyze", request).finally(() => {
        ipcRenderer.removeListener("aether:vision:progress", handler);
      });
    }
    return ipcRenderer.invoke("aether:vision:analyze", request);
  },
  visionClearCache: async (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("aether:vision:clearCache"),

  // Web Intelligence Engine API
  webSearch: (request: any, onProgress?: (status: any) => void): Promise<any> => {
    if (onProgress) {
      const handler = (_event: unknown, status: any) => onProgress(status);
      ipcRenderer.on("aether:web:progress", handler);
      return ipcRenderer.invoke("aether:web:search", request).finally(() => {
        ipcRenderer.removeListener("aether:web:progress", handler);
      });
    }
    return ipcRenderer.invoke("aether:web:search", request);
  },
  webReadUrl: (request: any, onProgress?: (status: any) => void): Promise<any> => {
    if (onProgress) {
      const handler = (_event: unknown, status: any) => onProgress(status);
      ipcRenderer.on("aether:web:progress", handler);
      return ipcRenderer.invoke("aether:web:readUrl", request).finally(() => {
        ipcRenderer.removeListener("aether:web:progress", handler);
      });
    }
    return ipcRenderer.invoke("aether:web:readUrl", request);
  },
  webCancel: async (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("aether:web:cancel"),
  webClearCache: async (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("aether:web:clearCache"),
};

let lastStreamId = "";

contextBridge.exposeInMainWorld("aether", api);

declare global {
  interface Window {
    aether: typeof api;
  }
}