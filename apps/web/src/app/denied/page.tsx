import { cookies } from "next/headers";
import { PermissionDenied } from "@/components/PermissionDenied";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function DeniedPage() {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return <PermissionDenied mode={mode} />;
}
