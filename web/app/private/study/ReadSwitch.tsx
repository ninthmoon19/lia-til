"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setTopicRead } from "./actions";

/** "Mark as read" at the end of a private topic. Shows the new state at once and
 * puts the old one back if the save fails. */
export default function ReadSwitch({ slug, initial }: { slug: string; initial: boolean }) {
  const [read, setRead] = useState(initial);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();

  const flip = () => {
    if (busy) return;
    const on = !read;
    setRead(on);
    setError("");
    setSaved("");
    start(async () => {
      // A dropped connection rejects instead of returning a result.
      const res = await setTopicRead(slug, on).catch(() => ({ ok: false as const, error: "Couldn't reach the site." }));
      if (!res.ok) {
        setRead(!on);
        return setError(res.error);
      }
      setSaved(on ? "Saved: marked as read." : "Saved: marked as unread.");
      router.refresh();
    });
  };

  return (
    <div className="mt-14 flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 px-4 py-3 text-sm dark:border-neutral-800">
      <span className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${read ? "bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300" : "bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400"}`}>
        {read ? "Read" : "Not read"}
      </span>
      <button
        type="button"
        onClick={flip}
        // Not `disabled`: that would drop keyboard focus while saving.
        aria-disabled={busy}
        className="ml-auto min-h-11 rounded-lg border border-neutral-300 px-3 py-1.5 font-medium transition-colors hover:border-neutral-500 aria-disabled:cursor-default aria-disabled:opacity-50 dark:border-neutral-700 dark:hover:border-neutral-500"
      >
        {busy ? "Saving…" : read ? "Mark as unread" : "Mark as read"}
      </button>
      {/* A save is only announced, since the button already shows it; an error gets its own line. */}
      <p role="status" className={error ? "basis-full text-red-600" : "sr-only"}>{error ? `Not saved: ${error}` : saved}</p>
    </div>
  );
}
