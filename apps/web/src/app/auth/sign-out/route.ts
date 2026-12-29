import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEV_SESSION_COOKIE } from "@/lib/dev-session";
import { createServerSupabase } from "@/lib/supabase/server";

/** Sign-out only: clears the Auth cookies. No database access. */
export async function POST(request: Request) {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(DEV_SESSION_COOKIE);
  return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
}
