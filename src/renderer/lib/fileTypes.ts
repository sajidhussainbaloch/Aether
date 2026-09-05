export type FilePreviewType = "diagram" | "markdown" | "html" | "text" | "pdf" | "pptx" | "docx" | "xlsx" | "image" | "audio" | "video" | "json" | "yaml" | "csv" | "archive";

export type MarkedReference = {
  lineNumber: number;
  code: string;
  language: string;
};

export type FilePreviewData = {
  id: string;
  name: string;
  type: FilePreviewType;
  code: string;
  renderedHtml?: string;
  mimeType?: string;
  markedReferences?: MarkedReference[];
};