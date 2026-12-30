/**
 * Going / Not going on Schedule's list (specs/146-going-not-going; A1, A4, A6, A7, A8).
 * Ids: answer-bar-<eventId>, answer-going-<eventId>, answer-not-going-<eventId>, answer-separately-<eventId>,
 * answer-failed-<eventId>, answer-sheet-going-<childId>, answer-sheet-not-going-<childId>, answer-sheet-done.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { act, userEvent } from "@testing-library/react-native";
import Schedule from "@/app/(tabs)/schedule/index";
import { freezeToday, itIsAccessibleLargest } from "../_support";
import { renderApp } from "../render";
import { FAM, FAM_EV, famApi, famEvent, famEvents, labelOf } from "../schedules-support";

freezeToday(FAM.today);

const open = (api = famApi(), extra: Record<string, unknown> = {}) =>
  renderApp(<Schedule />, { api, ...extra });
type R = Awaited<ReturnType<typeof open>>;

const state = (r: R, id: string) =>
  r.byTestId(id).props.accessibilityState as { selected?: boolean; disabled?: boolean };
const chosen = (r: R, id: string) => state(r, id).selected === true;
const going = (event: string) => `answer-going-${event}`;
const notGoing = (event: string) => `answer-not-going-${event}`;
const tap = async (r: R, id: string) => {
  await userEvent.press(r.byTestId(id));
  await r.settle();
};
const puts = (r: R) => r.api.callsTo("PUT", /\/answers$/);
const sent = (r: R, n: number) =>
  puts(r)[n]?.body as { startsAt: string; answers: { childId: string; going: boolean }[] };

/** Holds every save until `release`. */
function holdPuts(api: ReturnType<typeof famApi>) {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const impl = api as unknown as {
    handle: (input: unknown, init?: { method?: string }) => Promise<unknown>;
  };
  const inner = impl.handle.bind(impl);
  impl.handle = async (input, init) => {
    if (init?.method === "PUT") await gate;
    return inner(input, init);
  };
  return { release: () => release() };
}

/** f3, one child (Ava); f6, both. */
const ONE = FAM_EV.f3;
const BOTH = FAM_EV.f6;

describe("[146 A1] the bar", () => {
  it("is on every event that isn't cancelled, with nothing chosen", async () => {
    const r = await open();
    for (const id of [FAM_EV.f1, FAM_EV.f2, ONE, BOTH]) {
      expect(r.queryByTestId(`answer-bar-${id}`)).not.toBeNull();
      expect(chosen(r, going(id))).toBe(false);
      expect(chosen(r, notGoing(id))).toBe(false);
    }
  });

  it("a tap chooses and saves with the start the parent saw; the other half switches", async () => {
    const r = await open();
    await tap(r, going(ONE));
    expect(chosen(r, going(ONE))).toBe(true);
    expect(sent(r, 0).answers).toEqual([{ childId: FAM.ava, going: true }]);
    expect(sent(r, 0).startsAt).toBe("2027-09-12T23:00:00.000Z");
    await tap(r, going(ONE)); // already chosen: nothing to send
    expect(puts(r)).toHaveLength(1);
    await tap(r, notGoing(ONE));
    expect(chosen(r, going(ONE))).toBe(false);
    expect(chosen(r, notGoing(ONE))).toBe(true);
    expect(sent(r, 1).answers).toEqual([{ childId: FAM.ava, going: false }]);
  });

  it("shows the tap before it is saved, and sends one event's taps in order", async () => {
    const api = famApi();
    const held = holdPuts(api);
    const r = await open(api);
    await userEvent.press(r.byTestId(going(ONE)));
    await userEvent.press(r.byTestId(notGoing(ONE)));
    expect(chosen(r, notGoing(ONE))).toBe(true);
    expect(puts(r)).toHaveLength(0);
    held.release();
    await r.settle();
    expect(puts(r).map((_, i) => sent(r, i).answers[0]?.going)).toEqual([true, false]);
    expect(chosen(r, notGoing(ONE))).toBe(true);
  });

  it("opening the event is still a tap on the row", async () => {
    const r = await open();
    await userEvent.press(r.byTestId(`schedule-row-${ONE}`));
    expect(r.router.lastHref()).toContain(ONE);
    expect(puts(r)).toHaveLength(0);
  });
});

