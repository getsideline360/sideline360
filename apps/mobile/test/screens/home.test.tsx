/**
 * Home (`@/app/(tabs)/home/index`, HomeScreen), 060: the header, the Next up card, Changes, Coming up, all caught up and
 * Full schedule. What lands where is unit tests (test/unit/home-events.test.ts); here: what the screen shows from them, taps
 * and focus return, no children, each part failing alone, loading, lost access, the tab, FR-013.
 * Today is Saturday 2027-09-11 (`FAM`); the events are `famEvents()` f0..f7 there (f0 ended, f1 is Next up, f4 cancelled,
 * f5 changed).
 */
import { describe, expect, it } from "@jest/globals";
import { act, userEvent, within } from "@testing-library/react-native";
import Home from "@/app/(tabs)/home/index";
import { allText, freezeToday, itIsAccessibleLargest, press, textOf } from "../_support";
import { expectAccessible } from "../a11y";
import { harness } from "../fake-api/harness";
import { renderApp } from "../render";
import {
  eventHref,
  expectHeaders,
  expectTapTargets,
  FAM,
  FAM_EV,
  famApi,
  famEvent,
  famEvents,
  familyReads,
  famMany,
  holdGets,
  labelOf,
  struckTexts,
  testIdsIn,
} from "../schedules-support";

freezeToday(FAM.today);

const only = (...ids: string[]): ReturnType<typeof famEvents> =>
  famEvents().filter((e) => ids.includes(e.id));
const open = (api = famApi(), extra: Record<string, unknown> = {}) =>
  renderApp(<Home />, { api, ...extra });
const ids = (r: Awaited<ReturnType<typeof open>>, section: string) =>
  testIdsIn(r.byTestId(section)).filter((i) => i.startsWith("home-week-row-"));
const rowIds = (...events: string[]) => events.map((id) => `home-week-row-${id}`);

