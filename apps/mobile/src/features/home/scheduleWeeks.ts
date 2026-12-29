/**
 * What the Schedule list covers (specs/032-schedule-list) and its days (145): the cut after the 4th Monday-to-Sunday week, and the
 * month "See more in Month" opens. Pure strings from ISO dates (ADR 0013): no `Intl`, no zone math.
 */
import type { FamilyEvent } from "./familyApi";
import { monthOf } from "./month";

/** The list reaches this many weeks: this week and the ones after it. */
export const LIST_WEEKS = 4;

const DAY_MS = 86_400_000;
const toMs = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const fromMs = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** "2026-12-21" plus `n` days. */
export const addDays = (iso: string, n: number): string => fromMs(toMs(iso) + n * DAY_MS);

/** The Monday on or before `iso`. */
export function mondayOf(iso: string): string {
  const sinceMonday = (new Date(toMs(iso)).getUTCDay() + 6) % 7;
  return addDays(iso, -sinceMonday);
}

/** The last day the list shows: the Sunday ending its last week. */
export const listEnd = (today: string): string => addDays(mondayOf(today), LIST_WEEKS * 7 - 1);

/** The month "See more in Month" opens: the one holding the day after the list's last day. */
export const handOverMonth = (today: string): string => monthOf(addDays(listEnd(today), 1));

export type Day = { date: string; events: FamilyEvent[] };

/**
 * The events up to `listEnd` grouped by day, days in date order, each day in the order given (the server's, by start instant; across org
 * time zones that can differ from date order). An event dated before today (another zone's evening) keeps its own day.
 */
export function daysOf(events: readonly FamilyEvent[], today: string): Day[] {
  const end = listEnd(today);
  const byDate = new Map<string, FamilyEvent[]>();
  for (const e of events) {
    if (e.date > end) continue;
    const day = byDate.get(e.date);
    if (day) day.push(e);
    else byDate.set(e.date, [e]);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, list]) => ({ date, events: list }));
}
