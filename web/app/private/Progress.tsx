import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { stopColor } from "@/app/components/StudyTimeline";
import { getBridgeRead, getLaunchPath, getStudyTopics, type StudyTopicMeta } from "@/lib/private";
import { BRIDGE_DAYS, readSlugs } from "@/lib/readProgress";

// What has been read, on the private home: lit once read, grey until then. Each
// row loads by itself, so a slow or failed one never holds up the page.

const DAYS = Array.from({ length: BRIDGE_DAYS }, (_, i) => i);
const stops = "relative mt-3 flex flex-wrap gap-2";
const stop = "flex h-11 w-11 items-center justify-center rounded-full border-2 font-mono text-sm font-bold";
const dots = "mt-3 grid grid-cols-16 gap-1.5 sm:grid-cols-32";
const waiting = "rounded-full bg-neutral-200 motion-safe:animate-pulse dark:bg-neutral-800";

function Row({ title, href, prefetch, status, children }: {
  title: string;
  href: string;
  prefetch?: false;
  status: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-semibold">
          {/* Stretched over the whole row; the topic stops sit above it. */}
          <Link href={href} prefetch={prefetch} className="after:absolute after:inset-0 hover:underline">{title}</Link>
        </h3>
        <p className="text-sm text-neutral-500">{status}</p>
      </div>
      {children}
    </div>
  );
}

const StudyRow = (props: { status: string; children?: ReactNode }) => <Row title="Study" href="/private/study" {...props} />;
// Bridge is a plain route handler, so it must not be prefetched.
const BridgeRow = (props: { status: string; children?: ReactNode }) => <Row title="Bridge" href="/private/bridge" prefetch={false} {...props} />;

/** The current (highest) week's topics, one numbered stop each. `null` = couldn't load. */
function StudyStops({ topics, done }: { topics: StudyTopicMeta[] | null; done: string[] | null }) {
  if (!topics || !done) return <StudyRow status="Couldn’t load. Refresh to try again." />;
  if (topics.length === 0) return <StudyRow status="No topics yet" />;
  const week = Math.max(...topics.map((t) => t.week));
  const list = topics.filter((t) => t.week === week);
  const read = readSlugs(list, done);
  return (
    <StudyRow status={`Week ${week} · ${read.size} of ${list.length} read`}>
      <ol className={stops}>
        {list.map((t) => {
          const label = `Topic ${t.n}, ${t.title}: ${read.has(t.slug) ? "read" : "not read"}`;
          return (
            <li key={t.slug}>
              <Link
                href={`/private/study/${t.slug}`}
                aria-label={label}
                title={label}
                className={`${stop} ${stopColor(read.has(t.slug))} transition-colors hover:border-teal-600 dark:hover:border-teal-500`}
              >
                {t.n}
              </Link>
            </li>
          );
        })}
      </ol>
    </StudyRow>
  );
}

/** One dot per Bridge day. `null` = couldn't load. */
function BridgeDots({ read }: { read: ReadonlySet<number> | null }) {
  if (!read) return <BridgeRow status="Couldn’t load. Refresh to try again." />;
  return (
    <BridgeRow status={`${read.size} of ${BRIDGE_DAYS} days read`}>
      <ol className={dots}>
        {DAYS.map((d) => {
          const label = `Day ${d + 1}: ${read.has(d) ? "read" : "not read"}`;
          return (
            <li
              key={d}
              className={`aspect-square rounded-full border-2 ${read.has(d) ? "border-teal-700 bg-teal-700 dark:border-teal-400 dark:bg-teal-400" : "border-neutral-400 dark:border-neutral-600"}`}
            >
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ol>
    </BridgeRow>
  );
}

const StudyWaiting = () => (
  <StudyRow status="Loading…">
    <div aria-hidden className={stops}>
      {DAYS.slice(0, 6).map((i) => <span key={i} className={`h-11 w-11 ${waiting}`} />)}
    </div>
  </StudyRow>
);

const BridgeWaiting = () => (
  <BridgeRow status="Loading…">
    <div aria-hidden className={dots}>
      {DAYS.map((d) => <span key={d} className={`aspect-square ${waiting}`} />)}
    </div>
  </BridgeRow>
);

async function StudyProgress() {
  const [topics, plan] = await Promise.all([getStudyTopics(), getLaunchPath()]);
  return <StudyStops topics={topics} done={plan && plan.done} />;
}

async function BridgeProgress() {
  return <BridgeDots read={await getBridgeRead()} />;
}

export default function Progress() {
  return (
    <section aria-labelledby="progress" className="mt-8">
      <h2 id="progress" className="font-mono text-xs uppercase tracking-widest text-neutral-400">Progress</h2>
      <div className="mt-3 divide-y divide-neutral-200 rounded-xl border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
        <Suspense fallback={<StudyWaiting />}><StudyProgress /></Suspense>
        <Suspense fallback={<BridgeWaiting />}><BridgeProgress /></Suspense>
      </div>
    </section>
  );
}
