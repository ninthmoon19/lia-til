// Which requests may have a piece of the homepage's song. This only discourages
// copying: headers can be forged, and whatever a browser plays can be recorded.

/** The piece number for "0", "1", ... below `count`, else null. */
export function pieceNumber(raw: string, count: number): number | null {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return n < count && String(n) === raw ? n : null;
}

/** True when the request comes from a page on this site, not from another site
 * or the address bar. Browsers without Sec-Fetch-Site are judged by Referer. */
export function fromThisSite(headers: Headers, host: string): boolean {
  const site = headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  try {
    return new URL(headers.get("referer") ?? "").host === host;
  } catch {
    return false;
  }
}
