import { NextResponse } from "next/server";
import { MODE_COOKIE, parseMode } from "@/lib/mode";

/** Stores the user's Light/Dark choice. No database access. */
export async function POST(request: Request) {
  const form = await request.formData();
  const mode = parseMode(String(form.get("mode") ?? ""));
  const referer = request.headers.get("referer");
  const back = referer ? new URL(referer) : new URL("/", request.url);
  const response = NextResponse.redirect(back, { status: 303 });
  if (mode) {
    response.cookies.set(MODE_COOKIE, mode, {
      path: "/",
      sameSite: "lax",
    });
  }
  return response;
}
