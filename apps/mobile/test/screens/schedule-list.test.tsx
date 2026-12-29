/**
 * The Schedule tab's list (`@/app/(tabs)/schedule/index`, ScheduleScreen; 015 US2, rebuilt by specs/032-schedule-list; look and days, 145).
 * Days with events (the 4-week cut, pages read until the 4 weeks are in), rows (cancelled, changed, siblings,
 * opening the event page, focus back), the child filter, "See more in Month", empty / loading / error / no children, accessibility.
 * Ids: schedule-title, schedule-day-<date>, schedule-row-<eventId>, schedule-see-more, schedule-empty.
 * The fake pages like the service (opaque keyset cursor on (start, id), `pageSize` caps a page): `fake-api/family-events.ts`.
 */
import { describe, expect, it } from "@jest/globals";
import { act, fireEvent, userEvent, waitFor, within } from "@testing-library/react-native";
import Schedule from "@/app/(tabs)/schedule/index";
import { allText, freezeToday, itIsAccessibleLargest, press, textOf } from "../_support";
import { harness } from "../fake-api/harness";
import { EV } from "../fake-api/schedules";
import { renderApp } from "../render";
import {
  eventHref,
  expectHeaders,
  expectTapTargets,
  FAM,
  FAM_EV,
  FAM_EV017,
  famApi,
  famChildren017One,
  famChildren017Three,
  famEvent,
  famEvents,
  famEvents017,
  familyReads,
  famMany,
  holdGets,
  labelOf,
  stateOf,
  struckTexts,
  testIdsIn,
} from "../schedules-support";

freezeToday(FAM.today);

const open = (api = famApi(), extra: Record<string, unknown> = {}) =>
  renderApp(<Schedule />, { api, ...extra });
type R = Awaited<ReturnType<typeof open>>;
const rowIds = (r: R) =>
  testIdsIn(r.view.container)
    .filter((i) => i.startsWith("schedule-row-"))
    .map((i) => i.slice("schedule-row-".length));
const dayIds = (r: R) => testIdsIn(r.view.container).filter((i) => i.startsWith("schedule-day-"));
describe("[A1] grouped by day", () => {
  it("every event of both children in the next 4 weeks, under its day, in order; the ended one is not there", async () => {
    const r = await open();
    expect(rowIds(r)).toEqual([
      FAM_EV.f1,
      FAM_EV.f2,
      FAM_EV.f3,
      FAM_EV.f4,
      FAM_EV.f5,
      FAM_EV.f6,
      FAM_EV.f7,
    ]);
    expect(rowIds(r)).not.toContain(FAM_EV.f0);
    const today = within(r.byTestId("schedule-day-2027-09-11"));
    expect(today.queryByTestId(`schedule-row-${FAM_EV.f2}`)).not.toBeNull();
    expect(today.queryByTestId(`schedule-row-${FAM_EV.f3}`)).toBeNull();
    expect(today.getByRole("header", { name: /^Today, Sat, Sep 11$/ })).toBeTruthy();
  });

  it("the list ends at the 4th week: later events are not shown (Oct 2 is, Oct 9 is not)", async () => {
    const r = await open(famApi({ events: famEvents017() }));
    expect(dayIds(r)).toContain("schedule-day-2027-10-02");
    expect(rowIds(r)).toContain(FAM_EV017.m1);
    expect(rowIds(r)).not.toContain(FAM_EV017.m2);
    expect(rowIds(r)).not.toContain(FAM_EV017.m3);
  });

  it("the heading is 'Schedule', a header; focus lands on it", async () => {
    const r = await open();
    expect(textOf(r.byTestId("schedule-title"))).toBe("Schedule");
    expectHeaders(r, "schedule-title");
    expect(r.focus.testID()).toBe("schedule-title");
  });

  it("[A2] a row shows the time, title and 'arrive · place' line; the child is spoken, not written", async () => {
    const r = await open();
    const row = r.byTestId(`schedule-row-${FAM_EV.f1}`);
    const text = textOf(row);
    for (const part of ["9:00", "Hawks 10U", "Riverside", "Field 3"]) expect(text).toContain(part);
    expect(text).toMatch(/Arrive 8:30\sAM/);
    expect(text).not.toContain("Ava");
    for (const part of ["Ava", "9:00 AM", "Field 3"]) expect(labelOf(row)).toContain(part);
  });

  it("two events at one start, from two teams, both show", async () => {
    const r = await open(famApi({ events: famMany(1) })); // Hawks and Comets practice at 18:00 on the same day
    expect(rowIds(r)).toHaveLength(2);
  });
});

