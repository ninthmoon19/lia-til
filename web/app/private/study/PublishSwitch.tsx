"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setTopicPublic } from "./actions";

/** The manual publish button on a private topic page. Publishing asks first,
 * because the text becomes readable by anyone; taking it back does not. */
export default function PublishSwitch({ slug, initial }: { slug: string; initial: boolean }) {
  const [isPublic, setIsPublic] = useState(initial);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();

  const flip = () => {
    const on = !isPublic;
    if (on && !window.confirm("Publish this topic? Anyone will be able to read it on the public Study page. Check it has no personal details first.")) return;
    setError("");
    start(async () => {
      const res = await setTopicPublic(slug, on);
      if (!res.ok) return setError(res.error);
      setIsPublic(res.public);
      router.refresh();
    });
  };

  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 px-4 py-3 text-sm dark:border-neutral-800">
      <span className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${isPublic ? "bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300" : "bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400"}`}>
        {isPublic ? "Public" : "Private"}
      </span>
      <span className="min-w-0 flex-1 text-neutral-500">
        {isPublic ? (
          <>Anyone can read this at <Link href={`/study/${slug}`} className="underline underline-offset-2 hover:text-neutral-800 dark:hover:text-neutral-300">/study/{slug}</Link>.</>
        ) : "Only you can read this."}
        {error && <span role="status" className="ml-2 text-red-600">Not saved: {error}</span>}
      </span>
      <button
        type="button"
        onClick={flip}
        disabled={busy}
        className="rounded-lg border border-neutral-300 px-3 py-1.5 font-medium transition-colors hover:border-neutral-500 disabled:opacity-50 dark:border-neutral-700 dark:hover:border-neutral-500"
      >
        {busy ? "Saving…" : isPublic ? "Make private" : "Publish"}
      </button>
    </div>
  );
}
