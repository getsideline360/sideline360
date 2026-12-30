import {
  type InfiniteData,
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { announce } from "@/a11y/announce";
import { queryKeys } from "@/api/keys";
import { type FamilyEventsResponse, setEventAnswers } from "./familyApi";
import { ANSWER } from "./wording";

export type ChildAnswer = { childId: string; going: boolean };
type Tap = { startsAt: string; answers: ChildAnswer[] };
type Pages = InfiniteData<FamilyEventsResponse>;
type Values = ReadonlyMap<string, boolean | null>;

/** Every answer save, so the last one to finish knows it is the last. */
const SAVES = ["family", "answers"] as const;

/**
 * The events whose last save didn't happen, until their next tap. Outside the rows, because an event whose day moved
 * gets a new row, which must still say so.
 */
const unsaved = new WeakMap<QueryClient, Set<string>>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function markUnsaved(client: QueryClient, eventId: string, failed: boolean): void {
  const events = unsaved.get(client) ?? new Set<string>();
  unsaved.set(client, events);
  if (failed === events.has(eventId)) return;
  if (failed) events.add(eventId);
  else events.delete(eventId);
  for (const listener of listeners) listener();
}

/**
 * One event's saves that are under way: what the server last held for each child tapped, and which tap touched each
 * child last (a failed tap only puts back the children no later tap has changed).
 */
type Batch = {
  pending: number;
  taps: number;
  saved: Map<string, boolean | null>;
  latest: Map<string, number>;
};
const batches = new WeakMap<QueryClient, Map<string, Batch>>();

function batchesOf(client: QueryClient): Map<string, Batch> {
  let all = batches.get(client);
  if (!all) {
    all = new Map();
    batches.set(client, all);
  }
  return all;
}

const cached = (client: QueryClient, eventId: string): Values =>
  new Map(
    client
      .getQueryData<Pages>(queryKeys.familyEvents)
      ?.pages.flatMap((p) => p.items)
      .find((e) => e.id === eventId)
      ?.children.map((c) => [c.id, c.going]),
  );

function write(client: QueryClient, eventId: string, values: Values): void {
  client.setQueryData<Pages>(queryKeys.familyEvents, (old) =>
    old
      ? {
          ...old,
          pages: old.pages.map((p) => ({
            ...p,
            items: p.items.map((e) =>
              e.id !== eventId
                ? e
                : {
                    ...e,
                    children: e.children.map((c) => {
                      const going = values.get(c.id);
                      return going === undefined ? c : { ...c, going };
                    }),
                  },
            ),
          })),
        }
      : old,
  );
}

/**
 * Saving Going / Not going for one event (146). A tap shows at once; one event's taps are sent in order; a tap that
 * doesn't save puts the last saved answer back and sets `failed`; the list is read again when nothing is left to send.
 */
export function useAnswer(
  eventId: string,
  startsAt: string,
): { answer: (answers: ChildAnswer[]) => void; failed: boolean } {
  const client = useQueryClient();
  const failed = useSyncExternalStore(subscribe, () => unsaved.get(client)?.has(eventId) ?? false);
  const { mutate } = useMutation({
    mutationKey: SAVES,
    scope: { id: `answer-${eventId}` },
    // Online only: with no connection the save fails and says so, rather than waiting unseen.
    networkMode: "always",
    mutationFn: (tap: Tap) => setEventAnswers(eventId, tap),
    onMutate: async (tap) => {
      const all = batchesOf(client);
      const batch = all.get(eventId) ?? {
        pending: 0,
        taps: 0,
        saved: new Map(),
        latest: new Map(),
      };
      all.set(eventId, batch);
      batch.pending += 1;
      batch.taps += 1;
      const n = batch.taps;
      const shown = cached(client, eventId);
      for (const a of tap.answers) {
        if (!batch.saved.has(a.childId)) batch.saved.set(a.childId, shown.get(a.childId) ?? null);
        batch.latest.set(a.childId, n);
      }
      markUnsaved(client, eventId, false);
      await client.cancelQueries({ queryKey: queryKeys.familyEvents });
      write(client, eventId, new Map(tap.answers.map((a) => [a.childId, a.going])));
      return { batch, n };
    },
    onSuccess: (_data, tap, context) => {
      for (const a of tap.answers) context.batch.saved.set(a.childId, a.going);
    },
    onError: (_error, tap, context) => {
      if (!context) return;
      const { batch, n } = context;
      const mine = tap.answers.filter((a) => batch.latest.get(a.childId) === n);
      if (mine.length === 0) return;
      write(
        client,
        eventId,
        new Map(mine.map((a) => [a.childId, batch.saved.get(a.childId) ?? null])),
      );
      markUnsaved(client, eventId, true);
      announce(ANSWER.notSaved);
    },
    onSettled: (_data, _error, _tap, context) => {
      if (context) {
        context.batch.pending -= 1;
        if (context.batch.pending === 0) batchesOf(client).delete(eventId);
      }
      // Not while another save is out: a read now could put an older answer back over it.
      if (client.isMutating({ mutationKey: SAVES }) === 1)
        void client.invalidateQueries({ queryKey: queryKeys.familyEvents });
    },
  });
  return { answer: (answers) => mutate({ startsAt, answers }), failed };
}