describe("[US2 AS-2] cancelled and changed", () => {
  it("a cancelled row: the Cancelled label, a struck-through title, 'Cancelled · Lightning', spoken", async () => {
    const r = await open();
    const row = r.byTestId(`schedule-row-${FAM_EV.f4}`);
    expect(textOf(row)).toContain("Cancelled");
    expect(textOf(row)).toContain("Cancelled · Lightning");
    expect(struckTexts(row).join(" ")).toContain("Practice");
    expect(struckTexts(row).join(" ")).toContain("5:00");
    expect(labelOf(row)).toContain("Cancelled · Lightning");
  });

  it("[A3] a changed row: the new time in the tile, 'New time' and the old time struck, spoken", async () => {
    const r = await open();
    const row = r.byTestId(`schedule-row-${FAM_EV.f5}`);
    expect(textOf(row)).toContain("New time");
    expect(struckTexts(row).join(" ")).toMatch(/10:00\sAM/);
    expect(labelOf(row)).toContain("New time, was 10:00 AM");
  });

  it("[A3] a change that is not the time is named for itself", async () => {
    const moved = famEvent(30, "hawks", {
      date: "2027-09-13",
      changed: { was: { location: "Field 9" } },
    } as never);
    const r = await open(famApi({ events: [moved] }));
    const row = r.byTestId(`schedule-row-${moved.id}`);
    expect(textOf(row)).toContain("New place");
    expect(textOf(row)).not.toContain("New time");
    expect(labelOf(row)).toContain("was Field 9");
  });

  it("an ordinary row has neither", async () => {
    const r = await open();
    const text = textOf(r.byTestId(`schedule-row-${FAM_EV.f3}`));
    expect(text).not.toContain("Cancelled");
    expect(text).not.toContain("New ");
  });
});

describe("[US2 AS-3] siblings on one team", () => {
  it("the team's event shows once, naming 'Ava and Ben'", async () => {
    const r = await open();
    expect(r.view.queryAllByTestId(`schedule-row-${FAM_EV.f6}`)).toHaveLength(1);
    expect(labelOf(r.byTestId(`schedule-row-${FAM_EV.f6}`))).toContain("Ava and Ben");
  });

  it("tapping it opens the event page of the first child by first name (Ava), over Schedule", async () => {
    const r = await open();
    await press(r, `schedule-row-${FAM_EV.f6}`);
    expect(r.router.lastHref()).toBe(eventHref("schedule", FAM.ava, FAM.rangers, FAM_EV.f6));
    expect(r.router.calls.at(-1)?.method).toBe("push");
  });

  it("a row of one child opens that child's page (Ben's Comets event opens as Ben)", async () => {
    const r = await open();
    await press(r, `schedule-row-${FAM_EV.f4}`);
    expect(r.router.lastHref()).toBe(eventHref("schedule", FAM.ben, FAM.comets, FAM_EV.f4));
  });
});

describe("[A4] pages are read until the 4 weeks are in", () => {
  // famMany: Hawks practices on consecutive days from Oct 1 (EV 300..), with a Comets practice at the same start every 5th day. The 4th week ends Oct 3.
  it("reads on without scrolling while a page ends inside the 4 weeks, shows each event once, and stops after", async () => {
    const api = famApi({ events: famMany(12), pageSize: 2 });
    const r = await open(api);
    expect(rowIds(r)).toEqual([EV(300), EV(600), EV(301), EV(302)]);
    expect(new Set(rowIds(r)).size).toBe(4);
    const reads = familyReads(api).map((c) => c.path);
    expect(reads[0]).not.toContain("cursor=");
    expect(reads[1]).toContain("cursor=");
    expect(reads.length).toBeLessThanOrEqual(3);
    const count = reads.length;
    await r.settle();
    expect(familyReads(api)).toHaveLength(count);
  });

  it("a failed next page keeps the rows already loaded and shows the error box with Try again", async () => {
    const api = famApi({ events: famMany(12), pageSize: 2 });
    api.fail("GET", /cursor=/, { status: 500, code: "internal" }, 3);
    const r = await open(api);
    await waitFor(() => expect(within(r.view.container).queryByTestId("banner")).not.toBeNull());
    expect(rowIds(r).length).toBeGreaterThan(0);
  });
});

