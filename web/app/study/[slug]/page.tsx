import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicStudyTopic, getPublicStudyTopics } from "@/lib/study";
import DataError from "@/app/components/DataError";
import StudyReader from "@/app/components/StudyReader";

export const metadata = { title: "Study topic · Lia" };

export const dynamic = "force-dynamic";
// Allow the request to wait out a cold backend start (Render free tier ~40s).
export const maxDuration = 60;

export default async function PublicStudyTopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // The list holds only public topics, so a private topic's address is a 404
  // here, the same as an address that doesn't exist.
  const all = await getPublicStudyTopics();
  if (all && !all.some((t) => t.slug === slug)) notFound();
  const topic = all ? await getPublicStudyTopic(slug) : null;

  if (!all || !topic) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-10 sm:py-16">
        <Link href="/study" className="text-sm text-neutral-500 transition-colors hover:text-neutral-800 dark:hover:text-neutral-300">&larr; Study</Link>
        <DataError label="this topic" />
      </main>
    );
  }

  const at = all.findIndex((t) => t.slug === topic.slug);
  return (
    <StudyReader
      topic={topic}
      base="/study"
      prev={at > 0 ? all[at - 1] : null}
      next={at !== -1 && at < all.length - 1 ? all[at + 1] : null}
    />
  );
}
