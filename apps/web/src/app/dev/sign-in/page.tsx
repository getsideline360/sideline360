import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { isKitAllowed } from "@/lib/dev-session";
import { MODE_COOKIE, modeFromUserChoice, parseMode } from "@/lib/mode";
import { SignInPreview } from "./SignInPreview";

export const dynamic = "force-dynamic";

export default async function SignInPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; mode?: string }>;
}) {
  if (!isKitAllowed(process.env.NODE_ENV)) notFound();
  const cookieStore = await cookies();
  const params = await searchParams;
  const mode = parseMode(params.mode) ?? modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return <SignInPreview initialMode={mode} state={params.state ?? "email"} />;
}
