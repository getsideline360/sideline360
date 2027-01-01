import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { getInstallationId } from "@/auth/secure-storage";
import { AdminNotificationsPrompt } from "@/features/admin/AdminNotificationsPrompt";
import { StaffNotificationsPrompt } from "@/features/coach/StaffNotificationsPrompt";
import { retryTransient } from "@/features/common/errors";
import { isPushAvailable } from "@/push/registration";
import { chatApi } from "./chatApi";
import { GuardianChatPrompt } from "./GuardianChatPrompt";

type Asking = {
  /** The asks are on their way, so a prompt may yet stand in place of the page. */
  asking: boolean;
  /** Reads the asks again (joining a read already on its way); true when a prompt is due. */
  recheck: () => Promise<boolean>;
};
const AskingContext = createContext<Asking>({
  asking: false,
  recheck: () => Promise.resolve(false),
});
export const useConsentAsking = (): Asking => useContext(AskingContext);

/**
 * The Chat tab's consent re-ask (spec FR-017, research R6 to R8, contracts "ChatConsentAsks" path): the server says which purposes still
 * need an answer on THIS phone, in order guardian, staff, admin, each with its chat-naming wording. The prompt stands in place of the
 * list; after each answer the asks are read again, and the list shows when none is left. The list is never held back by the read (034):
 * it shows while the asks are on their way, when they can't be read, and when push isn't available in this build. A single chat's room
 * does wait for them (118b): opening it marks its messages read, which must not happen behind a prompt.
 */
export function ChatConsentGate({ children }: { children: ReactNode }) {
  const available = isPushAvailable();
  const [installationId, setInstallationId] = useState<string | null>(null);
  // No id means the asks can't be read: the page shows as it is.
  const [noId, setNoId] = useState(false);
  useEffect(() => {
    if (!available) return;
    let alive = true;
    getInstallationId().then(
      (id) => {
        if (alive) setInstallationId(id);
      },
      () => {
        if (alive) setNoId(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [available]);

  const asks = useQuery({
    queryKey: queryKeys.chatConsentAsks(installationId ?? ""),
    queryFn: () => chatApi.consentAsks(installationId ?? ""),
    enabled: available && installationId !== null,
    retry: retryTransient,
  });
  // A stable callback (`useFocusEffect` runs it again whenever its identity changes): what it needs is read from a ref.
  const { refetch } = asks;
  const due = useRef(false);
  due.current = available && installationId !== null;
  const recheck = useCallback(async () => {
    if (!due.current) return false;
    const { data } = await refetch({ cancelRefetch: false });
    return (data?.asks.length ?? 0) > 0;
  }, [refetch]);
  const reread = useCallback(() => void recheck(), [recheck]);
  useRefreshOnFocus(reread);

  if (!available) return <>{children}</>;
  const next = asks.data?.asks[0];
  const done = () => void asks.refetch();
  const prompt =
    next === "guardian_notices" ? (
      <GuardianChatPrompt onDone={done} />
    ) : next === "staff_notices" ? (
      <StaffNotificationsPrompt variant="teams" onDone={done} root />
    ) : next === "admin_notices" ? (
      <AdminNotificationsPrompt onDone={done} />
    ) : null;
  const asking = !noId && (installationId === null || asks.isLoading);
  if (!prompt) return <AskingContext value={{ asking, recheck }}>{children}</AskingContext>;
  return (
    <>
      {/* The page under it may have set the clock light for its navy header (118b). The staff question has a navy bar of its own and
          sets the clock itself (209). */}
      {next === "staff_notices" ? null : <Stack.Screen options={{ statusBarStyle: "dark" }} />}
      {prompt}
    </>
  );
}
