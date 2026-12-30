import { CHAT_EVENT_ANSWERS_MAX, type ChatEventAnswers } from "@sm/contracts";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { queryKeys } from "@/api/keys";
import { retryTransient } from "@/features/common/errors";
import { ANSWER_SAVES } from "@/features/home/useAnswer";
import { chatApi } from "./chatApi";

export type EventAnswer = ChatEventAnswers["items"][number];

type Ids = { current: readonly string[] };
/**
 * The events each mounted room shows, by team. One team's chat can be open in two tabs' stacks at once; they share one
 * entry, so every read asks for all of their events and none drops another's.
 */
const mounted = new WeakMap<QueryClient, Map<string, Set<Ids>>>();

function roomsOf(client: QueryClient, teamId: string): Set<Ids> {
  const teams = mounted.get(client) ?? new Map<string, Set<Ids>>();
  mounted.set(client, teams);
  const rooms = teams.get(teamId) ?? new Set<Ids>();
  teams.set(teamId, rooms);
  return rooms;
}

/**
 * The count, the reader's own children's answers and the post that carries the bar, for the events on a room's cards
 * (157). Not live: read when the cards arrive, when `stamp` (what the cards say) changes, on `refetch`, and after a save.
 * A failed read leaves the cards without them.
 */
export function useEventAnswers(
  teamId: string,
  eventIds: readonly string[],
  stamp = "",
): { answers: ReadonlyMap<string, EventAnswer>; refetch: () => void } {
  const client = useQueryClient();
  const enabled = eventIds.length > 0;
  const ids = useRef(eventIds);
  ids.current = eventIds;
  useEffect(() => {
    const rooms = roomsOf(client, teamId);
    rooms.add(ids);
    return () => {
      rooms.delete(ids);
    };
  }, [client, teamId]);
  const query = useQuery({
    queryKey: queryKeys.chatEventAnswers(teamId),
    queryFn: async (): Promise<ChatEventAnswers> => {
      const all = [
        ...new Set([...eventIds, ...[...roomsOf(client, teamId)].flatMap((r) => r.current)]),
      ];
      const reads = [];
      for (let i = 0; i < all.length; i += CHAT_EVENT_ANSWERS_MAX)
        reads.push(chatApi.eventAnswers(teamId, all.slice(i, i + CHAT_EVENT_ANSWERS_MAX)));
      return { items: (await Promise.all(reads)).flatMap((r) => r.items) };
    },
    enabled,
    retry: retryTransient,
  });
  const { refetch: read } = query;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const refetch = useCallback(() => {
    // Not while a save is out (it reads again itself): a read now could put an older answer back over it.
    if (!enabledRef.current || client.isMutating({ mutationKey: ANSWER_SAVES }) > 0) return;
    // A read already under way may have left before the change: it is dropped, not joined.
    void client.cancelQueries({ queryKey: queryKeys.chatEventAnswers(teamId) }).then(() => read());
  }, [client, teamId, read]);

  // The first cards start the read by themselves, unless another room's read, without them, may be the one under way.
  const seen = useRef("");
  useEffect(() => {
    const was = seen.current;
    seen.current = stamp;
    if (was !== stamp && (was !== "" || roomsOf(client, teamId).size > 1)) refetch();
  }, [stamp, refetch, client, teamId]);

  return {
    answers: new Map(query.data?.items.map((item) => [item.eventId, item])),
    refetch,
  };
}
