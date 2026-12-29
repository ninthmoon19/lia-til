import Link from "next/link";
import { formatMins, topicCode } from "@/lib/studyMarkdown";

// The Study list as a timeline: one numbered stop per topic on a vertical line,
// newest week first, and a dashed last stop for the topic that isn't written yet.
// Shared by the public /study page and the private one (which also shows each
// topic's public switch and whether it has been read).

export type TimelineTopic = { slug: string; week: number; n: number; title: string; goal: string; mins: number; public?: boolean };

function byWeek<T extends TimelineTopic>(topics: T[]): [number, T[]][] {
  const weeks = new Map<number, T[]>();
  for (const t of topics) weeks.set(t.week, [...(weeks.get(t.week) ?? []), t]);
  // Newest week first: that's the one being studied.
  return [...weeks.entries()].sort((a, b) => b[0] - a[0]);
}

const chip = "rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 font-mono text-[11px] text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400";
const chipAccent = "rounded-md bg-teal-50 px-2 py-0.5 font-mono text-[11px] text-teal-800 dark:bg-teal-950/60 dark:text-teal-300";
const line = "absolute left-1/2 w-0.5 -translate-x-1/2 bg-neutral-200 dark:bg-neutral-800";
const dot = "relative z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 font-mono text-sm font-bold shadow-sm";
const hollow = "bg-white dark:bg-neutral-950";

/** Colours of a numbered stop: filled teal once read, a grey outline until then. */
export const stopColor = (read: boolean) =>
  read
    ? "border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-neutral-950"
    : `${hollow} border-neutral-300 text-neutral-500 dark:border-neutral-700 dark:text-neutral-400`;

export default function StudyTimeline({ topics, base, showVisibility = false, read, nextNote }: {
  topics: TimelineTopic[];
  /** Where a topic opens, e.g. "/study" or "/private/study". */
  base: string;
  /** Show a Public / Private chip on each card (the private page). */
  showVisibility?: boolean;
  /** Slugs of the topics already read (the private page); leave out to show no read state. */
  read?: ReadonlySet<string>;
  /** Text of the dashed last stop of the newest week; leave out for no such stop. */
  nextNote?: string;
}) {
  const weeks = byWeek(topics);
  return (
    <>
      {weeks.map(([week, list], wi) => (
        <section key={week} className="mt-10">
          <h2 className="flex items-center gap-3 font-mono text-xs uppercase tracking-widest text-neutral-400">
            Week {week} · {list.length} {list.length === 1 ? "topic" : "topics"}
            <span aria-hidden className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
          </h2>
          <ol className="mt-3">
            {list.map((t, i) => {
              const last = i === list.length - 1 && !(wi === 0 && nextNote);
              return (
                <li key={t.slug} className="grid grid-cols-[3.5rem_1fr] gap-1 sm:grid-cols-[4.75rem_1fr]">
                  <div className="relative flex justify-center pt-7">
                    <span aria-hidden className={`${line} ${i === 0 ? "top-7" : "top-0"} ${last ? "h-10" : "bottom-0"}`} />
                    <span className={`${dot} ${read ? stopColor(read.has(t.slug)) : `${hollow} border-teal-600 text-teal-700 dark:text-teal-400`}`}>
                      {String(t.n).padStart(2, "0")}
                      {read && <span className="sr-only">: {read.has(t.slug) ? "read" : "not read"}</span>}
                    </span>
                  </div>
                  <Link
                    href={`${base}/${t.slug}`}
                    className="group my-3 block rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-600 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-teal-500"
                  >
                    <p className="flex flex-wrap items-center gap-2 text-lg font-bold leading-snug">
                      {t.title}
                      <span aria-hidden className="ml-auto -translate-x-1 font-mono text-sm font-normal text-teal-600 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 dark:text-teal-400">
                        Read &rarr;
                      </span>
                    </p>
                    {t.goal && <p className="mt-1 text-sm text-neutral-500">{t.goal}</p>}
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      <span className={chipAccent}>{topicCode(t.n)}</span>
                      {formatMins(t.mins) && <span className={chip}>{formatMins(t.mins)}</span>}
                      <span className={chip}>Self-test</span>
                      {showVisibility && <span className={t.public ? chipAccent : chip}>{t.public ? "Public" : "Private"}</span>}
                    </p>
                  </Link>
                </li>
              );
            })}
            {wi === 0 && nextNote && (
              <li className="grid grid-cols-[3.5rem_1fr] gap-1 sm:grid-cols-[4.75rem_1fr]">
                <div className="relative flex justify-center pt-7">
                  <span aria-hidden className={`${line} top-0 h-10`} />
                  <span className={`${dot} ${hollow} border-dashed border-neutral-300 text-neutral-400 shadow-none dark:border-neutral-700`}>
                    {String(list[list.length - 1].n + 1).padStart(2, "0")}
                  </span>
                </div>
                <div className="my-3 rounded-2xl border border-dashed border-neutral-300 p-5 text-sm text-neutral-500 dark:border-neutral-700">
                  <p className="font-semibold text-neutral-600 dark:text-neutral-400">Coming next</p>
                  <p className="mt-1">{nextNote}</p>
                </div>
              </li>
            )}
          </ol>
        </section>
      ))}
    </>
  );
}
