"use server";

// The public switch and the read switch on a study topic. Server Actions are
// reachable by a direct POST, so each re-checks the admin session itself. The backend secret never
// leaves the server.

import { currentAdmin } from "@/lib/auth";
import { fetchJsonWithRetry } from "@/lib/net";
import { readTickId } from "@/lib/readProgress";
import { TOPIC_SLUG } from "@/lib/study";
import { setTick } from "../launch-path/actions";

type Result = { ok: true; public: boolean } | { ok: false; error: string };

/** Put one topic on the public Study page, or take it off. */
export async function setTopicPublic(slug: string, on: boolean): Promise<Result> {
  if (!(await currentAdmin())) return { ok: false, error: "Signed out. Reload and sign in again." };
  if (typeof slug !== "string" || !TOPIC_SLUG.test(slug) || slug.length > 80 || typeof on !== "boolean")
    return { ok: false, error: "Unknown topic." };
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return { ok: false, error: "The backend isn't configured." };
  // Set-to-value, so a retry after a cold-start timeout can't flip it back.
  const res = await fetchJsonWithRetry<{ public: boolean }>(
    `${base}/api/study-topics/${slug}/visibility`,
    { method: "PATCH", headers: { "x-admin-secret": secret, "content-type": "application/json" }, body: JSON.stringify({ public: on }) },
    { deadlineMs: 25_000 },
  );
  if (res === null || res.public !== on) return { ok: false, error: "The backend didn't respond." };
  return { ok: true, public: res.public };
}

/** Mark one topic as read, or take the mark back. Stored as a Launch Path tick. */
export async function setTopicRead(slug: string, read: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await currentAdmin())) return { ok: false, error: "Signed out. Reload and sign in again." };
  if (typeof slug !== "string" || !TOPIC_SLUG.test(slug) || slug.length > 80) return { ok: false, error: "Unknown topic." };
  return setTick(readTickId(slug), read);
}
