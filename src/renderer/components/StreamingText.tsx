
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownComponents } from "./MarkdownComponents";
import { normalizeMarkdown } from "../lib/markdown";

type StreamingTextProps = {
  content: string;
  onComplete?: () => void;
};

export function StreamingText({ content }: StreamingTextProps) {
  if (!content) return null;

  return (
    <div className="w-full streaming-text">
      <div className="w-full max-w-none break-words">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
          {normalizeMarkdown(content)}
        </ReactMarkdown>
      </div>
    </div>
  );
}
