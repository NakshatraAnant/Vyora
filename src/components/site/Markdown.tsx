/**
 * Safe renderer for the CMS's Markdown subset. It builds React elements directly
 * (never innerHTML), so stored content cannot inject markup or script.
 * Supported: paragraphs, ## / ### headings, > quotes, - / 1. lists, **bold**, *italic*, [links](https://…).
 */
import { Fragment, type ReactNode } from "react";

const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/))/i;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    if (m[2]) out.push(<strong key={k}>{m[2]}</strong>);
    else if (m[4]) out.push(<em key={k}>{m[4]}</em>);
    else if (m[6] && m[7]) {
      const href = m[7];
      out.push(
        SAFE_URL.test(href) ? (
          <a
            key={k}
            href={href}
            className="underline decoration-bronze underline-offset-4 hover:text-bronze"
            {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {m[6]}
          </a>
        ) : (
          <Fragment key={k}>{m[6]}</Fragment>
        ),
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export type MdBlock =
  | { kind: "p"; text: string }
  | { kind: "h2" | "h3"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "ul" | "ol"; items: string[] };

export function parseMarkdown(src: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  for (const chunk of src.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const t = chunk.trim();
    if (!t) continue;
    const lines = t.split("\n");
    if (t.startsWith("### ")) blocks.push({ kind: "h3", text: t.slice(4) });
    else if (t.startsWith("## ")) blocks.push({ kind: "h2", text: t.slice(3) });
    else if (lines.every((l) => l.startsWith(">")))
      blocks.push({ kind: "quote", text: lines.map((l) => l.replace(/^>\s?/, "")).join(" ") });
    else if (lines.every((l) => /^[-*]\s+/.test(l)))
      blocks.push({ kind: "ul", items: lines.map((l) => l.replace(/^[-*]\s+/, "")) });
    else if (lines.every((l) => /^\d+\.\s+/.test(l)))
      blocks.push({ kind: "ol", items: lines.map((l) => l.replace(/^\d+\.\s+/, "")) });
    else blocks.push({ kind: "p", text: lines.join(" ") });
  }
  return blocks;
}

export function Markdown({
  source,
  dropCap = false,
  className = "",
}: {
  source: string;
  dropCap?: boolean;
  className?: string;
}) {
  const blocks = parseMarkdown(source);
  let firstP = true;
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const k = `b${i}`;
        switch (b.kind) {
          case "h2":
            return (
              <h2 key={k} className="pt-6 font-serif text-3xl md:text-4xl">
                {inline(b.text, k)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={k} className="pt-4 font-serif text-2xl">
                {inline(b.text, k)}
              </h3>
            );
          case "quote":
            return (
              <blockquote
                key={k}
                className="border-l-2 border-bronze pl-6 font-serif text-2xl italic"
              >
                {inline(b.text, k)}
              </blockquote>
            );
          case "ul":
          case "ol": {
            const L = b.kind === "ul" ? "ul" : "ol";
            return (
              <L
                key={k}
                className={`space-y-2 pl-6 ${b.kind === "ul" ? "list-disc" : "list-decimal"}`}
              >
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it, `${k}-${j}`)}</li>
                ))}
              </L>
            );
          }
          default: {
            const cap = dropCap && firstP;
            firstP = false;
            return (
              <p
                key={k}
                className={
                  cap
                    ? "first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-7xl first-letter:leading-[0.8] first-letter:text-bronze"
                    : ""
                }
              >
                {inline(b.text, k)}
              </p>
            );
          }
        }
      })}
    </div>
  );
}
