import { neon } from "@neondatabase/serverless";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import { reader } from "./reader";

export const dynamic = "force-dynamic";
const database = () => neon(process.env.BRIDGE_DATABASE_URL!);

export async function GET() {
  if (!(await currentAdmin())) redirect("/api/auth/login?to=bridge");
  const [course] = await database()`SELECT html,progress,revision FROM bridge_course WHERE id=1`;
  return new Response(reader(course.html, course.progress, course.revision), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Frame-Options": "DENY",
      "X-Robots-Tag": "noindex",
    },
  });
}

function valid(p: Record<string, unknown>) {
  const day = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 32;
  return p && day(p.last) && ["read","master","wrong"].every(k => {
    const a = p[k];
    return Array.isArray(a) && a.every(day) && new Set(a).size === a.length;
  }) && ["checks","reading"].every(k => {
    const map = p[k];
    return map && typeof map === "object" && !Array.isArray(map) &&
      Object.entries(map).every(([id,v]) => k === "checks"
        ? /^\d+:\d+$/.test(id) && typeof v === "boolean"
        : /^\d+$/.test(id) && day(Number(id)) && Number.isSafeInteger(v) && v >= 0);
  }) && Object.keys(p).every(k => ["last","read","master","wrong","checks","reading"].includes(k)
    || (["highlight","started","bionic"].includes(k) && typeof p[k] === "boolean")
    || (k === "theme" && ["mist","paper","dark"].includes(String(p[k])))
    || (k === "textsize" && [16,18,21,24].includes(Number(p[k]))));
}

export async function POST(req: Request) {
  if (!(await currentAdmin())) return new Response(null,{status:401});
  if (req.headers.get("sec-fetch-site") !== "same-origin" ||
      req.headers.get("content-type") !== "application/json") return new Response(null,{status:403});
  const body = await req.text();
  if (body.length > 50000) return new Response(null,{status:413});
  let data;
  try { data = JSON.parse(body); } catch { return new Response(null,{status:400}); }
  if (!Number.isSafeInteger(data?.revision) || !valid(data.progress))
    return new Response(null,{status:400});
  const rows = await database()`UPDATE bridge_course SET progress=${JSON.stringify(data.progress)}::jsonb,
    revision=revision+1, updated_at=now() WHERE id=1 AND revision=${data.revision} RETURNING revision`;
  return rows.length ? Response.json(rows[0]) : new Response(null,{status:409});
}
