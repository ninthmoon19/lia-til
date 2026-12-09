import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getStudyTopic, getStudyTopics } from "@/lib/private";
import { dropLeadingTitle, formatMins, parseStudyMarkdown, topicCode } from "@/lib/studyMarkdown";
import DataError from "@/app/components/DataError";
import StudyBody from "@/app/components/StudyBody";

export const metadata = {
  title: "Private · Study topic",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
// Allow the request to wait out a cold backend start (Render free tier ~40s).
export const maxDuration = 60;

const back = "text-sm text-neutral-500 transition-colors hover:text-neutral-800 dark:hover:text-neutral-300";

export default async function StudyTopicPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin();
  const { slug } = await params;
  const all = await getStudyTopics();
  if (all && !all.some((t) => t.slug === slug)) notFound();
  const topic = all ? await getStudyTopic(slug) : null;

  if (!all || !topic) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
        <Link href="/private/study" className={back}>&larr; Study</Link>
        <DataError label="this topic" />
      </main>
    );
  }

  const at = all.findIndex((t) => t.slug === topic.slug);
  const prev = at > 0 ? all[at - 1] : null;
  const next = at !== -1 && at < all.length - 1 ? all[at + 1] : null;
  const meta = [`Week ${topic.week}`, topic.goal, formatMins(topic.mins)].filter(Boolean).join(" · ");

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
      <Link href="/private/study" className={back}>&larr; Study</Link>
      <p className="mt-6 font-mono text-xs uppercase tracking-widest text-neutral-400">{topicCode(topic.n)}</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{topic.title}</h1>
      <p className="mt-2 text-sm text-neutral-500">{meta}</p>

      <StudyBody blocks={dropLeadingTitle(parseStudyMarkdown(topic.body))} />

      <nav className="mt-14 flex items-stretch justify-between gap-3 border-t border-neutral-200 pt-6 text-sm dark:border-neutral-800">
        {prev ? (
          <Link href={`/private/study/${prev.slug}`} className="rounded-lg border border-neutral-200 px-4 py-2.5 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600">
            <span className="block text-xs text-neutral-400">&larr; Previous</span>
            {prev.title}
          </Link>
        ) : <span />}
        {next ? (
          <Link href={`/private/study/${next.slug}`} className="rounded-lg border border-neutral-200 px-4 py-2.5 text-right hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600">
            <span className="block text-xs text-neutral-400">Next &rarr;</span>
            {next.title}
          </Link>
        ) : (
          <Link href="/private/launch-path" className="rounded-lg border border-neutral-200 px-4 py-2.5 text-right hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600">
            <span className="block text-xs text-neutral-400">Done?</span>
            Tick the step on the Launch Path &rarr;
          </Link>
        )}
      </nav>
    </main>
  );
}
