import { NextResponse } from "next/server";
import { MODE_COOKIE, parseMode } from "@/lib/mode";
import { sameOriginReturnUrl } from "@/lib/return-path";

/** Stores the user's Light/Dark choice. No database access. */
export async function POST(request: Request) {
  const form = await request.formData();
  const mode = parseMode(String(form.get("mode") ?? ""));
  const back = sameOriginReturnUrl(request.headers.get("referer"), request.url);
  const response = NextResponse.redirect(back, { status: 303 });
  if (mode) {
    response.cookies.set(MODE_COOKIE, mode, {
      path: "/",
      sameSite: "lax",
    });
  }
  return response;
}
