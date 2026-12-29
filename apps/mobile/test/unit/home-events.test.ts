/** 029, 060: which event is Next up, the 7-day cut, what lands in Changes and Coming up, all caught up, and the day label. */
import { describe, expect, it } from "@jest/globals";
import type { FamilyEvent } from "@sm/contracts";
import {
  allCaughtUp,
  changesOf,
  comingUpOf,
  fillTarget,
  followingOf,
  forChild,
  nextUpDay,
  nextUpOf,
  thisWeekOf,
  weekEnd,
} from "@/features/home/homeEvents";
import { changeNotice, HOME } from "@/features/home/wording";
import { FAM, famEvent } from "../schedules-support";

const day = (n: number) => {
  const d = new Date(Date.UTC(2027, 8, 11 + n));
  return d.toISOString().slice(0, 10);
};
/** The family world's row, with the two instants the contract adds. */
const full = (row: ReturnType<typeof famEvent>): FamilyEvent => ({
  ...row,
  startsAt: `${row.date}T14:00:00Z`,
  endsAt: `${row.date}T15:00:00Z`,
});
const ev = (n: number, team: "hawks" | "comets" | "rangers", date: string, over = {}) =>
  full(famEvent(n, team, { date, ...over }));

describe("Next up", () => {
  it("is the first event that has not ended", () => {
    const events = [
      ev(1, "hawks", day(0), { ended: true }),
      ev(2, "hawks", day(0)),
      ev(3, "hawks", day(1)),
    ];
    expect(nextUpOf(events)?.id).toBe(events[1]?.id);
  });

  it("is a cancelled event when it is the first not ended", () => {
    const events = [
      ev(1, "hawks", day(1), { cancelled: { reason: "lightning", reasonText: null } }),
      ev(2, "hawks", day(2)),
    ];
    expect(nextUpOf(events)?.id).toBe(events[0]?.id);
  });

  it("is nothing when every event has ended", () => {
    expect(nextUpOf([ev(1, "hawks", day(0), { ended: true })])).toBeUndefined();
  });

  it("follows the child filter: a child's own next event, siblings under either child", () => {
    const events = [
      ev(1, "hawks", day(0)), // Ava
      ev(2, "comets", day(1)), // Ben
      ev(3, "rangers", day(2)), // both
    ];
    expect(nextUpOf(forChild(events, FAM.ben))?.id).toBe(events[1]?.id);
    expect(nextUpOf(forChild(events, FAM.ava))?.id).toBe(events[0]?.id);
    expect(forChild(events, FAM.ben).map((e) => e.id)).toContain(events[2]?.id);
    expect(forChild(events, null)).toHaveLength(3);
  });
});

describe("This week", () => {
  it("holds the not-ended events up to 7 days after the org's today, without Next up", () => {
    const events = [
      ev(1, "hawks", day(0)),
      ev(2, "hawks", day(3)),
      ev(3, "hawks", day(7)),
      ev(4, "hawks", day(8)),
      ev(5, "hawks", day(1), { ended: true }),
    ];
    const next = nextUpOf(events);
    expect(thisWeekOf(events, next).map((e) => e.id)).toEqual([events[1]?.id, events[2]?.id]);
  });

  it("counts each event's days from its own org's today", () => {
    const far = full(famEvent(9, "rangers", { date: day(8) }, { orgToday: day(2) }));
    expect(thisWeekOf([ev(1, "hawks", day(0)), far], undefined).map((e) => e.id)).toContain(far.id);
  });

  it("keeps a cancelled event in the list", () => {
    const events = [
      ev(1, "hawks", day(0)),
      ev(2, "hawks", day(2), { cancelled: { reason: "heat", reasonText: null } }),
    ];
    expect(thisWeekOf(events, nextUpOf(events))).toHaveLength(1);
  });

  it("asks the pages to reach 7 days past the latest org today", () => {
    expect(weekEnd([])).toBeNull();
    expect(weekEnd([ev(1, "hawks", day(0))])).toBe(day(7));
  });
});

