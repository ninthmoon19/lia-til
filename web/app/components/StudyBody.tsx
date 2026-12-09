import type { ReactNode } from "react";
import { parseInline, type Block, type Inline } from "@/lib/studyMarkdown";
import { CodeBlock } from "./SectionBody";

// Renders a study topic's block tree as a long-form reading page. Server
// component: the folded self-test answers are native <details>, so nothing
// here needs client JavaScript.

function InlineNodes({ nodes }: { nodes: Inline[] }): ReactNode {
  return nodes.map((n, i) => {
    switch (n.t) {
      case "code":
        return (
          <code key={i} className="rounded bg-neutral-100 px-1 py-0.5 font-mono text-[0.88em] text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
            {n.text}
          </code>
        );
      case "bold":
        return (
          <strong key={i} className="font-semibold text-neutral-900 dark:text-neutral-100">
            <InlineNodes nodes={n.children} />
          </strong>
        );
      case "italic":
        return (
          <em key={i}>
            <InlineNodes nodes={n.children} />
          </em>
        );
      case "link": {
        const external = /^https?:\/\//i.test(n.href);
        return (
          <a
            key={i}
            href={n.href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="text-blue-600 underline decoration-blue-600/30 underline-offset-2 hover:decoration-blue-600 dark:text-blue-400 dark:decoration-blue-400/30"
          >
            <InlineNodes nodes={n.children} />
          </a>
        );
      }
      default:
        return <span key={i}>{n.text}</span>;
    }
  });
}

const Text = ({ text }: { text: string }) => <InlineNodes nodes={parseInline(text)} />;

const HEADING_CLASS: Record<number, string> = {
  1: "mt-10 text-2xl font-bold text-neutral-900 dark:text-neutral-100",
  2: "mt-12 border-t border-neutral-200 pt-8 text-xl font-bold text-neutral-900 dark:border-neutral-800 dark:text-neutral-100",
  3: "mt-8 text-base font-semibold text-neutral-900 dark:text-neutral-100",
};

function BlockView({ block }: { block: Block }) {
  switch (block.t) {
    case "heading": {
      const cls = HEADING_CLASS[block.level] ?? "mt-6 text-sm font-semibold uppercase tracking-wide text-neutral-500";
      if (block.level <= 1) return <h2 className={cls}><Text text={block.text} /></h2>;
      if (block.level === 2) return <h2 className={cls}><Text text={block.text} /></h2>;
      if (block.level === 3) return <h3 className={cls}><Text text={block.text} /></h3>;
      return <h4 className={cls}><Text text={block.text} /></h4>;
    }
    case "para":
      return (
        <p className="my-4 leading-7 text-neutral-700 dark:text-neutral-300">
          <Text text={block.text} />
        </p>
      );
    case "code":
      return <CodeBlock code={block.code} lang={block.lang || undefined} />;
    case "rule":
      return <hr className="my-8 border-neutral-200 dark:border-neutral-800" />;
    case "table":
      return (
        <div className="my-5 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {block.header.map((c, j) => (
                  <th key={j} className="border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-left font-semibold text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                    <Text text={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, ri) => (
                <tr key={ri}>
                  {block.header.map((_, j) => (
                    <td key={j} className="border border-neutral-200 px-3 py-1.5 align-top leading-6 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300">
                      <Text text={r[j] ?? ""} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "list": {
      const items = block.items.map((it, j) => (
        <li key={j} className={it.checked === null ? "" : "flex list-none gap-2"}>
          {it.checked !== null && (
            <span aria-hidden className={it.checked ? "text-emerald-500" : "text-neutral-400"}>
              {it.checked ? "☑" : "☐"}
            </span>
          )}
          <div className="min-w-0">
            <Text text={it.text} />
            {it.children.length > 0 && <Blocks blocks={it.children} />}
          </div>
        </li>
      ));
      const cls = "my-4 flex flex-col gap-1.5 pl-6 leading-7 text-neutral-700 dark:text-neutral-300";
      return block.ordered ? (
        <ol start={block.start} className={`${cls} list-decimal`}>{items}</ol>
      ) : (
        <ul className={`${cls} list-disc`}>{items}</ul>
      );
    }
    case "quote":
      return (
        <blockquote className="my-5 rounded-r-lg border-l-4 border-amber-400 bg-amber-50/60 px-4 py-1 dark:border-amber-500/70 dark:bg-amber-950/20 [&>div>p]:my-2">
          <Blocks blocks={block.blocks} />
        </blockquote>
      );
    case "details":
      return (
        <details className="group my-4 rounded-lg border border-neutral-200 bg-neutral-50/70 dark:border-neutral-800 dark:bg-neutral-900/50">
          <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium text-neutral-700 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-neutral-100">
            <Text text={block.summary} />
          </summary>
          <div className="border-t border-neutral-200 px-4 pb-2 dark:border-neutral-800">
            <Blocks blocks={block.blocks} />
          </div>
        </details>
      );
  }
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
}

export default function StudyBody({ blocks }: { blocks: Block[] }) {
  return (
    <article className="text-[15.5px]">
      <Blocks blocks={blocks} />
    </article>
  );
}
