import type { WebSearchRequest, WebSearchResultItem, WebEngineResult, WebProgress } from "../types";

export interface ISearchProvider {
  readonly id: string;
  readonly label: string;
  search(request: WebSearchRequest, onProgress?: (p: WebProgress) => void): Promise<WebEngineResult>;
}
