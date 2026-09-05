import { fetchUrl } from "./urlFetcher";

export type PageFetchResult = {
  url: string;
  html: string;
  status: number;
  fetchedAt: number;
};

export type PageFetchError = {
  url: string;
  error: string;
};

export async function downloadPages(
  urls: string[],
  opts?: {
    maxConcurrent?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  },
): Promise<{ pages: PageFetchResult[]; errors: PageFetchError[] }> {
  const maxConcurrent = opts?.maxConcurrent ?? 3;
  const timeoutMs = opts?.timeoutMs ?? 8_000;
  const signal = opts?.signal;

  const pages: PageFetchResult[] = [];
  const errors: PageFetchError[] = [];
  const seen = new Set<string>();

  const unique: string[] = [];
  for (const u of urls) {
    const key = u.toLowerCase().replace(/\/$/, "");
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(u);
    }
  }

  const queue = [...unique];

  async function worker(): Promise<void> {
    while (queue.length > 0) {
      if (signal?.aborted) return;
      const url = queue.shift()!;
      const result = await fetchUrl(url, timeoutMs, signal);
      if (result.ok) {
        pages.push({ url: result.url, html: result.html, status: result.status, fetchedAt: Date.now() });
      } else {
        errors.push({ url, error: result.error });
      }
    }
  }

  const workers: Promise<void>[] = [];
  const count = Math.min(maxConcurrent, unique.length);
  for (let i = 0; i < count; i++) {
    workers.push(worker());
  }
  await Promise.all(workers);

  return { pages, errors };
}
