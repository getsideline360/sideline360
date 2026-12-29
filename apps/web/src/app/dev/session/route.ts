import { NextResponse } from "next/server";
import { DEV_SESSION_COOKIE, isDevSessionAllowed } from "@/lib/dev-session";

/** Local-only session for screenshots. Production builds refuse this route. */
export async function GET(request: Request) {
  if (!isDevSessionAllowed(process.env.NODE_ENV)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const url = new URL(request.url);
  const next = url.searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const response = NextResponse.redirect(new URL(safeNext, url.origin));
  response.cookies.set(DEV_SESSION_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return response;
}
