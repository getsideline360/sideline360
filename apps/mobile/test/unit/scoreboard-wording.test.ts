/** 023 T002 [FR-003] [FR-004] [US2-1] The cards' team line (plan D6). */
import { describe, expect, it } from "@jest/globals";
import { cardName, eventName } from "@/features/home/wording";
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
