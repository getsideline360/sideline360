import type { ChatEventAnswers } from "@sm/contracts";
import {
  type InfiniteData,
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { announce } from "@/a11y/announce";
import { queryKeys } from "@/api/keys";
import { type FamilyEvent, type FamilyEventsResponse, setEventAnswers } from "./familyApi";
import { ANSWER, type cardName } from "./wording";

/**
 * What the Going / Not going bar and sheet read of an event: a `FamilyEvent`, or a chat card's event with the name the
 * card gives it (157).
 */
export type AnswerEvent = Pick<FamilyEvent, "id" | "startsAt" | "date" | "startTime" | "children"> &
  (Parameters<typeof cardName>[0] | { name: string });

export type ChildAnswer = { childId: string; going: boolean };
type Tap = { startsAt: string; answers: ChildAnswer[] };
type Pages = InfiniteData<FamilyEventsResponse>;
type Values = ReadonlyMap<string, boolean | null>;

/** Every answer save, so the last one to finish knows it is the last. */
export const ANSWER_SAVES = ["family", "answers"] as const;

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

type Children = FamilyEvent["children"];

/** The answers on screen for an event, from Schedule's list and the chat rooms' cards; the one read last wins. */
function cached(client: QueryClient, eventId: string): Values {
  const sources: { at: number; children: Children }[] = [];
  const add = (key: readonly unknown[], children: Children | undefined) => {
    if (children) sources.push({ at: client.getQueryState(key)?.dataUpdatedAt ?? 0, children });
  };
  add(
    queryKeys.familyEvents,
    client
      .getQueryData<Pages>(queryKeys.familyEvents)
      ?.pages.flatMap((p) => p.items)
      .find((e) => e.id === eventId)?.children,
  );
  for (const [key, data] of client.getQueriesData<ChatEventAnswers>({
    queryKey: queryKeys.chatEventAnswersAll,
  }))
    add(key, data?.items.find((e) => e.eventId === eventId)?.children);
  sources.sort((a, b) => a.at - b.at);
  return new Map(sources.flatMap((x) => x.children.map((c) => [c.id, c.going] as const)));
}

const answered = (children: Children, values: Values): Children =>
  children.map((c) => {
    const going = values.get(c.id);
    return going === undefined ? c : { ...c, going };
  });

const goingIn = (children: Children): number => children.filter((c) => c.going === true).length;

/** Puts `values` on screen: Schedule's list, and the chat cards with their count. */
function write(client: QueryClient, eventId: string, values: Values): void {
  client.setQueryData<Pages>(queryKeys.familyEvents, (old) =>
    old
      ? {
          ...old,
          pages: old.pages.map((p) => ({
            ...p,
            items: p.items.map((e) =>
              e.id !== eventId ? e : { ...e, children: answered(e.children, values) },
            ),
          })),
        }
      : old,
  );
  client.setQueriesData<ChatEventAnswers>({ queryKey: queryKeys.chatEventAnswersAll }, (old) =>
    old?.items.some((e) => e.eventId === eventId)
      ? {
          items: old.items.map((e) => {
            if (e.eventId !== eventId) return e;
            const children = answered(e.children, values);
            const going = Math.max(0, e.going + goingIn(children) - goingIn(e.children));
            return { ...e, children, going };
          }),
        }
      : undefined,
  );
}

/**
 * Saving Going / Not going for one event (146). A tap shows at once; one event's taps are sent in order; a tap that
 * doesn't save puts the last saved answer back and sets `failed`; the list and the chat cards are read again when nothing
 * is left to send.
 */
export function useAnswer(
  eventId: string,
  startsAt: string,
): { answer: (answers: ChildAnswer[]) => void; failed: boolean } {
  const client = useQueryClient();
  const failed = useSyncExternalStore(subscribe, () => unsaved.get(client)?.has(eventId) ?? false);
  const { mutate } = useMutation({
    mutationKey: ANSWER_SAVES,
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
      await Promise.all([
        client.cancelQueries({ queryKey: queryKeys.familyEvents }),
        client.cancelQueries({ queryKey: queryKeys.chatEventAnswersAll }),
      ]);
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
      if (client.isMutating({ mutationKey: ANSWER_SAVES }) === 1) {
        void client.invalidateQueries({ queryKey: queryKeys.familyEvents });
        void client.invalidateQueries({ queryKey: queryKeys.chatEventAnswersAll });
      }
    },
  });
  return { answer: (answers) => mutate({ startsAt, answers }), failed };
}
