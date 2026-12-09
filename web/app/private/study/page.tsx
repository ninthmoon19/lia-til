import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getStudyTopics, type StudyTopicMeta } from "@/lib/private";
import { formatMins, topicCode } from "@/lib/studyMarkdown";
import DataError from "@/app/components/DataError";

export const metadata = {
  title: "Private · Study",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
// Allow the request to wait out a cold backend start (Render free tier ~40s).
export const maxDuration = 60;

function byWeek(topics: StudyTopicMeta[]): [number, StudyTopicMeta[]][] {
  const weeks = new Map<number, StudyTopicMeta[]>();
  for (const t of topics) weeks.set(t.week, [...(weeks.get(t.week) ?? []), t]);
  // Newest week first: that's the one being studied.
  return [...weeks.entries()].sort((a, b) => b[0] - a[0]);
}

export default async function StudyPage() {
  await requireAdmin();
  const topics = await getStudyTopics();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
      <Link href="/private" className="text-sm text-neutral-500 transition-colors hover:text-neutral-800 dark:hover:text-neutral-300">
        &larr; Private area
      </Link>
      <p className="mt-6 font-mono text-xs uppercase tracking-widest text-neutral-400">Bootcamp</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Study</h1>
      <p className="mt-2 text-sm text-neutral-500">
        One topic, one idea, one sitting. Do them in order, at your own pace; the week is the only deadline. Steps are ticked on the{" "}
        <Link href="/private/launch-path" className="underline underline-offset-2 hover:text-neutral-800 dark:hover:text-neutral-300">
          Launch Path
        </Link>
        .
      </p>

      {topics === null ? (
        <DataError label="the study topics" />
      ) : topics.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500 dark:border-neutral-700">
          No topics yet. They appear here as each one is written.
        </div>
      ) : (
        byWeek(topics).map(([week, list]) => (
          <section key={week} className="mt-10">
            <h2 className="font-mono text-xs uppercase tracking-widest text-neutral-400">
              Week {week} · {list.length} {list.length === 1 ? "topic" : "topics"}
            </h2>
            <ol className="mt-3 flex flex-col gap-3">
              {list.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={`/private/study/${t.slug}`}
                    className="group flex items-start gap-4 rounded-xl border border-neutral-200 p-4 transition-colors hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600"
                  >
                    <span className="mt-0.5 shrink-0 rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
                      {topicCode(t.n)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold group-hover:underline">{t.title}</span>
                      <span className="mt-1 block text-sm text-neutral-500">
                        {[t.goal, formatMins(t.mins)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span aria-hidden className="mt-0.5 text-neutral-400 transition-transform group-hover:translate-x-0.5">&rarr;</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </main>
  );
}