describe("[A4] See more in Month", () => {
  it("switches to Month showing the month after the list's last day (Oct 3 -> October 2027)", async () => {
    const r = await open(famApi({ events: famEvents017() }));
    await press(r, "schedule-see-more");
    expect(r.byTestId("schedule-mode-month").props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(textOf(r.byTestId("schedule-month-title"))).toBe("October");
  });

  it("tapping the Month switch still opens today's month", async () => {
    const r = await open(famApi({ events: famEvents017() }));
    await press(r, "schedule-mode-month");
    expect(textOf(r.byTestId("schedule-month-title"))).toBe("September");
  });
});

describe("[US2 AS-5] nothing to show", () => {
  it("no upcoming events, with children: 'Nothing scheduled' and the empty body", async () => {
    const r = await open(famApi({ events: [] }));
    expect(textOf(r.byTestId("schedule-empty"))).toContain("Nothing in the next 4 weeks");
    expect(allText(r)).toContain("Games and practices show up here once they're added.");
    expect(rowIds(r)).toEqual([]);
    expect(r.queryByTestId("schedule-mode-month")).not.toBeNull();
  });

  it("events only after the 4 weeks: the empty box, and See more in Month opens the month after the list", async () => {
    const r = await open(famApi({ events: famEvents017().filter((e) => e.date > "2027-10-03") }));
    expect(r.queryByTestId("schedule-empty")).not.toBeNull();
    expect(rowIds(r)).toEqual([]);
    await press(r, "schedule-see-more");
    expect(textOf(r.byTestId("schedule-month-title"))).toBe("October");
  });

  it("[042] no children: the same empty state as anyone with nothing scheduled, and no way to add a child from here", async () => {
    const r = await open(famApi({ children: false, events: [] }));
    expect(r.queryByTestId("schedule-empty")).not.toBeNull();
    expect(r.view.queryByRole("button", { name: "Add a child" })).toBeNull();
  });
});

describe("[US2 AS-6] a row opens the event over Schedule", () => {
  it("Back focuses the row that was tapped", async () => {
    const r = await open();
    await press(r, `schedule-row-${FAM_EV.f3}`);
    expect(r.router.lastHref()).toBe(eventHref("schedule", FAM.ava, FAM.hawks, FAM_EV.f3));
    await r.nav.refocus();
    expect(r.focus.testID()).toBe(`schedule-row-${FAM_EV.f3}`);
  });

  it("coming back never calls scrollTo (the scroll stays) and keeps the rows", async () => {
    const r = await open();
    let scrolls = 0;
    for (const ref of harness.scrollRefs) {
      const node = (ref as { current: { scrollTo?: unknown } | null }).current;
      if (node)
        node.scrollTo = () => {
          scrolls += 1;
        };
    }
    await press(r, `schedule-row-${FAM_EV.f3}`);
    await r.nav.refocus();
    expect(scrolls).toBe(0);
    expect(rowIds(r)).toContain(FAM_EV.f5);
  });

  it("a second press of the Schedule tab scrolls the list to the top", async () => {
    const r = await open();
    let scrolled: unknown = null;
    for (const ref of harness.scrollRefs) {
      const node = (ref as { current: { scrollTo?: unknown; scrollToLocation?: unknown } | null })
        .current;
      if (node) {
        const record = (o: unknown) => {
          scrolled = o;
        };
        node.scrollTo = record;
        node.scrollToLocation = record;
      }
    }
    expect(harness.tabRepress.size).toBeGreaterThan(0);
    for (const press of harness.tabRepress) press();
    expect(scrolled).not.toBeNull();
    expect(r.queryByTestId("schedule-title")).not.toBeNull();
  });
});

describe("[A4] the List / Month switch and the child key", () => {
  it("the switch (List selected) and the key (Ava and Ben, neither chosen) are under the heading", async () => {
    const r = await open();
    expect(r.byTestId("schedule-mode-list").props.accessibilityState).toMatchObject({
      selected: true,
    });
    for (const id of [FAM.ava, FAM.ben])
      expect(stateOf(r.byTestId(`schedule-chip-${id}`)).selected).toBe(false);
  });

  it("Ben chosen: only events naming Ben; the sibling row still names 'Ava and Ben'", async () => {
    const r = await open();
    await press(r, `schedule-chip-${FAM.ben}`);
    expect(rowIds(r)).toEqual([FAM_EV.f2, FAM_EV.f4, FAM_EV.f6]);
    expect(stateOf(r.byTestId(`schedule-chip-${FAM.ben}`)).selected).toBe(true);
    expect(labelOf(r.byTestId(`schedule-row-${FAM_EV.f6}`))).toContain("Ava and Ben");
  });

  it("[017 FR-006] with Ben chosen, the sibling row opens Ben's event page, not Ava's", async () => {
    const r = await open();
    await press(r, `schedule-chip-${FAM.ben}`);
    await press(r, `schedule-row-${FAM_EV.f6}`);
    expect(r.router.lastHref()).toBe(eventHref("schedule", FAM.ben, FAM.rangers, FAM_EV.f6));
  });

  it("tapping the chosen child again brings every row back; tapping the other switches", async () => {
    const r = await open();
    await press(r, `schedule-chip-${FAM.ben}`);
    await press(r, `schedule-chip-${FAM.ava}`);
    expect(stateOf(r.byTestId(`schedule-chip-${FAM.ben}`)).selected).toBe(false);
    expect(rowIds(r)).not.toContain(FAM_EV.f2);
    await press(r, `schedule-chip-${FAM.ava}`);
    expect(stateOf(r.byTestId(`schedule-chip-${FAM.ava}`)).selected).toBe(false);
    expect(rowIds(r)).toHaveLength(7);
  });

  it("a chosen child with nothing in the 4 weeks: the empty box", async () => {
    const r = await open(famApi({ events: famEvents().filter((e) => e.team.id === FAM.hawks) }));
    await press(r, `schedule-chip-${FAM.ben}`);
    expect(r.queryByTestId("schedule-empty")).not.toBeNull();
    expect(rowIds(r)).toEqual([]);
  });
});

describe("[A5] the key folds into Names", () => {
  const third = "c3333333-0000-4000-8000-000000000003";
  const layout = (r: R, id: string, width: number) =>
    act(async () => {
      fireEvent(r.view.getByTestId(id, { includeHiddenElements: true }), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width, height: 44 } },
      });
    });
  const measured = async (nameWidth: number) => {
    const r = await open(famApi({ kids: famChildren017Three() }));
    await layout(r, "schedule-key", 288);
    for (const id of [FAM.ava, FAM.ben, third])
      await layout(r, `schedule-key-measure-${id}`, nameWidth);
    return r;
  };

  it("names that fit two lines stay open", async () => {
    const r = await measured(60);
    expect(r.queryByTestId("schedule-names")).toBeNull();
    expect(r.queryByTestId(`schedule-chip-${third}`)).not.toBeNull();
  });

  it("three lines of names fold; the sheet lists every full name, and one filters and then clears", async () => {
    const r = await measured(200);
    expect(r.queryByTestId(`schedule-chip-${FAM.ben}`)).toBeNull();
    await press(r, "schedule-names");
    expect(textOf(r.byTestId(`schedule-names-${third}`))).toContain("Ben Okafor");
    await press(r, `schedule-names-${FAM.ben}`);
    expect(r.queryByTestId("schedule-names-sheet")).toBeNull();
    expect(rowIds(r)).toEqual([FAM_EV.f2, FAM_EV.f4, FAM_EV.f6]);
    // The chosen child stands beside Names, so it is plain who is shown.
    expect(stateOf(r.byTestId(`schedule-chip-${FAM.ben}`)).selected).toBe(true);
    await press(r, "schedule-names");
    expect(stateOf(r.byTestId(`schedule-names-${FAM.ben}`)).selected).toBe(true);
    await press(r, `schedule-names-${FAM.ben}`);
    expect(rowIds(r)).toHaveLength(7);
  });

  it("clearing the chosen child beside Names moves focus to Names", async () => {
    const r = await measured(200);
    await press(r, "schedule-names");
    await press(r, `schedule-names-${FAM.ben}`);
    await press(r, `schedule-chip-${FAM.ben}`);
    expect(r.queryByTestId(`schedule-chip-${FAM.ben}`)).toBeNull();
    expect(rowIds(r)).toHaveLength(7);
    expect(r.focus.testID()).toBe("schedule-names");
  });

  it("unfolds when the names fit again (a smaller text size)", async () => {
    const r = await measured(200);
    for (const id of [FAM.ava, FAM.ben, third]) await layout(r, `schedule-key-measure-${id}`, 60);
    expect(r.queryByTestId("schedule-names")).toBeNull();
    expect(r.queryByTestId(`schedule-chip-${FAM.ben}`)).not.toBeNull();
  });
});

