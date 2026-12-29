import { isForbidden } from "@sm/api-client";
import { cookies } from "next/headers";
import { PermissionDenied } from "@/components/PermissionDenied";
import { Shell } from "@/components/Shell";
import { createServerApiClient } from "@/lib/api";
import { DEV_SESSION_COOKIE, isDevSessionActive } from "@/lib/dev-session";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  const dev = isDevSessionActive(cookieStore.get(DEV_SESSION_COOKIE)?.value);

  if (!dev) {
    try {
      const api = await createServerApiClient();
      await api.get("/v1/me");
    } catch (error) {
      if (isForbidden(error)) {
        return <PermissionDenied mode={mode} />;
      }
      // API unreachable or not yet signed into a workspace: still show the empty shell.
    }
  }

  return <Shell mode={mode} devSession={dev} />;
}
