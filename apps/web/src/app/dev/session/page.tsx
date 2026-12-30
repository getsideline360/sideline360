import { notFound } from "next/navigation";
import { isDevSessionAllowed } from "@/lib/dev-session";
import { DevSessionClient } from "./DevSessionClient";

export const dynamic = "force-dynamic";

/** Local-only screenshot session. Production builds return 404 and never read localStorage. */
export default function DevSessionPage() {
  if (!isDevSessionAllowed()) notFound();
  return <DevSessionClient />;
}
