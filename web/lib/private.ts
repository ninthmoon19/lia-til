import "server-only";
import { neon } from "@neondatabase/serverless";
import { fetchJsonWithRetry } from "./net";
import { parseBridgeRead } from "./readProgress";

export type FullApplication = {
  appNum: number;
  company: string | null;
  role: string | null;
  resume: string | null;
  appliedDate: string | null;
  lastUpdate: string | null;
  status: string | null;
  notes: string | null;
};

/** Fetch the full ledger from the backend's private endpoint. The shared secret
 * lives only on the server; this is called only after the session is verified.
 * Returns `null` if the backend can't be reached through the retry budget (so
 * the page can tell a transient cold start apart from a genuinely empty ledger);
 * an empty array means the ledger really has no rows. */
export async function getFullApplications(): Promise<FullApplication[] | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  const data = await fetchJsonWithRetry<{ applications: FullApplication[] }>(
    `${base}/api/applications/full`,
    { headers: { "x-admin-secret": secret } },
  );
  if (!data) return null;
  return data.applications ?? [];
}

export type FullDailyLogEntry = {
  date: string;
  week: string | null;
  done: string[];
  summary: string | null;
  note: string | null;
  leetcode: { id: number; slug?: string; title?: string; solutionUrl?: string | null }[];
  /** The full faithful record from the vault ({heading -> content}), including
   * the private sections. Served ONLY by the gated /full endpoint. */
  sections?: Record<string, string> | null;
  /** Topic / type labels for categorization + search. */
  tags?: string[] | null;
};

/** Fetch the full daily log from the backend's private endpoint (secret-gated).
 * Called only after the admin session is verified. Returns `null` when the
 * backend can't be reached (transient cold start) vs `[]` for a truly empty log. */
export async function getFullDailyLog(): Promise<FullDailyLogEntry[] | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  const data = await fetchJsonWithRetry<{ entries: FullDailyLogEntry[] }>(
    `${base}/api/daily-log/full`,
    { headers: { "x-admin-secret": secret } },
  );
  if (!data) return null;
  return data.entries ?? [];
}

export type SiteIndex = { value: string; updatedAt: string | null };

/** Fetch the private INDEX / TL;DR navigator (secret-gated) — a single rolling
 * markdown "table of contents". PRIVATE: served only behind the admin secret and
 * never rendered on any public page. Returns `null` when the backend can't be
 * reached (transient cold start); a present object with `value: ""` means the
 * doc has simply never been written yet. */
export async function getIndex(): Promise<SiteIndex | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  const data = await fetchJsonWithRetry<{ value: string; updatedAt: string | null }>(
    `${base}/api/index`,
    { headers: { "x-admin-secret": secret } },
  );
  if (!data) return null;
  return { value: data.value ?? "", updatedAt: data.updatedAt ?? null };
}

export type ResumeRow = {
  slug: string; // "base" | the Resume # (outputs/NNN). Linked from applications.resume.
  kind: string; // "base" | "tailored"
  company: string | null;
  role: string | null;
  date: string | null;
  format: string | null; // "markdown" | "tex"
  body: string | null;
};

/** Fetch every résumé (base + all tailored) from the backend's private endpoint
 * (secret-gated). Called only after the admin session is verified. Returns `null`
 * when the backend can't be reached (transient cold start) vs `[]` for none. */
export async function getFullResumes(): Promise<ResumeRow[] | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  const data = await fetchJsonWithRetry<{ resumes: ResumeRow[] }>(
    `${base}/api/resume/full`,
    { headers: { "x-admin-secret": secret } },
  );
  if (!data) return null;
  return data.resumes ?? [];
}

export type LaunchPathState = {
  done: string[]; settings: unknown; plan: unknown; checks: unknown; updatedAt: string | null;
  /** {plan, days} for the stored plan the last plan write replaced, or null. */
  prevPlan: unknown;
};

/** Fetch the Launch Path plan state (checklist ticks, plan settings and the saved plan) from the
 * backend's master-only endpoint. `settings` is untrusted JSON (null until first
 * saved); callers validate it with parseSettings. Returns `null` when the backend
 * can't be reached. */
export async function getLaunchPath(): Promise<LaunchPathState | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  const data = await fetchJsonWithRetry<LaunchPathState>(`${base}/api/launch-path`, {
    headers: { "x-admin-secret": secret },
  });
  if (!data) return null;
  return { done: Array.isArray(data.done) ? data.done : [], settings: data.settings ?? null, plan: data.plan ?? null, checks: data.checks ?? null, updatedAt: data.updatedAt ?? null, prevPlan: data.prevPlan ?? null };
}

export type StudyTopicMeta = {
  slug: string;
  week: number;
  n: number;
  title: string;
  goal: string;
  itemId: string;
  mins: number;
  updatedAt: string | null;
  /** On the public Study page. Off until Lia presses Publish on the topic. */
  public: boolean;
};
export type StudyTopic = StudyTopicMeta & { body: string };

/** List the bootcamp study topics (no bodies), ordered by week then position.
 * Master-only on the backend. Returns `null` when the backend can't be reached. */
export async function getStudyTopics(): Promise<StudyTopicMeta[] | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  const data = await fetchJsonWithRetry<{ topics: StudyTopicMeta[] }>(`${base}/api/study-topics`, {
    headers: { "x-admin-secret": secret },
  });
  if (!data) return null;
  return Array.isArray(data.topics) ? data.topics : [];
}

/** Fetch one study topic with its markdown body. Call it only for a slug that
 * getStudyTopics() listed: an unknown slug is a 404, which the retrying fetch
 * can't tell apart from a cold backend. The slug is checked here because it
 * becomes part of the request path. Returns `null` when it can't be loaded. */
export async function getStudyTopic(slug: string): Promise<StudyTopic | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.BACKEND_SECRET;
  if (!base || !secret) return null;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return null;
  return fetchJsonWithRetry<StudyTopic>(`${base}/api/study-topics/${slug}`, {
    headers: { "x-admin-secret": secret },
  });
}

/** The Bridge days marked read (0-based), from the table /private/bridge saves to.
 * Read-only. Returns `null` when they can't be loaded. */
export async function getBridgeRead(): Promise<Set<number> | null> {
  try {
    // The driver has no timeout of its own, and a hung query would hold the page open.
    const sql = neon(process.env.BRIDGE_DATABASE_URL!, { fetchOptions: { signal: AbortSignal.timeout(20_000) } });
    const [course] = await sql`SELECT progress FROM bridge_course WHERE id=1`;
    return course ? parseBridgeRead(course.progress) : null;
  } catch {
    return null;
  }
}
