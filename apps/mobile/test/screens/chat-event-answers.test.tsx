/**
 * Going / Not going on the team chat's event card (specs/157-going-in-chat; A2, A4, A6, A7, A9). The bar and sheet are
 * Schedule's, with their ids (`answer-*`); the card is `chat-event-card-<postId>`.
 */
import { describe, expect, it } from "@jest/globals";
import type { ChatPost } from "@sm/contracts";
import { userEvent, within } from "@testing-library/react-native";
import Room from "@/app/(tabs)/chat/[teamId]";
import { freezeToday, itIsAccessibleLargest, newApi } from "../_support";
import { CH, chatPost, navyChat, PID } from "../fake-api/chat";
import type { FamilyEventRow } from "../fake-api/family-events";
import { EV, ev, ID, schedulesOn } from "../fake-api/schedules";
import { installFakeSocket } from "../fake-socket";
import { aliceMe, c1AsAlice, ID as FID } from "../fixtures";
import { renderApp } from "../render";
import { labelOf } from "../schedules-support";

freezeToday("2027-09-11");

const team = { id: CH.navy, name: "3rd–4th Navy" };
const EVENT = EV(4);
const SAM = { id: FID.c1, name: "Sam", going: null };
const MIA = { id: FID.c2, name: "Mia", going: null };
const card: NonNullable<ChatPost["event"]> = {
  id: EVENT,
  kind: "practice",
  date: "2027-09-14",
  startTime: "18:00",
  endsAt: "2099-09-17T00:30:00Z",
  location: "Field 2",
  cancelled: false,
  ended: false,
  arriveTime: null,
  opponent: null,
  homeAway: null,
  changed: false,
  was: null,
  cancel: null,
};
const familyEvent = (over: Partial<FamilyEventRow> = {}): FamilyEventRow => ({
  ...ev(4, { date: card.date, startTime: card.startTime, endTime: "19:30" }),
  team,
  orgToday: "2027-09-11",
  children: [SAM],
  ...over,
});

/** Posts 1 and 2 are about the same practice. */
function world({
  event = familyEvent(),
  others = 13,
  post = card,
}: {
  event?: FamilyEventRow;
  others?: number;
  post?: NonNullable<ChatPost["event"]>;
} = {}) {
  const base = newApi({
    me: aliceMe,
    children: [c1AsAlice()] as never,
    family: { events: [event], othersGoing: { [EVENT]: others } },
  });
  return navyChat(
    schedulesOn(base, {
      guardian: {
        childId: FID.c1,
        firstName: "Sam",
        items: [{ registrationId: ID.reg, team, next: ev(1), nextOpen: null, hasPast: true }],
      },
    }),
    [1, 2].map((n) => ({ ...chatPost({ n }), event: post })),
  );
}
const open = (api = world(), extra: Record<string, unknown> = {}) =>
  renderApp(<Room />, { api, params: { teamId: CH.navy }, ...extra });
type R = Awaited<ReturnType<typeof open>>;

const CARD = (n: number) => `chat-event-card-${PID(n)}`;
const BAR = `answer-bar-${EVENT}`;
const GOING = `answer-going-${EVENT}`;
const NOT_GOING = `answer-not-going-${EVENT}`;
const state = (r: R, id: string) =>
  r.byTestId(id).props.accessibilityState as { selected?: boolean; disabled?: boolean };
const tap = async (r: R, id: string) => {
  await userEvent.press(r.byTestId(id));
  await r.settle();
};
const puts = (r: R) => r.api.callsTo("PUT", /\/answers$/);
const post = (r: R, n: number) => r.byTestId(`chat-post-${PID(n)}`);
/** The number the post's spoken label gives, or null for none. */
const count = (r: R, n = 2) => labelOf(post(r, n)).match(/(\d+) going/)?.[1] ?? null;

describe("[157 A2] one bar per event", () => {
  it("only the newest message about it has the bar; the older one still has the count", async () => {
    const r = await open();
    expect(r.queryByTestId(BAR)).not.toBeNull();
    // Outside both messages' own elements, so a screen reader reaches each half (A9).
    for (const n of [1, 2]) expect(within(post(r, n)).queryByTestId(GOING)).toBeNull();
    expect(count(r, 1)).toBe("13");
    expect(count(r, 2)).toBe("13");
    for (const part of ["Going", "Practice", "Sep 14", "6:00"])
      expect(labelOf(r.byTestId(GOING))).toContain(part);
  });

  it("tapping the card above the bar still opens the event", async () => {
    const r = await open();
    await userEvent.press(r.byTestId(CARD(2)));
    expect(r.router.lastHref()).toContain(EVENT);
    expect(puts(r)).toHaveLength(0);
  });
});

describe("[157 A4] who gets what", () => {
  it("no child of the reader's: the count and no bar", async () => {
    const r = await open(world({ event: familyEvent({ children: [] }) }));
    expect(count(r)).toBe("13");
    expect(r.queryByTestId(BAR)).toBeNull();
  });

  it("nobody going: no count", async () => {
    const r = await open(world({ others: 0 }));
    expect(count(r)).toBeNull();
    expect(r.queryByTestId(BAR)).not.toBeNull();
  });
});

