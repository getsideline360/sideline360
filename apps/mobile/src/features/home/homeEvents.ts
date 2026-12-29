import { addDays, dayLabel } from "@sm/domain";
import type { FamilyEvent } from "./familyApi";

/** How many days after the org's today Home reaches. */
export const WEEK_DAYS = 7;

/** The events of one child (all of them when `childId` is null). A sibling event stays under either child. */
export function forChild(events: readonly FamilyEvent[], childId: string | null): FamilyEvent[] {
  return childId === null
    ? [...events]
    : events.filter((e) => e.children.some((c) => c.id === childId));
}

/** Next up: the first event that has not ended. A cancelled one counts: the card says so. */
export function nextUpOf(events: readonly FamilyEvent[]): FamilyEvent | undefined {
  return events.find((e) => !e.ended);
}

/** The next week: the other events that have not ended, up to 7 days after their org's today. */
export function thisWeekOf(
  events: readonly FamilyEvent[],
  next: FamilyEvent | undefined,
): FamilyEvent[] {
  return events.filter(
    (e) => !e.ended && e.id !== next?.id && e.date <= addDays(e.orgToday, WEEK_DAYS),
  );
}

/** The last day the loaded pages must reach for that week to be whole: 7 days after the latest org today seen. */
export function weekEnd(events: readonly FamilyEvent[]): string | null {
  let latest: string | null = null;
  for (const e of events) if (latest === null || e.orgToday > latest) latest = e.orgToday;
  return latest === null ? null : addDays(latest, WEEK_DAYS);
}

/** "Today", "Tomorrow", or "Sat, Sep 11". */
export function nextUpDay(e: Pick<FamilyEvent, "date" | "orgToday">): string {
  if (e.date === e.orgToday) return "Today";
  if (e.date === addDays(e.orgToday, 1)) return "Tomorrow";
  return dayLabel(e.date);
}

/** Changed or cancelled: what Home lists under Changes. */
export function isChange(e: Pick<FamilyEvent, "cancelled" | "changed">): boolean {
  return e.cancelled !== null || e.changed !== null;
}

/** Changes: the changed or cancelled events of the next 7 days. Next up is left out: its card already says it. */
export function changesOf(
  events: readonly FamilyEvent[],
  next: FamilyEvent | undefined,
): FamilyEvent[] {
  return thisWeekOf(events, next).filter(isChange);
}

/** The event a cancelled Next up card points to: the first after it that has not ended and is still on. */
export function followingOf(
  events: readonly FamilyEvent[],
  next: FamilyEvent | undefined,
): FamilyEvent | undefined {
  if (!next?.cancelled) return undefined;
  return events.find((e) => !e.ended && e.id !== next.id && !e.cancelled);
}

/** Coming up: the rest of the next 7 days, without what Changes or the Next up card already shows. */
export function comingUpOf(
  events: readonly FamilyEvent[],
  next: FamilyEvent | undefined,
): FamilyEvent[] {
  const following = followingOf(events, next)?.id;
  return thisWeekOf(events, next).filter((e) => !isChange(e) && e.id !== following);
}

/**
 * "You're all caught up": there is a Next up that stands as planned, nothing under Changes, and To do is known to be empty
 * (`todo` undefined while it is loading or after it failed).
 */
export function allCaughtUp(
  next: FamilyEvent | undefined,
  changes: readonly FamilyEvent[],
  todo: number | undefined,
): boolean {
  return next !== undefined && !isChange(next) && changes.length === 0 && todo === 0;
}

/**
 * How far the loaded pages must reach: 7 days past the latest org today, or, with a cancelled Next up and no later event
 * still on in the pages so far, the last loaded date (so the next page is read while there is one).
 */
export function fillTarget(events: readonly FamilyEvent[]): string | null {
  const next = nextUpOf(events);
  if (next?.cancelled && !followingOf(events, next)) return events.at(-1)?.date ?? null;
  return weekEnd(events);
}
