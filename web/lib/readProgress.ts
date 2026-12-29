// What has been read: study topics (as ticks in the Launch Path tick store) and
// Bridge days. Private: only the pages under /private may show it.

import { createHash } from "node:crypto";

const MAX_TICK_ID = 64; // the backend's limit on a tick id

/** The tick id that records a study topic as read. A slug can be longer than a
 * tick id allows; then it is cut and a hash of the whole slug keeps the id unique. */
export function readTickId(slug: string): string {
  const id = `read-${slug}`;
  if (id.length <= MAX_TICK_ID) return id;
  const hash = createHash("sha256").update(slug).digest("hex").slice(0, 8);
  return `${id.slice(0, MAX_TICK_ID - hash.length - 1)}-${hash}`;
}

/** The slugs of the topics whose read tick is in `done`. */
export function readSlugs(topics: { slug: string }[], done: string[]): Set<string> {
  const ticks = new Set(done);
  return new Set(topics.map((t) => t.slug).filter((slug) => ticks.has(readTickId(slug))));
}

export const BRIDGE_DAYS = 32;

/** The 0-based Bridge days in a stored progress object's `read` list. `null` when
 * the value isn't in the shape the Bridge page saves, so that a format change shows
 * up as "couldn't load" and not as "nothing read". */
export function parseBridgeRead(progress: unknown): Set<number> | null {
  if (!progress || typeof progress !== "object") return null;
  const { read } = progress as { read?: unknown };
  if (!Array.isArray(read)) return null;
  if (!read.every((d) => Number.isInteger(d) && d >= 0 && d < BRIDGE_DAYS)) return null;
  return new Set(read);
}
