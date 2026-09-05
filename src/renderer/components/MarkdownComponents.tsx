import { type ReactNode, type DetailedHTMLProps, type HTMLAttributes, type InputHTMLAttributes, useState, useCallback } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useTheme } from "../lib/useTheme";

type CodeProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & { className?: string; children?: ReactNode };

export const markdownComponents = {
  p({ children }: { children?: ReactNode }) {
    return <p className="mb-4 leading-relaxed last:mb-0 text-aether-text/92">{children}</p>;
  },

  ul({ children }: { children?: ReactNode }) {
    return <ul className="mb-4 ml-5 list-disc space-y-1 last:mb-0 marker:text-aether-purple/60">{children}</ul>;
  },

  ol({ children }: { children?: ReactNode }) {
    return <ol className="mb-4 ml-5 list-decimal space-y-1 last:mb-0 marker:text-aether-purple/60">{children}</ol>;
  },

  li({ children }: { children?: ReactNode }) {
    return <li className="leading-relaxed pl-1">{children}</li>;
  },

  h1({ children, id }: { children?: ReactNode; id?: string }) {
    return <h1 id={id} className="mt-6 mb-4 text-xl font-bold tracking-tight text-aether-text">{children}</h1>;
  },

  h2({ children, id }: { children?: ReactNode; id?: string }) {
    return <h2 id={id} className="mt-5 mb-3 text-lg font-semibold tracking-tight text-aether-text">{children}</h2>;
  },

  h3({ children, id }: { children?: ReactNode; id?: string }) {
    return <h3 id={id} className="mt-4 mb-2 text-base font-semibold text-aether-text">{children}</h3>;
  },

  h4({ children, id }: { children?: ReactNode; id?: string }) {
    return <h4 id={id} className="mt-3 mb-2 text-sm font-semibold text-aether-text/90">{children}</h4>;
  },

  table({ children }: { children?: ReactNode }) {
    return (
      <div className="mb-4 overflow-x-auto last:mb-0">
        <table className="min-w-full border-collapse text-sm">{children}</table>
      </div>
    );
  },

  thead({ children }: { children?: ReactNode }) {
    return <thead>{children}</thead>;
  },

  tbody({ children }: { children?: ReactNode }) {
    return (
      <tbody className="divide-y divide-aether-border/10 [&>tr:nth-child(even)]:bg-aether-panelSoft/15">
        {children}
      </tbody>
    );
  },

  tr({ children }: { children?: ReactNode }) {
    return <tr className="transition-colors hover:bg-aether-purple/[0.04]">{children}</tr>;
  },

  th({ children }: { children?: ReactNode }) {
    return (
      <th className="px-3 py-2.5 text-left text-sm font-semibold text-aether-text/80 border-b border-aether-border/20 first:pl-0 last:pr-0 whitespace-nowrap">
        {children}
      </th>
    );
  },

  td({ children }: { children?: ReactNode }) {
    return <td className="px-3 py-2 text-sm text-aether-text/85 first:pl-0 last:pr-0">{children}</td>;
  },

  code({ className, children }: CodeProps) {
    const match = /language-(\w+)/.exec(className || "");
    const codeString = String(children).replace(/\n$/, "");
    const { theme } = useTheme();
    const [copied, setCopied] = useState(false);

    const handleCopy = useCallback(() => {
      navigator.clipboard.writeText(codeString).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }, [codeString]);

    if (match) {
      const baseStyle = theme === "light" ? oneLight : oneDark;
      const hlStyle = {
        ...baseStyle,
        'pre[class*="language-"]': {
          ...baseStyle['pre[class*="language-"]'],
          background: "transparent",
          margin: 0,
          padding: 0,
        },
      };
      return (
        <div className="group relative mb-4 overflow-hidden rounded-lg border border-aether-border/15 last:mb-0">
          <div className="flex items-center justify-between px-4 py-1.5 bg-aether-panelSoft/50 border-b border-aether-border/10">
            <span className="text-[11px] font-medium text-aether-muted/50 uppercase tracking-wider select-none">{match[1]}</span>
            <button
              onClick={handleCopy}
              className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-[11px] font-medium text-aether-muted/60 hover:text-aether-text/80"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <SyntaxHighlighter
            style={hlStyle}
            language={match[1]}
            PreTag="div"
            customStyle={{ margin: 0, borderRadius: 0, fontSize: "0.8rem", lineHeight: 1.6 }}
            showLineNumbers={codeString.split("\n").length > 5}
          >
            {codeString}
          </SyntaxHighlighter>
        </div>
      );
    }
    return (
      <code className="rounded-md bg-aether-panelSoft/60 px-[5px] py-[2px] text-sm font-mono text-aether-purple/90 before:content-none after:content-none">
        {children}
      </code>
    );
  },

  pre({ children }: { children?: ReactNode }) {
    return <>{children}</>;
  },

  blockquote({ children }: { children?: ReactNode }) {
    return (
      <div className="mb-4 last:mb-0">
        <blockquote className="border-l-4 border-aether-purple/30 pl-4 py-1 text-aether-muted/90 italic leading-relaxed">
          {children}
        </blockquote>
      </div>
    );
  },

  hr() {
    return <hr className="my-6 last:mb-0 border-0 h-px bg-gradient-to-r from-transparent via-aether-border/25 to-transparent" />;
  },

  a({ children, href }: { children?: ReactNode; href?: string }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="text-aether-purple underline decoration-aether-purple/30 underline-offset-2 hover:decoration-aether-purple/70 transition-all duration-150"
      >
        {children}
      </a>
    );
  },

  strong({ children }: { children?: ReactNode }) {
    return <strong className="font-semibold text-aether-text">{children}</strong>;
  },

  em({ children }: { children?: ReactNode }) {
    return <em className="italic text-aether-text/85">{children}</em>;
  },

  del({ children }: { children?: ReactNode }) {
    return <del className="line-through text-aether-muted/60">{children}</del>;
  },

  img({ src, alt }: { src?: string; alt?: string }) {
    return <img src={src} alt={alt || ""} className="max-w-full rounded-lg my-2" loading="lazy" />;
  },

  input(props: InputHTMLAttributes<HTMLInputElement>) {
    if (props.type === "checkbox") {
      return (
        <input
          type="checkbox"
          checked={props.checked}
          readOnly
          className="mr-1.5 -mt-0.5 inline-block h-3.5 w-3.5 rounded border-aether-border/30 bg-aether-panelSoft accent-aether-purple align-middle"
        />
      );
    }
    return <input {...props} />;
  },
};
