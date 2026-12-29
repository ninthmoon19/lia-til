import Link from "next/link";
import type { ReactNode } from "react";
import { dropLeadingTitle, formatMins, parseStudyMarkdown, topicCode } from "@/lib/studyMarkdown";
import StudyBody from "./StudyBody";

// One study topic, laid out for reading. Shared by the public and the private
// topic page; `base` decides where its links go, so the public page can only
// ever link to other public topics.

type Neighbour = { slug: string; title: string } | null;
const navBox = "rounded-lg border border-neutral-200 px-4 py-2.5 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600";

export default function StudyReader({ topic, base, prev, next, top, afterBody, end }: {
  topic: { week: number; n: number; title: string; goal: string; mins: number; body: string };
  base: string;
  prev: Neighbour;
  next: Neighbour;
  /** Shown under the title (the private page's public switch). */
  top?: ReactNode;
  /** Shown between the text and the previous / next links (the private page's read switch). */
  afterBody?: ReactNode;
  /** Shown in place of "Next" on the last topic. */
  end?: ReactNode;
}) {
  const meta = [`Week ${topic.week}`, topic.goal, formatMins(topic.mins)].filter(Boolean).join(" · ");
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
      <Link href={base} className="text-sm text-neutral-500 transition-colors hover:text-neutral-800 dark:hover:text-neutral-300">
        &larr; Study
      </Link>
      <p className="mt-6 font-mono text-xs uppercase tracking-widest text-neutral-400">{topicCode(topic.n)}</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{topic.title}</h1>
      <p className="mt-2 text-sm text-neutral-500">{meta}</p>
      {top}

      <StudyBody blocks={dropLeadingTitle(parseStudyMarkdown(topic.body))} />
      {afterBody}

      <nav className="mt-14 flex items-stretch justify-between gap-3 border-t border-neutral-200 pt-6 text-sm dark:border-neutral-800">
        {prev ? (
          <Link href={`${base}/${prev.slug}`} className={navBox}>
            <span className="block text-xs text-neutral-400">&larr; Previous</span>
            {prev.title}
          </Link>
        ) : <span />}
        {next ? (
          <Link href={`${base}/${next.slug}`} className={`${navBox} text-right`}>
            <span className="block text-xs text-neutral-400">Next &rarr;</span>
            {next.title}
          </Link>
        ) : (end ?? <span />)}
      </nav>
    </main>
  );
}
