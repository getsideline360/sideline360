/** 023 T002 [FR-003] [FR-004] [US2-1] The cards' team line and the child card's when-line split (plan D6). */
import { describe, expect, it } from "@jest/globals";
import { nextTeamLine, whenLine, whenParts } from "@/features/children/wording";
import { cardName, eventName } from "@/features/home/wording";
import { ev, game } from "../fake-api/schedules";
import { famEvent } from "../schedules-support";

describe("eventName (Home)", () => {
  it("a game away reads 'at', otherwise 'vs', with TBD for no opponent; a practice names itself", () => {
    const away = famEvent(2, "hawks", { kind: "game", opponent: "Riverside", homeAway: "away" });
    expect(eventName(away)).toContain(" at Riverside");
    const open = famEvent(3, "comets", { kind: "game", opponent: null, homeAway: "home" });
    expect(eventName(open)).toContain(" vs TBD");
    expect(eventName(famEvent(1, "hawks"))).toContain("Practice");
  });
});

describe("cardName (Home's Next up card)", () => {
  it("marks a home game; an away game reads 'at' and is not marked", () => {
    const over = { kind: "game" as const, opponent: "Riverside" };
    const atHome = famEvent(2, "hawks", { ...over, homeAway: "home" });
    const away = famEvent(3, "hawks", { ...over, homeAway: "away" });
    expect(cardName(atHome)).toBe(`${eventName(atHome)} · Home`);
    expect(cardName(away)).toBe(eventName(away));
  });
});

describe("nextTeamLine (child page)", () => {
  it("same rule: practice, game, game with no opponent", () => {
    expect(nextTeamLine("3rd–4th Navy", ev(1))).toBe("3rd–4th Navy");
    expect(nextTeamLine("3rd–4th Navy", game(2, { opponent: "Helotes Hawks" }))).toBe(
      "3rd–4th Navy vs Helotes Hawks",
    );
    expect(nextTeamLine("3rd–4th Navy", game(3, { opponent: null }))).toBe("3rd–4th Navy vs TBD");
  });
});

describe("whenParts", () => {
  it("a game: the lead up to the time, then the start time; lead + time is whenLine", () => {
    const e = game(1, { date: "2027-09-11" }); // 09:00
    expect(whenParts(e)).toEqual({ lead: "Game · Sat, Sep 11 · ", time: "9:00 AM" });
    expect(whenParts(e).lead + whenParts(e).time).toBe(whenLine(e));
  });
  it("a practice: the time part is the range", () => {
    const e = ev(1, { date: "2027-09-07" }); // 18:00-19:30
    expect(whenParts(e)).toEqual({ lead: "Practice · Tue, Sep 7 · ", time: "6:00–7:30 PM" });
    expect(whenParts(e).lead + whenParts(e).time).toBe(whenLine(e));
  });
});
