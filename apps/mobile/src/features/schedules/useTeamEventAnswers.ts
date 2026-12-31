import { useQuery } from "@tanstack/react-query";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { retryTransient } from "@/features/common/errors";
import { type Scope, scheduleApi } from "./scheduleApi";
import { eventKey } from "./useTeamSchedule";

/**
 * Who has answered for one event, as the coach or admin reads it (156). Its own request, so the time and place never wait
 * on it; read again when the page comes back into view. The key sits under the event's, so whatever makes the event stale
 * makes this stale too. Held in memory only (names of children).
 */
export function useTeamEventAnswers(scope: Scope, eventId: string) {
  const query = useQuery({
    queryKey: [...eventKey(scope, eventId), "answers"],
    queryFn: () => scheduleApi.answers(scope, eventId),
    retry: retryTransient,
  });
  useRefreshOnFocus(query.refetch);
  return query;
}