describe("[FR-003] [US1] the header", () => {
  it("the heading is today's weekday, with no count under it; focus lands on it", async () => {
    const r = await open();
    expect(textOf(r.byTestId("home-title"))).toBe("Saturday");
    expectHeaders(r, "home-title");
    expect(allText(r)).not.toContain("events today");
    expect(r.focus.testID()).toBe("home-title");
  });

  it("[FR-005] the avatar shows the adult's initials, is spoken 'Account', and opens Account", async () => {
    const r = await open();
    const avatar = r.byTestId("home-avatar");
    expect(labelOf(avatar)).toBe("Account");
    expect(textOf(avatar)).toBe("AR");
    expect(avatar.props.accessibilityRole).toBe("button");
    await press(r, "home-avatar");
    expect(r.router.lastHref()).toBe("/(tabs)/home/account");
    expect(r.router.calls.at(-1)?.method).toBe("push");
  });

  it("[FR-005] the bell is spoken 'Activity', opens Activity, and shows no unread count", async () => {
    const r = await open();
    const bell = r.byTestId("home-bell");
    expect(labelOf(bell)).toBe("Activity");
    expect(textOf(bell)).toBe("");
    await press(r, "home-bell");
    expect(r.router.lastHref()).toBe("/(tabs)/home/activity");
    expect(r.router.calls.at(-1)?.method).toBe("push");
  });

  it("both reach 44 pt, and Back to Home focuses the one that was tapped (the avatar, the bell)", async () => {
    const r = await open();
    expectTapTargets(r, "home-avatar", "home-bell");
    await press(r, "home-avatar");
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("home-avatar");
    await press(r, "home-bell");
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("home-bell");
  });

  it("[FR-003] the parts come in order: header, Next up, Changes, Coming up, Full schedule", async () => {
    const r = await open();
    const all = testIdsIn(r.view.container);
    const at = [
      "home-title",
      "home-next-card",
      "home-changes",
      "home-week",
      "home-full-schedule",
    ].map((id) => all.indexOf(id));
    expect(at[0]).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

describe("[A3] Next up", () => {
  it("is the first event that has not ended, with its day, time, place and the children, spoken by name", async () => {
    const r = await open();
    const card = r.byTestId("home-next-card");
    expect(textOf(card)).toContain("Next up · Today");
    expect(textOf(card)).toContain("9:00 AM");
    expect(textOf(card)).toContain("Field 3");
    expect(labelOf(card)).toContain("Ava");
    expect(labelOf(card)).toContain("Arrive 8:30 AM");
  });

  it("says Tomorrow for the next day", async () => {
    const r = await open(famApi({ events: only(FAM_EV.f3) }));
    expect(textOf(r.byTestId("home-next-card"))).toContain("Next up · Tomorrow");
  });

  it("a cancelled event says so in words, the old time struck, spoken in the label", async () => {
    const r = await open(famApi({ events: only(FAM_EV.f4) }));
    const card = r.byTestId("home-next-card");
    expect(textOf(card)).toContain("Cancelled");
    expect(textOf(card)).toContain("Lightning");
    expect(struckTexts(card).length).toBeGreaterThan(0);
    expect(labelOf(card)).toContain("Cancelled · Lightning");
    expect(r.queryByTestId("home-next-following")).toBeNull();
  });

  it("[060 A4] a cancelled card points to the next event, which opens and is not listed again", async () => {
    const r = await open(famApi({ events: only(FAM_EV.f4, FAM_EV.f6, FAM_EV.f7) }));
    expect(ids(r, "home-week")).toEqual(rowIds(FAM_EV.f7));
    await press(r, "home-next-following");
    expect(r.router.lastHref()).toBe(eventHref("home", FAM.ava, FAM.rangers, FAM_EV.f6));
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("home-next-following");
  });

  it("[060 A3] a changed event says New time with what it was, struck and spoken", async () => {
    const r = await open(famApi({ events: only(FAM_EV.f5) }));
    const card = r.byTestId("home-next-card");
    expect(textOf(card)).toContain("New time");
    expect(struckTexts(card).join()).toMatch(/10:00\sAM/);
    expect(labelOf(card)).toContain("was 10:00 AM");
  });

  it("speaks the name the card and row show: an away game is 'at', not 'vs'", async () => {
    const away = (n: number, date: string) =>
      famEvent(n, "hawks", { date, kind: "game", opponent: "Eastview", homeAway: "away" });
    const events = [away(70, FAM.today), away(71, "2027-09-12")];
    const r = await open(famApi({ events }));
    for (const id of ["home-next-card", `home-week-row-${events[1]?.id}`]) {
      expect(labelOf(r.byTestId(id))).toContain("at Eastview");
      expect(labelOf(r.byTestId(id))).not.toContain("vs");
    }
  });

  it("[AS-8] opens that child's event page over Home; Back focuses the card", async () => {
    const r = await open();
    await press(r, "home-next-card");
    expect(r.router.lastHref()).toBe(eventHref("home", FAM.ava, FAM.hawks, FAM_EV.f1));
    expect(r.router.calls.at(-1)?.method).toBe("push");
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("home-next-card");
  });
});

describe("[060 A5] Changes and Coming up", () => {
  it("changed and cancelled events go under Changes, the rest under Coming up, each once", async () => {
    const r = await open();
    expect(ids(r, "home-changes")).toEqual(rowIds(FAM_EV.f4, FAM_EV.f5));
    expect(ids(r, "home-week")).toEqual(rowIds(FAM_EV.f2, FAM_EV.f3, FAM_EV.f6, FAM_EV.f7));
  });

  it("a row shows the date tile and the time; a sibling event shows once, naming both", async () => {
    const r = await open();
    const row = textOf(r.byTestId(`home-week-row-${FAM_EV.f3}`));
    expect(row).toContain("SEP");
    expect(row).toContain("12");
    expect(row).toContain("6:00 PM");
    expect(labelOf(r.byTestId(`home-week-row-${FAM_EV.f6}`))).toContain("Ava and Ben");
    expect(r.view.queryAllByTestId(`home-week-row-${FAM_EV.f6}`)).toHaveLength(1);
  });

  it("cancelled and changed rows say so in words, the old value struck", async () => {
    const r = await open();
    const cancelled = r.byTestId(`home-week-row-${FAM_EV.f4}`);
    expect(textOf(cancelled)).toContain("Cancelled · Lightning");
    expect(struckTexts(cancelled).length).toBeGreaterThan(0);
    const changed = r.byTestId(`home-week-row-${FAM_EV.f5}`);
    expect(textOf(changed)).toContain("New time");
    expect(struckTexts(changed).join()).toMatch(/10:00\sAM/);
  });

  it("empty sections are not drawn; events past 7 days are not listed", async () => {
    const far = famEvent(60, "hawks", { date: "2027-09-19" });
    const r = await open(famApi({ events: [...only(FAM_EV.f1), far] }));
    expect(r.queryByTestId("home-week")).toBeNull();
    expect(r.queryByTestId("home-changes")).toBeNull();
    expect(r.queryByTestId("home-needs")).toBeNull();
    expect(r.queryByTestId(`home-week-row-${far.id}`)).toBeNull();
    expect(r.queryByTestId("home-caught-up")).not.toBeNull();
    expect(r.queryByTestId("home-full-schedule")).not.toBeNull();
  });

  it("with a change to show, or a changed Next up, it does not say all caught up", async () => {
    expect((await open()).queryByTestId("home-caught-up")).toBeNull();
    const changedNext = await open(famApi({ events: only(FAM_EV.f5) }));
    expect(changedNext.queryByTestId("home-caught-up")).toBeNull();
  });

  it("Full schedule opens the Schedule tab at its root", async () => {
    const r = await open();
    await press(r, "home-full-schedule");
    expect(r.router.calls.map((c) => c.method)).toEqual(["navigate", "dismissAll"]);
    expect(r.router.lastHref()).toBe("/(tabs)/schedule");
  });

  it("[AS-8] a row opens the event page of the first child by name over Home; Back focuses the row", async () => {
    const r = await open();
    await press(r, `home-week-row-${FAM_EV.f6}`);
    expect(r.router.lastHref()).toBe(eventHref("home", FAM.ava, FAM.rangers, FAM_EV.f6));
    expect(r.router.calls.at(-1)?.method).toBe("push");
    await r.nav.refocus();
    expect(r.focus.testID()).toBe(`home-week-row-${FAM_EV.f6}`);
  });
});

describe("[US1 AS-4] nothing on today, or nothing at all", () => {
  it("every event of today has ended: the next event is the card, with its day", async () => {
    const r = await open(famApi({ events: only(FAM_EV.f0, FAM_EV.f3, FAM_EV.f4) }));
    expect(textOf(r.byTestId("home-next-card"))).toContain("Tomorrow");
    expect(r.queryByTestId(`home-week-row-${FAM_EV.f4}`)).not.toBeNull();
  });

  it("nothing scheduled at all, for an adult with children: the empty box, no card, no week", async () => {
    const r = await open(famApi({ events: [] }));
    expect(textOf(r.byTestId("home-next-empty"))).toContain("Nothing scheduled");
    expect(allText(r)).toContain("Games and practices show up here once they're added.");
    expect(r.queryByTestId("home-next-card")).toBeNull();
    expect(r.queryByTestId("home-week")).toBeNull();
  });
});

describe("[042] an adult with no children", () => {
  it("gets the same empty box as anyone with nothing scheduled, and no way to add a child from here", async () => {
    const r = await open(famApi({ children: false, events: [] }));
    expect(r.queryByTestId("home-next-empty")).not.toBeNull();
    expect(r.view.queryByRole("button", { name: "Add a child" })).toBeNull();
    expect(r.queryByTestId("home-week")).toBeNull();
    expect(r.router.calls).toEqual([]);
  });
});

describe("[Edge] one part failing does not take the others", () => {
  const rejectEvents = (api: ReturnType<typeof famApi>) =>
    api.fail("GET", "/v1/family/events", { status: 500, code: "internal" }, Infinity);

  it("the events failing: one error box with Try again in Next up's place; no week", async () => {
    const api = famApi();
    rejectEvents(api);
    const r = await open(api);
    const part = within(r.byTestId("home-next"));
    expect(part.queryByTestId("banner")).not.toBeNull();
    expect(part.queryByTestId("banner-retry")).not.toBeNull();
    expect(r.view.queryAllByTestId("banner")).toHaveLength(1);
    expect(r.queryByTestId("home-week")).toBeNull();
    expect(r.queryByTestId("home-next-card")).toBeNull();
  });

  it("Try again reads the events again and the card appears", async () => {
    const api = famApi();
    api.fail("GET", "/v1/family/events", { status: 500, code: "internal" }, 2);
    const r = await open(api);
    await userEvent.press(within(r.byTestId("home-next")).getByTestId("banner-retry"));
    await r.settle();
    expect(r.queryByTestId("home-next-card")).not.toBeNull();
    expect(r.queryByTestId("banner")).toBeNull();
  });
});

describe("[Edge] loading", () => {
  it("a placeholder card and week rows until the first data; no empty box meanwhile", async () => {
    const api = famApi();
    const held = holdGets(api, /^\/v1\/family\/events$/);
    const r = await open(api);
    expect(within(r.byTestId("home-next")).queryByTestId("placeholder-card")).not.toBeNull();
    expect(r.queryByTestId("home-week")).not.toBeNull();
    expect(r.queryByTestId("home-next-empty")).toBeNull();
    held.release();
    await act(async () => {});
    await r.settle();
    expect(r.queryByTestId("home-next-card")).not.toBeNull();
    expect(r.queryByTestId("placeholder-card")).toBeNull();
  });
});

describe("[Edge] lost access, time zones, pages", () => {
  it("an adult removed from a child: its events go at the next refresh", async () => {
    const api = famApi();
    const r = await open(api);
    expect(r.queryByTestId(`home-week-row-${FAM_EV.f3}`)).not.toBeNull();
    api.seed({ family: { events: famEvents().filter((e) => e.team.id !== FAM.hawks) } });
    await r.nav.refocus();
    await r.settle();
    expect(r.queryByTestId(`home-week-row-${FAM_EV.f3}`)).toBeNull();
    expect(labelOf(r.byTestId("home-next-card"))).toContain("Comets K–2");
  });

  it("each event is 'today' by its own org's date: the Rangers' org is already on Sep 12", async () => {
    const rangersToday = famEvent(
      40,
      "rangers",
      { date: "2027-09-12", startTime: "07:00", endTime: "08:00" },
      { orgToday: "2027-09-12" },
    );
    const r = await open(famApi({ events: [rangersToday] }));
    expect(textOf(r.byTestId("home-next-card"))).toContain("Next up · Today");
  });

  it("Home reads on until the loaded events reach past 7 days from today", async () => {
    // page 1 holds today's events only; the week's last events are on page 3
    const today = Array.from({ length: 4 }, (_, i) =>
      famEvent(700 + i, "hawks", {
        date: FAM.today,
        startTime: `${String(8 + i).padStart(2, "0")}:00`,
        endTime: `${String(9 + i).padStart(2, "0")}:00`,
      }),
    );
    const later = [
      famEvent(710, "hawks", { date: "2027-09-14" }),
      famEvent(711, "hawks", { date: "2027-09-17" }),
      famEvent(712, "hawks", { date: "2027-09-25" }),
    ];
    const r = await open(famApi({ events: [...today, ...later], pageSize: 4 }));
    await r.settle();
    expect(r.queryByTestId(`home-week-row-${later[1]?.id}`)).not.toBeNull();
  });

  it("a failed extra page does not loop: Try again asks for it once", async () => {
    const api = famApi({ events: [...only(FAM_EV.f1, FAM_EV.f2), ...famMany(2)], pageSize: 2 });
    const r = await open(api);
    api.fail("GET", "/v1/family/events", { status: 500, code: "internal" }, Infinity);
    await r.nav.refocus();
    await r.settle();
    const reads = familyReads(api).length;
    await r.settle();
    expect(familyReads(api).length).toBe(reads);
  });
});

describe("[Leaving controls] the tab", () => {
  it("a second press of the Home tab scrolls the screen to the top", async () => {
    const r = await open();
    let scrolled: unknown = null;
    for (const ref of harness.scrollRefs) {
      const node = (ref as { current: { scrollTo?: unknown } | null }).current;
      if (node)
        node.scrollTo = (o: unknown) => {
          scrolled = o;
        };
    }
    expect(harness.tabRepress.size).toBeGreaterThan(0);
    for (const press of harness.tabRepress) press();
    expect(scrolled).toEqual({ y: 0, animated: true });
    expect(r.queryByTestId("home-title")).not.toBeNull();
  });
});

describe("[FR-013] accessibility", () => {
  itIsAccessibleLargest("[FR-013] [US1]", "Home with Next up, Changes and Coming up", (v) =>
    open(famApi(), v),
  );
  itIsAccessibleLargest("[060 A7]", "Home, a cancelled Next up with the next event", (v) =>
    open(famApi({ events: only(FAM_EV.f4, FAM_EV.f6) }), v),
  );
  itIsAccessibleLargest("[FR-013] [US1 AS-9]", "Home, no children", (v) =>
    open(famApi({ children: false, events: [] }), v),
  );
  itIsAccessibleLargest("[FR-013] [US1 AS-4]", "Home, nothing scheduled", (v) =>
    open(famApi({ events: [] }), v),
  );
  it("[FR-013] a failed part passes expectAccessible (the alert is announced)", async () => {
    const api = famApi();
    api.fail("GET", "/v1/family/events", { status: 500, code: "internal" }, Infinity);
    await expectAccessible(await open(api));
  });
  it("[FR-013] the card, its next event, rows and link reach 44 pt", async () => {
    expectTapTargets(await open(), "home-next-card", /^home-week-row-/, "home-full-schedule");
    const off = await open(famApi({ events: only(FAM_EV.f4, FAM_EV.f6) }));
    expectTapTargets(off, "home-next-following");
  });
});
