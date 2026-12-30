/** 035 A5, A1: where a message's event leads from each place a room opens in, and whose mark a room carries. */
import { describe, expect, it } from "@jest/globals";
import { nextTarget } from "@/features/chat/nextEvent";
import { kidsByTeam } from "@/features/chat/useTeamKids";
import { EV } from "../fake-api/schedules";

const kid = { id: "c1", name: "Leo", colorSlot: 0 };

describe("[035 A5] where a card leads", () => {
  const parent = { id: EV(1), childId: "c1" };
  const coach = { id: EV(1), childId: null };

  it("a parent's sheet opens in the room's own stack and knows the room is under it", () => {
    for (const [context, path] of [
      ["chat", "/chat/kids/"],
      ["home", "/home/kids/"],
      ["activity", "/home/kids/"],
      ["schedule", "/schedule/kids/"],
      ["family", "/kids/"],
    ] as const) {
      const { href, otherTab } = nextTarget(parent, "t1", context);
      expect(href.pathname).toContain(path);
      expect([otherTab, href.params.over]).toEqual([false, "room"]);
    }
  });

  it("a page in another tab does not claim to be over the room", () => {
    for (const [e, context] of [
      [parent, "manage"],
      [parent, "admin"],
      [coach, "chat"],
      [coach, "home"],
    ] as const) {
      const { href, otherTab } = nextTarget(e, "t1", context);
      expect(otherTab).toBe(true);
      expect(href.params.over).not.toBe("room");
    }
    expect(nextTarget(coach, "t1", "manage")).toMatchObject({
      otherTab: false,
      href: { params: { over: "room" } },
    });
  });
});

describe("[035 A1] whose mark a room carries", () => {
  it("each of the adult's children once per team, with or without an event; none for a child not read", () => {
    const item = (id: string) => ({ team: { id, name: id }, next: null });
    const mia = { id: "c2", name: "Mia", colorSlot: 1 };
    const teams = kidsByTeam([
      { kid, teams: [item("t1"), item("t1"), item("t2")] },
      { kid: mia, teams: [item("t1")] },
      { kid: { id: "c3", name: "Sam", colorSlot: 2 }, teams: undefined },
    ]);
    expect(teams.get("t1")?.map((k) => k.name)).toEqual(["Leo", "Mia"]);
    expect(teams.get("t2")?.map((k) => k.name)).toEqual(["Leo"]);
  });
});
