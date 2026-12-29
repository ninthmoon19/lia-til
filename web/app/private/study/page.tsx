import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getLaunchPath, getStudyTopics, type LaunchPathState, type StudyTopicMeta } from "@/lib/private";
import { readSlugs } from "@/lib/readProgress";
import DataError from "@/app/components/DataError";
import StudyTimeline from "@/app/components/StudyTimeline";

export const metadata = {
  title: "Private · Study",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
// Allow the request to wait out a cold backend start (Render free tier ~40s).
export const maxDuration = 60;

function Timeline({ topics, read, note }: { topics: StudyTopicMeta[]; read?: ReadonlySet<string>; note: string }) {
  return (
    <>
      <p className="mt-6 text-sm text-neutral-500">{note}</p>
      <StudyTimeline topics={topics} base="/private/study" showVisibility read={read} nextNote="The next topic appears here when it is written." />
    </>
  );
}

async function TimelineWithRead({ topics, plan }: { topics: StudyTopicMeta[]; plan: Promise<LaunchPathState | null> }) {
  const state = await plan;
  if (!state) return <Timeline topics={topics} note="Couldn’t load which topics you’ve read. Refresh to try again." />;
  return <Timeline topics={topics} read={readSlugs(topics, state.done)} note="A filled number is a topic you’ve read." />;
}

export default async function StudyPage() {
  await requireAdmin();
  const plan = getLaunchPath(); // Not awaited: the list shows without read state until it arrives.
  const topics = await getStudyTopics();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
      <Link href="/private" className="text-sm text-neutral-500 transition-colors hover:text-neutral-800 dark:hover:text-neutral-300">
        &larr; Private area
      </Link>
      <nav aria-label="Study" className="mt-6 flex gap-5 border-b border-neutral-400/30">
        <span aria-current="page" className="border-b-2 pb-2">Study</span>
        <a href="/private/bridge" className="pb-2 hover:underline">Bridge · 32 天</a>
      </nav>
      <p className="mt-6 font-mono text-xs uppercase tracking-widest text-neutral-400">Bootcamp</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Study</h1>
      <p className="mt-2 text-sm text-neutral-500">
        One topic, one idea, one sitting. Do them in order, at your own pace; the week is the only deadline. Steps are ticked on the{" "}
        <Link href="/private/launch-path" className="underline underline-offset-2 hover:text-neutral-800 dark:hover:text-neutral-300">
          Launch Path
        </Link>
        . A topic is private until you press Publish on it; published ones are listed on the public{" "}
        <Link href="/study" className="underline underline-offset-2 hover:text-neutral-800 dark:hover:text-neutral-300">
          Study page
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
        <Suspense fallback={<Timeline topics={topics} note="Checking what you’ve read…" />}>
          <TimelineWithRead topics={topics} plan={plan} />
        </Suspense>
      )}
    </main>
  );
}
