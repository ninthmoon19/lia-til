import Link from "next/link";
import { getPublicStudyTopics } from "@/lib/study";
import DataError from "@/app/components/DataError";
import StudyTimeline from "@/app/components/StudyTimeline";

export const metadata = {
  title: "Study · Lia",
  description: "Study topics from Lia's interview bootcamp: one idea each, told as a story, with a self-test at the end.",
};

export const dynamic = "force-dynamic";
// Allow the request to wait out a cold backend start (Render free tier ~40s).
export const maxDuration = 60;

export default async function PublicStudyPage() {
  const topics = await getPublicStudyTopics();
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
      <Link href="/log" className="text-sm text-neutral-500 transition-colors hover:text-neutral-800 dark:hover:text-neutral-300">
        &larr; Home
      </Link>
      <p className="mt-6 font-mono text-xs uppercase tracking-widest text-teal-700 dark:text-teal-400">Interview bootcamp · study topics</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Study</h1>
      <p className="mt-2 max-w-xl text-sm text-neutral-500">
        One topic, one idea, one sitting. Each starts from a problem you can feel, lets you try a fix before it is named, and ends with a self-test.
      </p>

      {topics === null ? (
        <DataError label="the study topics" />
      ) : topics.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500 dark:border-neutral-700">
          Nothing published yet. Topics appear here one at a time.
        </div>
      ) : (
        <StudyTimeline topics={topics} base="/study" nextNote="The next topic appears here when it is published." />
      )}
    </main>
  );
}
