import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { baseUrl } from "@/lib/auth";

// Start the GitHub OAuth authorization-code flow.
export async function GET(request: Request) {
  const base = await baseUrl();
  const bridge = new URL(request.url).searchParams.get("to") === "bridge";
  // Start on the registered host so the state cookie also reaches the callback.
  if (base === "https://lia-til.com" || base === "https://www.lia-til.com") {
    return NextResponse.redirect("https://lia-til.vercel.app/api/auth/login" + (bridge ? "?to=bridge" : ""));
  }
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "GITHUB_CLIENT_ID not set" }, { status: 500 });
  }

  // CSRF guard: a random state we hand to GitHub and re-check on callback.
  const state = (bridge ? "bridge." : "") + crypto.randomUUID();
  (await cookies()).set("lt_oauth_state", state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600, // 10 minutes to complete the round-trip
  });

  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${base}/api/auth/callback`);
  url.searchParams.set("scope", "read:user");
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");

  return NextResponse.redirect(url.toString());
}
