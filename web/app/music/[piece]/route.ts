import { readFile } from "node:fs/promises";
import path from "node:path";
import { get } from "@vercel/blob";
import { fromThisSite, pieceNumber } from "@/lib/music";

// The homepage's song, in scrambled pieces. The pieces are not in this repository:
// in production they are in a private Blob store, on a laptop in MUSIC_DIR.
const PIECES = 8;

// Kept in memory while the server instance lives, so most listeners cost no storage request.
const kept = new Map<number, Uint8Array<ArrayBuffer>>();

async function load(n: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const have = kept.get(n);
  if (have) return have;
  let bytes: Uint8Array<ArrayBuffer>;
  if (process.env.MUSIC_DIR) {
    bytes = new Uint8Array(await readFile(path.join(/* turbopackIgnore: true */ process.env.MUSIC_DIR, `${n}.bin`)));
  } else {
    const blob = await get(`music/${n}.bin`, { access: "private" });
    if (!blob?.stream) return null;
    bytes = new Uint8Array(await new Response(blob.stream).arrayBuffer());
  }
  kept.set(n, bytes);
  return bytes;
}

export async function GET(request: Request, { params }: { params: Promise<{ piece: string }> }) {
  const n = pieceNumber((await params).piece, PIECES);
  if (n === null) return new Response(null, { status: 404 });

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  if (!fromThisSite(request.headers, host)) return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });

  try {
    const body = await load(n);
    if (!body) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    return new Response(body, {
      headers: {
        "Content-Type": "application/octet-stream",
        // Kept by the visitor's browser only: a shared cache would skip the check above.
        "Cache-Control": "private, max-age=604800",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (error) {
    console.error("music piece failed", n, error);
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
