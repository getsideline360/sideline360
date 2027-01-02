import { cookies } from "next/headers";
import { SignInPageClient } from "@/components/SignInPageClient";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return <SignInPageClient initialMode={mode} />;
}