describe("Next up's day", () => {
  it("says Today, Tomorrow, then the day", () => {
    expect(nextUpDay(ev(1, "hawks", day(0)))).toBe("Today");
    expect(nextUpDay(ev(1, "hawks", day(1)))).toBe("Tomorrow");
    expect(nextUpDay(ev(1, "hawks", day(2)))).toBe("Mon, Sep 13");
  });
});

describe("how far the pages must load", () => {
  const off = { cancelled: { reason: "heat" as const, reasonText: null } };
  it("stops at the end of the week", () => {
    expect(fillTarget([ev(1, "hawks", day(0))])).toBe(day(7));
    expect(fillTarget([])).toBeNull();
  });
  it("reads on while a cancelled Next up has no later event that is on", () => {
    expect(fillTarget([ev(1, "hawks", day(0), off), ev(2, "hawks", day(9), off)])).toBe(day(9));
    expect(fillTarget([ev(1, "hawks", day(0), off), ev(2, "hawks", day(1))])).toBe(day(7));
  });
});

describe("Changes, Coming up and the cancelled card's next event", () => {
  const off = { cancelled: { reason: "heat" as const, reasonText: null } };
  const moved = { changed: { was: { startTime: "10:00" } } };
  const events = [
    ev(1, "hawks", day(0), off), // Next up
    ev(2, "hawks", day(1), moved),
    ev(3, "hawks", day(2), off),
    ev(4, "hawks", day(3)),
    ev(5, "hawks", day(4)),
    ev(6, "hawks", day(9), moved), // past the week
  ];
  const ids = (list: FamilyEvent[]) => list.map((e) => e.id);
  const next = nextUpOf(events);

  it("Changes holds the week's changed and cancelled events, not Next up", () => {
    expect(ids(changesOf(events, next))).toEqual(ids([events[1], events[2]] as FamilyEvent[]));
  });

  it("the next event for a cancelled card is the first still on; none when the card is on", () => {
    expect(followingOf(events, next)?.id).toBe(events[1]?.id);
    expect(followingOf(events.slice(3), events[3])).toBeUndefined();
  });

  it("Coming up leaves out Changes and the card's next event", () => {
    expect(ids(comingUpOf(events, next))).toEqual(ids([events[3], events[4]] as FamilyEvent[]));
    const calm = [ev(1, "hawks", day(0), off), ev(2, "hawks", day(1)), ev(3, "hawks", day(2))];
    expect(ids(comingUpOf(calm, calm[0]))).toEqual([calm[2]?.id]);
  });

  it("all caught up needs a Next up as planned, no changes and a To do known to be empty", () => {
    const plain = ev(7, "hawks", day(0));
    expect(allCaughtUp(plain, [], 0)).toBe(true);
    expect(allCaughtUp(plain, [], 1)).toBe(false);
    expect(allCaughtUp(plain, [], undefined)).toBe(false);
    expect(allCaughtUp(plain, [events[1] as FamilyEvent], 0)).toBe(false);
    expect(allCaughtUp(events[0], [], 0)).toBe(false);
    expect(allCaughtUp(undefined, [], 0)).toBe(false);
  });
});

describe("what a change is called", () => {
  const changed = (was: NonNullable<FamilyEvent["changed"]>["was"]) =>
    changeNotice({ changed: { was } });
  it("a moved start or day leads; a place or arrive change is named for itself", () => {
    expect(changed({ startTime: "10:00", location: "Field 2" })?.headline).toBe(HOME.newTime);
    expect(changed({ date: day(1) })?.headline).toBe(HOME.newDay);
    expect(changed({ location: "Field 2" })?.headline).toBe(HOME.newPlace);
    expect(changed({ arriveTime: null })).toEqual({ headline: HOME.newArrive, was: null });
    expect(changeNotice({ changed: null })).toBeNull();
  });
});
