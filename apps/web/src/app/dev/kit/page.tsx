import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AppFrame } from "@/components/AppFrame";
import { isDevSessionAllowed } from "@/lib/dev-session";
import { MODE_COOKIE, modeFromUserChoice, parseMode } from "@/lib/mode";
import { KitClient } from "./KitClient";

export const dynamic = "force-dynamic";

export default async function KitPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  if (!isDevSessionAllowed(process.env.NODE_ENV)) notFound();
  const cookieStore = await cookies();
  const params = await searchParams;
  const mode = parseMode(params.mode) ?? modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return (
    <div data-theme={mode} className="kit-theme">
      <AppFrame mode={mode} signedIn>
        <KitClient />
      </AppFrame>
    </div>
  );
}
