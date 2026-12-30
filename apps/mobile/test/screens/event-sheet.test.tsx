/**
 * 030 [A1] [A3] [A4] [A5] A parent's event as a sheet: what it shows, the reply button, the next event of a cancelled one, and how it closes.
 * Opened as the Home stack's route (`home/kids/<child>/teams/<team>/events/<event>`); the sheet's own animation ends with `router.back()`.
 */
import { describe, expect, it } from "@jest/globals";
import { userEvent, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import HomeEvent from "@/app/(tabs)/home/kids/[childId]/teams/[teamId]/events/[eventId]";
import { consumeOrigin, markOpenedFromActivity } from "@/features/notices/origin";
import { useRouteSheetOpen } from "@/ui/routeSheetOpen";
import { itIsAccessibleLargest, newApi, textOf } from "../_support";
import { chatOn, roomRow } from "../fake-api/chat";
import {
  EV,
  ev,
  game,
  ID,
  navy as navyTeam,
  type SchEvent,
  schedulesOn,
} from "../fake-api/schedules";
import { aliceMe, c1AsAlice, ID as FID } from "../fixtures";
import { renderApp, setScreenFocused } from "../render";
import { famEvent } from "../schedules-support";

const navy = { id: ID.navy, name: "3rd–4th Navy" };
/** A family event of the Navy team that the adult's child Leo is on. */
const navyEvent = (n: number, over = {}) => ({
  ...famEvent(n, "hawks", over),
  team: navy,
  children: [{ id: FID.c1, name: "Leo", going: null }],
});

async function open(
  eventId: string,
  {
    room = true,
    family = [] as ReturnType<typeof navyEvent>[],
    event = undefined as SchEvent | undefined,
    view = {} as Parameters<Parameters<typeof itIsAccessibleLargest>[2]>[0] | object,
  } = {},
) {
  const world = newApi({
    me: aliceMe,
    children: [c1AsAlice()] as never,
    family: { events: family },
  });
  const api = chatOn(
    schedulesOn(world, {
      ...(event ? { teams: [navyTeam({ upcoming: [event] })] } : null),
      guardian: {
        childId: ID.child,
        firstName: "Leo",
        items: [{ registrationId: ID.reg, team: navy, next: null, nextOpen: null, hasPast: true }],
      },
    }),
    room ? { list: { active: [roomRow({ teamId: ID.navy })], archived: [] } } : {},
  );
  return renderApp(
    <>
      <HomeEvent />
      <BarProbe />
    </>,
    { ...view, api, params: { childId: ID.child, teamId: ID.navy, eventId } },
  );
}

/** Says whether the floating tab bar is told to hide. */
function BarProbe() {
  return <Text testID="bar-hidden">{useRouteSheetOpen() ? "yes" : "no"}</Text>;
}

describe("[030 A3] what the sheet shows", () => {
  it("keeps the event's lines and shows the adult's child, without repeating the team", async () => {
    const r = await open(EV(1), { family: [navyEvent(1)] });
    expect(r.byTestId("event-sheet")).toBeTruthy();
    expect(r.focus.testID()).toBe("event-title");
    expect(textOf(r.byTestId("event-title"))).toBe("Practice");
    expect(textOf(r.byTestId("event-location"))).toBeTruthy();
    expect(textOf(r.byTestId(`event-child-${FID.c1}`))).toContain("Leo");
    expect(textOf(r.byTestId(`event-child-${FID.c1}`))).not.toContain("Navy");
  });
});

describe("[149] when, where and what changed", () => {
  const CHANGE_LINES = [
    "event-changed",
    "event-changed-end",
    "event-changed-arrive",
    "event-changed-place",
  ];
  const label = (r: Awaited<ReturnType<typeof open>>, id: string) =>
    r.byTestId(id).props.accessibilityLabel as string;
  const shownOf = (r: Awaited<ReturnType<typeof open>>, ids: string[]) =>
    ids.filter((id) => r.queryByTestId(id) !== null);
  const changedGame = (was: Record<string, string | null>, over = {}) =>
    game(3, { arriveTime: "08:15", changed: { was }, ...over });
  const lightning = { reason: "lightning" as const, reasonText: null };

  it("a normal event shows its times and place, and no change", async () => {
    const r = await open(EV(3), { event: game(3, { arriveTime: "08:15", notes: "Bring water" }) });
    expect(label(r, "event-when")).toBe("9:00 AM");
    expect(textOf(r.byTestId("event-ends"))).toContain("10:30 AM");
    expect(textOf(r.byTestId("event-arrive"))).toContain("8:15 AM");
    expect(textOf(r.byTestId("event-location"))).toBe("Boerne Champion HS Field");
    expect(textOf(r.byTestId("event-notes"))).toBe("Bring water");
    expect(shownOf(r, [...CHANGE_LINES, "event-cancelled"])).toEqual([]);
  });

  it("a new time is the big time, with the old day and time under it", async () => {
    const r = await open(EV(3), {
      event: changedGame({ date: "2027-09-10", startTime: "10:00" }),
    });
    expect(label(r, "event-when")).toBe("9:00 AM");
    expect(label(r, "event-changed")).toContain("was Fri, Sep 10, 10:00 AM");
    expect(shownOf(r, CHANGE_LINES)).toEqual(["event-changed"]);
  });

  it("a new place alone is named under the place", async () => {
    const r = await open(EV(3), { event: changedGame({ location: "Field 1" }) });
    expect(label(r, "event-changed-place")).toContain("was Field 1");
    expect(shownOf(r, CHANGE_LINES)).toEqual(["event-changed-place"]);
  });

  it("an arrive time taken away still says what it was", async () => {
    const r = await open(EV(3), {
      event: changedGame({ arriveTime: "08:15" }, { arriveTime: null }),
    });
    expect(r.queryByTestId("event-arrive")).toBeNull();
    expect(label(r, "event-changed-arrive")).toContain("was 8:15 AM");
  });

  it("a cancelled event keeps the reason, day and notes, and drops what no longer holds", async () => {
    const r = await open(EV(3), {
      event: changedGame(
        { startTime: "10:00", endTime: "11:00", arriveTime: "09:00", location: "Field 1" },
        { cancelled: lightning, notes: "Bring water" },
      ),
    });
    expect(label(r, "event-cancelled")).toBe("Cancelled · Lightning");
    expect(textOf(r.byTestId("event-day"))).toContain("Sep 11");
    expect(label(r, "event-when")).toContain("9:00 AM");
    expect(r.queryByTestId("event-notes")).not.toBeNull();
    expect(shownOf(r, [...CHANGE_LINES, "event-ends", "event-arrive", "event-location"])).toEqual(
      [],
    );
  });

  itIsAccessibleLargest("[149 A7]", "a normal event", (v) =>
    open(EV(1), { event: ev(1), view: v }),
  );
  itIsAccessibleLargest("[149 A7]", "an event with every change", (v) =>
    open(EV(3), {
      event: changedGame({ startTime: "10:00", arriveTime: "09:00", location: "Field 1" }),
      view: v,
    }),
  );
  itIsAccessibleLargest("[149 A7]", "a cancelled event", (v) =>
    open(EV(3), { event: game(3, { cancelled: lightning }), view: v }),
  );
});

describe("[030 A4] Reply in the team chat", () => {
  it("opens the team's room in the same stack when the adult has the room", async () => {
    const r = await open(EV(1));
    await userEvent.press(r.byTestId("event-reply"));
    // 031: the room opens with the event's tag in its params
    expect(r.router.lastHref()).toContain(`/(tabs)/home/chat/${ID.navy}`);
    expect(r.router.lastHref()).toContain("eventId=");
  });

  it("is not there when the adult has no room for the team", async () => {
    const r = await open(EV(1), { room: false });
    expect(r.queryByTestId("event-title")).not.toBeNull();
    expect(r.queryByTestId("event-reply")).toBeNull();
  });
});

describe("[030 A5] a cancelled event offers the team's next one", () => {
  const later = navyEvent(7, { date: "2027-09-14", startTime: "18:00", id: EV(7) });

  it("replaces the sheet with the next event of the same kind", async () => {
    const r = await open(EV(2), {
      family: [
        navyEvent(2, {
          id: EV(2),
          date: "2027-09-09",
          cancelled: { reason: "lightning", reasonText: null },
        }),
        later,
      ],
    });
    await waitFor(() => expect(r.queryByTestId("event-next")).not.toBeNull());
    await userEvent.press(r.byTestId("event-next"));
    expect(r.router.calls.at(-1)).toMatchObject({
      method: "replace",
      href: `/(tabs)/home/kids/${ID.child}/teams/${ID.navy}/events/${EV(7)}`,
    });
  });

  it("is not offered on an event that is not cancelled", async () => {
    const r = await open(EV(1), { family: [navyEvent(1, { id: EV(1) }), later] });
    expect(r.queryByTestId("event-title")).not.toBeNull();
    expect(r.queryByTestId("event-next")).toBeNull();
  });
});

describe("[030 A1] closing", () => {
  it.each(["event-sheet-header-close", "event-sheet-dim"])(
    "%s plays the exit and goes back one screen",
    async (id) => {
      const r = await open(EV(1));
      await userEvent.press(r.byTestId(id));
      await waitFor(() => expect(r.router.wentBack()).toBe(true));
    },
  );

  it("closes once however many times it is asked", async () => {
    const r = await open(EV(1));
    await userEvent.press(r.byTestId("event-sheet-header-close"));
    await userEvent.press(r.byTestId("event-sheet-dim"));
    await waitFor(() => expect(r.router.wentBack()).toBe(true));
    expect(r.router.calls.filter((c) => c.method === "back")).toHaveLength(1);
  });
});

describe("[030] the tab bar", () => {
  it("hides while the sheet is focused, and not when another screen (a room) is over it", async () => {
    const r = await open(EV(1));
    expect(textOf(r.view.getByTestId("bar-hidden", { includeHiddenElements: true }))).toBe("yes");
    await setScreenFocused(false);
    expect(textOf(r.view.getByTestId("bar-hidden", { includeHiddenElements: true }))).toBe("no");
    await setScreenFocused(true);
    expect(textOf(r.view.getByTestId("bar-hidden", { includeHiddenElements: true }))).toBe("yes");
  });
});

describe("[030] the origin survives the swap to the next event", () => {
  const family = () => [
    navyEvent(2, {
      id: EV(2),
      date: "2027-09-09",
      cancelled: { reason: "lightning", reasonText: null },
    }),
    navyEvent(7, { date: "2027-09-14", id: EV(7) }),
  ];

  it("opened from Activity, the sheet that replaces it is still closed back to Activity", async () => {
    consumeOrigin(ID.navy);
    markOpenedFromActivity(ID.navy);
    const r = await open(EV(2), { family: family() });
    await waitFor(() => expect(r.queryByTestId("event-next")).not.toBeNull());
    await userEvent.press(r.byTestId("event-next"));
    expect(consumeOrigin(ID.navy)).toBe("activity");
  });

  it("opened any other way, nothing is marked", async () => {
    consumeOrigin(ID.navy);
    const r = await open(EV(2), { family: family() });
    await waitFor(() => expect(r.queryByTestId("event-next")).not.toBeNull());
    await userEvent.press(r.byTestId("event-next"));
    expect(consumeOrigin(ID.navy)).toBeNull();
  });
});