describe("[A6] one child", () => {
  it("no key and no marks", async () => {
    const r = await open(famApi({ kids: famChildren017One() }));
    expect(r.queryByTestId("schedule-key")).toBeNull();
    const row = r.byTestId(`schedule-row-${FAM_EV.f1}`);
    expect(textOf(row)).toMatch(/Field 3$/); // no letter after the line
    expect(labelOf(row)).toContain("Ava");
  });
});

describe("[Edge] failures, loading and lost access", () => {
  it("a failed first read: an error box with Try again, and Try again reads again", async () => {
    const api = famApi();
    api.fail("GET", "/v1/family/events", { status: 500, code: "internal" }, 2);
    const r = await open(api);
    expect(r.queryByTestId("banner")).not.toBeNull();
    await userEvent.press(r.byTestId("banner-retry"));
    await r.settle();
    expect(r.queryByTestId("banner")).toBeNull();
    expect(rowIds(r)).toHaveLength(7);
  });

  it("the first read shows placeholder rows, never the empty box", async () => {
    const api = famApi();
    const held = holdGets(api, /^\/v1\/family\/events$/);
    const r = await open(api);
    expect(r.queryByTestId("placeholder")).not.toBeNull();
    expect(r.queryByTestId("schedule-empty")).toBeNull();
    held.release();
    await r.settle();
    expect(r.queryByTestId("placeholder")).toBeNull();
    expect(rowIds(r)).toHaveLength(7);
  });

  it("a failed refresh keeps the rows and shows the error box above them, not after the last row (convergence T032)", async () => {
    const api = famApi();
    const r = await open(api);
    expect(rowIds(r)).toHaveLength(7);
    api.fail("GET", /^\/v1\/family\/events/, { status: 500, code: "internal" }, 5);
    await r.nav.refocus();
    await waitFor(() => expect(r.queryByTestId("banner")).not.toBeNull());
    expect(rowIds(r)).toHaveLength(7);
    const ids = testIdsIn(r.view.container);
    expect(ids.indexOf("banner")).toBeLessThan(ids.findIndex((i) => i.startsWith("schedule-row-")));
  });

  it("a team the adult lost: its events go at the next refresh", async () => {
    const api = famApi();
    const r = await open(api);
    expect(rowIds(r)).toContain(FAM_EV.f3);
    api.seed({ family: { events: famEvents().filter((e) => e.team.id !== FAM.hawks) } });
    await r.nav.refocus();
    await r.settle();
    expect(rowIds(r)).not.toContain(FAM_EV.f3);
    expect(rowIds(r)).toContain(FAM_EV.f2);
  });
});

describe("[FR-013] accessibility", () => {
  itIsAccessibleLargest("[FR-013] [US2]", "Schedule list", (v) => open(famApi(), v));
  itIsAccessibleLargest("[FR-013] [US2 AS-5]", "Schedule, nothing scheduled", (v) =>
    open(famApi({ events: [] }), v),
  );
  itIsAccessibleLargest("[FR-013] [US2 AS-5]", "Schedule, no children", (v) =>
    open(famApi({ children: false, events: [] }), v),
  );
  it("[FR-013] the heading is a header; rows reach 44 pt", async () => {
    const r = await open();
    expectHeaders(r, "schedule-title");
    expectTapTargets(r, /^schedule-row-/);
  });
});