describe("[157 A3, A6] answering", () => {
  it("the count goes up and down at once, and the answer is the one Schedule reads", async () => {
    const r = await open();
    await tap(r, GOING);
    expect(state(r, GOING).selected).toBe(true);
    expect(count(r)).toBe("14");
    expect(puts(r)[0]?.body).toMatchObject({ answers: [{ childId: FID.c1, going: true }] });
    await tap(r, NOT_GOING);
    expect(state(r, NOT_GOING).selected).toBe(true);
    expect(count(r)).toBe("13");
  });

  it("two children: one tap answers both, and 'Answer separately' names each", async () => {
    const r = await open(world({ event: familyEvent({ children: [SAM, MIA] }) }));
    await tap(r, GOING);
    expect(puts(r)[0]?.body).toMatchObject({
      answers: [
        { childId: FID.c1, going: true },
        { childId: FID.c2, going: true },
      ],
    });
    expect(count(r)).toBe("15");
    await tap(r, `answer-separately-${EVENT}`);
    await tap(r, `answer-sheet-not-going-${FID.c2}`);
    await tap(r, "answer-sheet-done");
    expect(count(r)).toBe("14");
    expect(labelOf(r.byTestId(GOING))).toContain("Sam");
    expect(labelOf(r.byTestId(NOT_GOING))).toContain("Mia");
  });
});

describe("[157 A7] what changes the bar", () => {
  it("a failed save puts back the saved answer and count, and says so", async () => {
    const api = world();
    const r = await open(api);
    await tap(r, GOING);
    api.fail("PUT", /\/answers$/, { status: 500, code: "internal" });
    await tap(r, NOT_GOING);
    expect(state(r, GOING).selected).toBe(true);
    expect(count(r)).toBe("14");
    expect(r.queryByTestId(`answer-failed-${EVENT}`)).not.toBeNull();
  });

  it("with no connection the count stays where it was", async () => {
    const api = world();
    const r = await open(api);
    api.setOffline(true);
    await tap(r, GOING);
    expect(state(r, GOING).selected).toBe(false);
    expect(count(r)).toBe("13");
  });

  it("a new time while the room is open clears the answer", async () => {
    const socket = installFakeSocket();
    const api = world({ event: familyEvent({ children: [{ ...SAM, going: true }] }) });
    const r = await open(api);
    await socket.connect(CH.navy);
    expect(state(r, GOING).selected).toBe(true);
    api.seed({
      family: { events: [familyEvent({ startTime: "18:30" })], othersGoing: {} },
    });
    for (const n of [1, 2])
      api.chat.change(CH.navy, PID(n), {
        event: { ...card, startTime: "18:30", changed: true },
      });
    await socket.latest().receive({ t: "changed", teamId: CH.navy });
    await r.settle();
    expect(state(r, GOING).selected).toBe(false);
    expect(count(r)).toBeNull();
  });

  for (const [name, over] of [
    [
      "cancelled",
      { cancelled: true, cancel: { reason: "lightning", reasonText: null, afterPost: true } },
    ],
    ["ended", { ended: true }],
  ] as const)
    it(`a ${name} event has no bar and no count`, async () => {
      // The answers still say otherwise: the card decides.
      const r = await open(world({ post: { ...card, ...over } }));
      expect(r.queryByTestId(BAR)).toBeNull();
      expect(count(r)).toBeNull();
    });

  it("a started event's bar is locked and still says the answer", async () => {
    const today = { date: "2027-09-11", startTime: "06:00" };
    const r = await open(
      world({
        event: familyEvent({ ...today, children: [{ ...SAM, going: true }] }),
        post: { ...card, ...today },
      }),
    );
    expect(state(r, GOING)).toMatchObject({ disabled: true, selected: true });
    await tap(r, NOT_GOING);
    expect(puts(r)).toHaveLength(0);
  });
});

describe("[157 A6] the bar moves while 'Answer separately' is open", () => {
  const two = () => world({ event: familyEvent({ children: [SAM, MIA] }) });
  const moves = [
    {
      name: "a newer message about the event arrives",
      change: (api: ReturnType<typeof two>) =>
        api.chat.append(CH.navy, { ...chatPost({ n: 3 }), event: card }),
    },
    {
      name: "the message with the bar is removed",
      change: (api: ReturnType<typeof two>) =>
        api.chat.change(CH.navy, PID(2), { removed: true, text: null, event: null }),
    },
  ];
  for (const { name, change } of moves)
    it(`${name}: the sheet stays, and focus comes back to the bar`, async () => {
      const socket = installFakeSocket();
      const api = two();
      const r = await open(api);
      await socket.connect(CH.navy);
      await tap(r, `answer-separately-${EVENT}`);
      change(api);
      await socket.latest().receive({ t: "changed", teamId: CH.navy });
      await r.settle();
      expect(r.queryByTestId("answer-sheet")).not.toBeNull();
      await tap(r, `answer-sheet-going-${FID.c1}`);
      await tap(r, "answer-sheet-done");
      expect(r.queryByTestId("answer-sheet")).toBeNull();
      expect([GOING, `answer-separately-${EVENT}`]).toContain(r.focus.testID());
    });
});

describe("[157 A9] accessibility", () => {
  itIsAccessibleLargest("[157 A9]", "Chat with answers", (v) =>
    open(world({ event: familyEvent({ children: [SAM, MIA] }) }), v),
  );
});