describe("[146 A4] children sharing an event", () => {
  it("one tap answers for all of them, with a child filter on too", async () => {
    const r = await open();
    await tap(r, `schedule-chip-${FAM.ben}`);
    await tap(r, going(BOTH));
    expect(sent(r, 0).answers).toEqual([
      { childId: FAM.ava, going: true },
      { childId: FAM.ben, going: true },
    ]);
  });

  it("'Answer separately' names each child; different answers make the bar open the sheet", async () => {
    const r = await open();
    await tap(r, `answer-separately-${BOTH}`);
    await tap(r, `answer-sheet-going-${FAM.ava}`);
    await tap(r, `answer-sheet-not-going-${FAM.ben}`);
    expect(labelOf(r.byTestId(`answer-sheet-going-${FAM.ava}`))).toContain("Ava");
    await tap(r, "answer-sheet-done");
    expect(r.queryByTestId("answer-sheet")).toBeNull();

    expect(labelOf(r.byTestId(going(BOTH)))).toContain("Ava");
    expect(labelOf(r.byTestId(notGoing(BOTH)))).toContain("Ben");
    expect(r.queryByTestId(`answer-separately-${BOTH}`)).toBeNull();
    const before = puts(r).length;
    await tap(r, going(BOTH));
    expect(r.queryByTestId("answer-sheet")).not.toBeNull();
    expect(puts(r)).toHaveLength(before);
  });

  it("one still to answer: the link and the bar both open the sheet", async () => {
    const events = famEvents().map((e) =>
      e.id === BOTH
        ? { ...e, children: e.children.map((c) => ({ ...c, going: c.id === FAM.ava || null })) }
        : e,
    );
    const r = await open(famApi({ events }));
    expect(chosen(r, going(BOTH))).toBe(true);
    expect(labelOf(r.byTestId(`answer-separately-${BOTH}`))).toContain("Ben");
    await tap(r, notGoing(BOTH));
    expect(r.queryByTestId("answer-sheet")).not.toBeNull();
    expect(puts(r)).toHaveLength(0);
  });
});

describe("[146 A8] focus when the sheet closes", () => {
  it("lands on the bar when answering removed the link that opened the sheet", async () => {
    const r = await open();
    await tap(r, `answer-separately-${BOTH}`);
    await tap(r, `answer-sheet-going-${FAM.ava}`);
    await tap(r, `answer-sheet-not-going-${FAM.ben}`);
    await tap(r, "answer-sheet-done");
    expect(r.queryByTestId(`answer-separately-${BOTH}`)).toBeNull();
    expect(r.focus.testID()).toBe(going(BOTH));
  });

  it("lands on the locked bar when the event started while the sheet was open", async () => {
    const timers = jest.spyOn(globalThis, "setTimeout");
    const r = await open();
    await tap(r, `answer-separately-${BOTH}`);
    // Every bar set a timer for its start; fire them all with the clock past f6's.
    const later = 30 * 24 * 60 * 60 * 1000;
    const waits = timers.mock.calls.filter(([, ms]) => (ms ?? 0) > 60 * 60 * 1000);
    await act(async () => {
      r.device.clock.advance(later);
      for (const [fire] of waits) (fire as () => void)();
    });
    timers.mockRestore();
    expect(state(r, going(BOTH)).disabled).toBe(true);
    await tap(r, "answer-sheet-done");
    expect(r.focus.testID()).toBe(going(BOTH));
  });
});

