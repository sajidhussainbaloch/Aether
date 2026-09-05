export type ParsedSection = {
  heading?: string;
  level?: number;
  text: string;
};

export type ParsedTable = {
  headers: string[];
  rows: string[][];
};

export type ParsedCodeBlock = {
  language?: string;
  code: string;
};

export type ParsedDocument = {
  text: string;
  metadata: Record<string, string>;
  sections: ParsedSection[];
  headings: string[];
  tables: ParsedTable[];
  codeBlocks: ParsedCodeBlock[];
  images: string[];
  lineCount: number;
  charCount: number;
};

export type Chunk = {
  id: string;
  text: string;
  index: number;
  metadata: {
    heading?: string;
    lineStart?: number;
    lineEnd?: number;
    language?: string;
    type?: "text" | "code" | "table";
  };
};

export type AnalysisRequest = {
  filePath?: string;
  fileName: string;
  mimeType: string;
  content: string;
  question?: string;
};

export type AnalysisResult = {
  document: ParsedDocument;
  answer?: string;
  usedRag: boolean;
  chunksRetrieved?: number;
  error?: string;
};

export type ParserFn = (content: string, fileName: string) => ParsedDocument;
