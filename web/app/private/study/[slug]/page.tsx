import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getStudyTopic, getStudyTopics } from "@/lib/private";
import DataError from "@/app/components/DataError";
import StudyReader from "@/app/components/StudyReader";
import PublishSwitch from "../PublishSwitch";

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
  return (
    <StudyReader
      topic={topic}
      base="/private/study"
      prev={at > 0 ? all[at - 1] : null}
      next={at !== -1 && at < all.length - 1 ? all[at + 1] : null}
      top={<PublishSwitch slug={topic.slug} initial={topic.public === true} />}
      end={
        <Link href="/private/launch-path" className="rounded-lg border border-neutral-200 px-4 py-2.5 text-right hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600">
          <span className="block text-xs text-neutral-400">Done?</span>
          Tick the step on the Launch Path &rarr;
        </Link>
      }
    />
  );
}
