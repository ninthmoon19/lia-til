// Public study topics: the ones whose switch Lia turned on from the private
// Study page. Server-side only; no secret is sent, so these routes can never
// return a private topic.

import { fetchJsonWithRetry } from "./net";

export type PublicTopicMeta = {
  slug: string;
  week: number;
  n: number;
  title: string;
  goal: string;
  mins: number;
  updatedAt: string | null;
};
export type PublicTopic = PublicTopicMeta & { body: string };

export const TOPIC_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The public topics (no bodies), by week then position. `null` when the backend can't be reached. */
export async function getPublicStudyTopics(): Promise<PublicTopicMeta[] | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  if (!base) return null;
  const data = await fetchJsonWithRetry<{ topics: PublicTopicMeta[] }>(`${base}/api/public/study-topics`);
  if (!data) return null;
  return Array.isArray(data.topics) ? data.topics : [];
}

/** One public topic with its body. Call it only for a slug the list returned:
 * a private or unknown slug is a 404, which the retrying fetch can't tell apart
 * from a cold backend. */
export async function getPublicStudyTopic(slug: string): Promise<PublicTopic | null> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  if (!base || !TOPIC_SLUG.test(slug) || slug.length > 80) return null;
  return fetchJsonWithRetry<PublicTopic>(`${base}/api/public/study-topics/${slug}`);
}
