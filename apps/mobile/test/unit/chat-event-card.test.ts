/** 036 A1, A6: which second line a chat post's event card shows (first match wins), and what a screen reader hears. */
import { describe, expect, it } from "@jest/globals";
import type { ChatPostEvent } from "@sm/contracts";
import { cardArrive, cardLine, cardName, cardSpoken } from "@/features/chat/eventCard";
import { EV } from "../fake-api/schedules";

const event = (over: Partial<ChatPostEvent> = {}): ChatPostEvent => ({
  id: EV(1),
  kind: "practice",
  date: "2027-09-16",
  startTime: "18:00",
  endsAt: "2099-09-17T00:30:00Z",
  location: "Field 3",
  cancelled: false,
  ended: false,
  arriveTime: null,
  opponent: null,
  homeAway: null,
  changed: false,
  was: null,
  cancel: null,
  ...over,
});
const cancelled = (afterPost: boolean, over: Partial<ChatPostEvent> = {}) =>
  event({
    cancelled: true,
    cancel: { reason: "lightning", reasonText: null, afterPost },
    ...over,
  });

describe("[036 A1] the card's second line, first match wins", () => {
  it("cancelled after the message: since cancelled, with the reason", () => {
    for (const e of [
      cancelled(true),
      cancelled(true, { ended: true }),
      cancelled(true, { changed: true }),
    ]) {
      expect(cardLine(e).state).toBe("cancelled");
      expect(cardLine(e).text).toMatch(/^since cancelled.*lightning/i);
    }
  });

  it("cancelled before it: cancelled, not 'since'", () => {
    for (const e of [
      cancelled(false),
      cancelled(false, { ended: true }),
      cancelled(false, { changed: true }),
    ]) {
      expect(cardLine(e).state).toBe("cancelled");
      expect(cardLine(e).text).toMatch(/^cancelled.*lightning/i);
    }
  });

  it("over comes before changed", () => {
    for (const e of [event({ ended: true }), event({ ended: true, changed: true })]) {
      expect(cardLine(e).state).toBe("ended");
      expect(cardLine(e).text).toMatch(/^ended$/i);
    }
  });

  it("changed after the message: changed (the card shows the place on its own line)", () => {
    const line = cardLine(event({ changed: true, location: "Field 4" }));
    expect(line.state).toBe("changed");
    expect(line.text).toMatch(/^changed$/i);
  });

  it("otherwise the place", () => {
    expect(cardLine(event())).toEqual({ state: "place", text: "Field 3" });
  });

  it("another reason is said in its own words", () => {
    const e = event({
      cancelled: true,
      cancel: { reason: "other", reasonText: "Gym floor wet", afterPost: true },
    });
    expect(cardLine(e).text).toContain("Gym floor wet");
  });
});

describe("[036 A6] a screen reader hears all of it", () => {
  it("kind, day, time and place", () => {
    const said = cardSpoken(event());
    for (const part of [/practice/i, /16/, /6:00/, /Field 3/]) expect(said).toMatch(part);
  });

  it("the status and its reason as well as the place", () => {
    const said = cardSpoken(cancelled(true));
    for (const part of [/since cancelled/i, /lightning/i, /Field 3/, /6:00/])
      expect(said).toMatch(part);
    expect(cardSpoken(event({ changed: true }))).toMatch(/changed/i);
    expect(cardSpoken(event({ ended: true }))).toMatch(/ended/i);
  });
});

describe("[179] the opponent, when to arrive and what it was", () => {
  const game = (over: Partial<ChatPostEvent> = {}) =>
    event({ kind: "game", opponent: "Westlake", homeAway: "home", arriveTime: "17:15", ...over });

  it("A1: a home game, an away game and a practice are named apart", () => {
    expect(cardName(game())).toMatch(/vs Westlake.*home/i);
    const away = cardName(game({ homeAway: "away" }));
    expect(away).toMatch(/at Westlake/);
    expect(away).not.toMatch(/home/i);
    expect(cardName(event())).toBe("Practice");
    // a post still being sent has only its kind and day
    expect(cardName({ id: EV(1), kind: "game", date: "2027-09-16" })).toBe("Game");
  });

  it("A2, A4: the arrive time shows unless there is none or the event is cancelled", () => {
    expect(cardArrive(game())).toMatch(/arrive 5:15/i);
    expect(cardArrive(game({ ended: true }))).toMatch(/arrive 5:15/i);
    expect(cardArrive(game({ arriveTime: null }))).toBeNull();
    expect(cardArrive(cancelled(true, { arriveTime: "17:15" }))).toBeNull();
  });

  it("A3: a change says what moved and what it was; without the old values it says changed", () => {
    const time = cardLine(game({ changed: true, was: { startTime: "17:30" } }));
    expect(time.state).toBe("changed");
    expect(time.text).toMatch(/new time/i);
    expect(time.was).toMatch(/5:30/);
    const place = cardLine(game({ changed: true, was: { location: "Field 2" } }));
    expect(place.text).toMatch(/new place/i);
    expect(place.was).toBe("Field 2");
    expect(cardLine(game({ changed: true })).text).toMatch(/^changed$/i);
  });

  it("A4: an ended event says ended, not what it was", () => {
    const line = cardLine(game({ ended: true, changed: true, was: { startTime: "17:30" } }));
    expect(line.state).toBe("ended");
    expect(line.was).toBeUndefined();
  });

  it("A7: a screen reader hears the opponent, the arrive time and the change", () => {
    const said = cardSpoken(game({ changed: true, was: { startTime: "17:30" } }));
    for (const part of [/Westlake/, /arrive 5:15/i, /new time/i, /5:30/])
      expect(said).toMatch(part);
  });
});