describe("[146 A6] cancelled and started", () => {
  it("a cancelled event has no bar", async () => {
    const r = await open();
    expect(r.queryByTestId(`answer-bar-${FAM_EV.f4}`)).toBeNull();
  });

  const started = () => {
    const e = famEvent(20, "rangers", { date: FAM.today, startTime: "06:00", endTime: "09:00" });
    return { ...e, children: e.children.map((c) => ({ ...c, going: true })) };
  };

  it("a started event's bar is locked and still says the answer", async () => {
    const e = started();
    const r = await open(famApi({ events: [e] }));
    expect(state(r, going(e.id))).toMatchObject({ disabled: true, selected: true });
    expect(state(r, notGoing(e.id))).toMatchObject({ disabled: true, selected: false });
    expect(r.queryByTestId(`answer-separately-${e.id}`)).toBeNull();
    await tap(r, notGoing(e.id));
    expect(puts(r)).toHaveLength(0);
  });

  it("locks when the start arrives with the list open", async () => {
    const timers = jest.spyOn(globalThis, "setTimeout");
    const r = await open();
    expect(state(r, going(FAM_EV.f1)).disabled).toBe(false);
    // f1 starts at 9:00 in Chicago, two hours after the frozen clock: the bar set a timer for then.
    const wait = 2 * 60 * 60 * 1000;
    const [fire] = timers.mock.calls.find(([, ms]) => ms === wait) ?? [];
    await act(async () => {
      r.device.clock.advance(wait);
      (fire as () => void)();
    });
    expect(state(r, going(FAM_EV.f1)).disabled).toBe(true);
    timers.mockRestore();
  });
});

describe("[146 A7] a save that fails", () => {
  it("puts the saved answer back and says so, until the next tap", async () => {
    const api = famApi();
    const r = await open(api);
    await tap(r, going(ONE));
    api.fail("PUT", /\/answers$/, { status: 500, code: "internal" });
    await tap(r, notGoing(ONE));
    expect(chosen(r, going(ONE))).toBe(true);
    expect(chosen(r, notGoing(ONE))).toBe(false);
    expect(r.queryByTestId(`answer-failed-${ONE}`)).not.toBeNull();
    expect(r.announcements.length).toBeGreaterThan(0);
    await tap(r, notGoing(ONE));
    expect(r.queryByTestId(`answer-failed-${ONE}`)).toBeNull();
    expect(chosen(r, notGoing(ONE))).toBe(true);
  });

  it("with no connection nothing is chosen", async () => {
    const api = famApi();
    const r = await open(api);
    api.setOffline(true);
    await tap(r, going(ONE));
    expect(chosen(r, going(ONE))).toBe(false);
    expect(r.queryByTestId(`answer-failed-${ONE}`)).not.toBeNull();
  });

  it("two taps that both fail go back to what was saved, not to the first tap", async () => {
    const api = famApi();
    const held = holdPuts(api);
    const r = await open(api);
    api.fail("PUT", /\/answers$/, { status: 500, code: "internal" }, 2);
    await userEvent.press(r.byTestId(going(ONE)));
    await userEvent.press(r.byTestId(notGoing(ONE)));
    held.release();
    await r.settle();
    expect(chosen(r, going(ONE))).toBe(false);
    expect(chosen(r, notGoing(ONE))).toBe(false);
  });

  it("the time moved meanwhile: nothing is saved and the list shows the new time", async () => {
    const api = famApi();
    const r = await open(api);
    api.seed({
      family: {
        events: famEvents().map((e) => (e.id === ONE ? { ...e, startTime: "18:45" } : e)),
      },
    });
    await tap(r, going(ONE));
    expect(chosen(r, going(ONE))).toBe(false);
    expect(r.queryByTestId(`answer-failed-${ONE}`)).not.toBeNull();
    expect(labelOf(r.byTestId(`schedule-row-${ONE}`))).toContain("6:45");
  });
});

describe("[146 A8] accessibility", () => {
  it("each half says the choice and the event, and whether it is chosen", async () => {
    const r = await open();
    const label = labelOf(r.byTestId(going(ONE)));
    for (const part of ["Going", "Hawks 10U", "Sep 12", "6:00"]) expect(label).toContain(part);
    await tap(r, going(ONE));
    expect(state(r, going(ONE)).selected).toBe(true);
    expect(state(r, notGoing(ONE)).selected).toBe(false);
  });

  itIsAccessibleLargest("[146 A8]", "Schedule with answers", (v) => open(famApi(), v));
  itIsAccessibleLargest("[146 A8]", "Answer separately sheet", async (v) => {
    const r = await open(famApi(), v);
    await tap(r, `answer-separately-${BOTH}`);
    return r;
  });
});
