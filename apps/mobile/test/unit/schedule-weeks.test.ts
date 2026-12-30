/** The Schedule list's reach (032 [A7]: weeks start on Monday, the 4-week cut, the hand-over month) and its days (145 [A1]). */
import { describe, expect, it } from "@jest/globals";
import type { FamilyEvent } from "@sm/contracts";
import { forChild } from "@/features/home/homeEvents";
import {
  daysOf,
  handOverMonth,
  LIST_WEEKS,
  listEnd,
  mondayOf,
} from "@/features/home/scheduleWeeks";
import { FAM, famEvent } from "../schedules-support";

const full = (row: ReturnType<typeof famEvent>): FamilyEvent => ({
  ...row,
  startsAt: `${row.date}T14:00:00Z`,
  endsAt: `${row.date}T15:00:00Z`,
});
const ev = (n: number, team: "hawks" | "comets" | "rangers", date: string) =>
  full(famEvent(n, team, { date }));

describe("weeks start on Monday", () => {
  it("a Sunday belongs to the week before it, a Monday starts its own", () => {
    expect(mondayOf("2027-09-12")).toBe("2027-09-06"); // Sunday
    expect(mondayOf("2027-09-13")).toBe("2027-09-13"); // Monday
    expect(mondayOf("2027-09-11")).toBe("2027-09-06"); // Saturday
  });
});

describe("grouping and the 4-week cut", () => {
  const today = FAM.today; // Sat 2027-09-11: weeks of 9/6, 9/13, 9/20, 9/27 (ends Sun 10/3)
  it("the list ends on the Sunday of the 4th week", () => {
    expect(LIST_WEEKS).toBe(4);
    expect(listEnd(today)).toBe("2027-10-03");
  });
  it("groups by day in order, and drops what is after the 4th week", () => {
    const events = [
      ev(1, "hawks", "2027-09-11"),
      ev(2, "comets", "2027-09-11"),
      ev(3, "hawks", "2027-09-14"),
      ev(4, "hawks", "2027-10-03"),
      ev(5, "hawks", "2027-10-04"),
    ];
    const days = daysOf(events, today);
    expect(days.map((d) => d.date)).toEqual(["2027-09-11", "2027-09-14", "2027-10-03"]);
    expect(days.map((d) => d.events.length)).toEqual([2, 1, 1]);
  });
  it("an event dated before today (another zone's evening) keeps its own day", () => {
    const days = daysOf([ev(1, "hawks", "2027-09-10"), ev(2, "hawks", "2027-09-11")], today);
    expect(days.map((d) => d.date)).toEqual(["2027-09-10", "2027-09-11"]);
  });
  it("orders days by the org's date when the server's start order differs, and keeps the server's order in a day", () => {
    const wed = ev(1, "hawks", "2027-09-15");
    const tue = ev(2, "comets", "2027-09-14");
    const wed2 = ev(3, "comets", "2027-09-15");
    const days = daysOf([wed, tue, wed2], today);
    expect(days.map((d) => d.events.map((e) => e.id))).toEqual([[tue.id], [wed.id, wed2.id]]);
  });
  it("nothing to show is no days", () => {
    expect(daysOf([], today)).toEqual([]);
  });
  it("follows the child filter: a sibling event stays under either child", () => {
    const events = [
      ev(1, "hawks", "2027-09-11"), // Ava
      ev(2, "comets", "2027-09-14"), // Ben
      ev(3, "rangers", "2027-09-16"), // both
    ];
    const ben = daysOf(forChild(events, FAM.ben), today).flatMap((d) => d.events.map((e) => e.id));
    expect(ben).toEqual([events[1]?.id, events[2]?.id]);
  });
});

describe("the month 'See more in Month' opens", () => {
  it("is the month of the day after the list's last day", () => {
    expect(handOverMonth("2027-09-11")).toBe("2027-10"); // list ends Oct 3
    expect(handOverMonth("2027-09-06")).toBe("2027-10"); // ends Oct 3
    expect(handOverMonth("2027-09-01")).toBe("2027-09"); // ends Sep 26: Sep 27 is still September
  });
  it("crosses a year", () => {
    expect(handOverMonth("2027-12-15")).toBe("2028-01"); // list ends Jan 9 2028
    expect(listEnd("2027-12-15")).toBe("2028-01-09");
  });
});
