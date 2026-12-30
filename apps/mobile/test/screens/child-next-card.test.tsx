/**
 * [018 US1 AS-4, AS-5; FR-004, FR-013; 119b A6] The next event row under each team on the child sheet (`@/app/(tabs)/kids/[childId]/index`).
 * 119b: one row per sign-up with a team (was one Next up card for the soonest event); no quick actions and no See schedule.
 * Ids: child-next-card, child-next-empty, child-next-then.
 */
import { describe, expect, it } from "@jest/globals";
import ChildProfile from "@/app/(tabs)/kids/[childId]/index";
import type { FakeApi } from "../_helpers";
import { allText, itIsAccessibleLargest, press, textOf } from "../_support";
import { ORG_NAME, REG, registrationApi } from "../fake-api/registrations";
import { EV, ev, type GuardianItem, game, ID, schedulesOn } from "../fake-api/schedules";
import { aliceMe, c1AsAlice, ID as FID } from "../fixtures";
import { renderApp } from "../render";
import { expectTapTargets, KID_TEAM, spoken } from "../schedules-support";

const person = { firstName: "Luis", lastName: "Ortega", isHead: true };
const season = (id: string, name: string, team: string | null) => ({
  id,
  seasonName: name,
  orgName: ORG_NAME,
  division: { name: "3rd–4th" },
  registeredBy: { name: "Priya Ortega", isMe: false },
  registeredAt: "2027-06-01T15:00:00.000Z",
  seasonStartDate: "2027-08-03",
  can: { withdraw: true },
  fee: null,
  team: team
    ? { name: team, staffGroups: [{ label: "Coach", pluralLabel: "Coaches", people: [person] }] }
    : null,
});
const item = (over: Partial<GuardianItem> = {}): GuardianItem => ({
  registrationId: REG.regLeo,
  team: { id: ID.navy, name: "3rd–4th Navy" },
  next: ev(1, { date: "2027-09-07" }),
  nextOpen: null,
  hasPast: true,
  ...over,
});
const gold = (over: Partial<GuardianItem> = {}): GuardianItem =>
  item({
    registrationId: REG.regSofia,
    team: { id: ID.gold, name: "3rd–4th Gold" },
    next: game(22, { date: "2027-09-25", opponent: "Kerrville Kings" }),
    ...over,
  });

function world(
  items: GuardianItem[] | null,
  { rows = [season(REG.regLeo, "Fall 2027", "3rd–4th Navy")] }: { rows?: unknown[] } = {},
): FakeApi {
  const base = registrationApi(
    { me: aliceMe, children: [c1AsAlice()] as never, activity: { [FID.c1]: [] } },
    { childItems: { [FID.c1]: rows as never } },
  );
  return items === null
    ? base
    : schedulesOn(base, { guardian: { childId: FID.c1, firstName: "Sam", items } });
}
const open = (api: FakeApi, extra = {}) =>
  renderApp(<ChildProfile />, { api, params: { childId: FID.c1 }, ...extra });

const both = [
  season(REG.regLeo, "Fall 2027", "3rd–4th Navy"),
  season(REG.regSofia, "Fall 2027", "3rd–4th Gold"),
];

describe("[AS-4, FR-004] the team's next event", () => {
  it("a practice: what it is, when and where", async () => {
    const r = await open(world([item()]));
    const text = textOf(r.byTestId("child-next-card"));
    expect(text).toContain("Practice");
    expect(text).toContain("6:00 PM");
    expect(text).toContain("Boerne Community Park, Field 2");
    expect(r.queryByTestId("child-next-then")).toBeNull();
    expect(r.queryByTestId("child-next-empty")).toBeNull();
  });

  it("a game names the opponent, the start and the arrive time", async () => {
    const r = await open(world([item({ next: game(3, { arriveTime: "08:30" }) })]));
    const text = textOf(r.byTestId("child-next-card"));
    expect(text).toContain("Helotes Hawks");
    expect(text).toContain("9:00 AM");
    expect(text).toContain("Arrive 8:30 AM");
  });

  it("two teams: each sign-up shows its own team's next event", async () => {
    const r = await open(world([item(), gold()], { rows: both }));
    const [navy, second] = r.view.getAllByTestId("child-next-card").map((n) => textOf(n));
    expect(navy).not.toContain("Kerrville Kings");
    expect(second).toContain("Kerrville Kings");
  });

  it("is one button whose spoken label holds the whole event", async () => {
    const r = await open(world([item({ next: game(3, { arriveTime: "08:30" }) })]));
    const label = spoken(r.byTestId("child-next-card"));
    expect(label).toContain("Next up");
    expect(label).toContain("Game · Sat, Sep 11 · 9:00 AM");
    expect(label).toContain("3rd–4th Navy");
    expect(label).toContain("Boerne Champion HS Field");
    expect(label).toContain("Arrive 8:30 AM");
  });

  it("a cancelled next: 'Cancelled · Lightning' and 'Then: <the next open one>'", async () => {
    const r = await open(
      world([
        item({
          next: ev(2, { date: "2027-09-09", cancelled: { reason: "lightning", reasonText: null } }),
          nextOpen: game(3),
        }),
      ]),
    );
    expect(textOf(r.byTestId("child-next-card"))).toContain("Cancelled · Lightning");
    expect(textOf(r.byTestId("child-next-then"))).toContain("Helotes Hawks");
    expect(spoken(r.byTestId("child-next-card"))).toContain("Cancelled · Lightning");
  });

  it("a tap opens the event page in the Family stack; Back returns focus to the row", async () => {
    const r = await open(world([item()]));
    await press(r, "child-next-card");
    expect(r.router.lastHref()).toBe(`${KID_TEAM}/events/${EV(1)}`);
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("child-next-card");
  });
});

describe("[AS-5] nothing to come, no team", () => {
  it("a team with nothing to come: 'Nothing scheduled', no row to open", async () => {
    const r = await open(world([item({ next: null, nextOpen: null, hasPast: false })]));
    expect(r.queryByTestId("child-next-card")).toBeNull();
    expect(textOf(r.byTestId("child-next-empty"))).toContain("Nothing scheduled");
  });

  it("no team: neither", async () => {
    const r = await open(world([], { rows: [season(REG.regLeo, "Fall 2027", null)] }));
    expect(r.queryByTestId("child-next-card")).toBeNull();
    expect(r.queryByTestId("child-next-empty")).toBeNull();
  });

  it("[Edge] a 404 on the schedules read leaves the sign-up rows, with no error box", async () => {
    const r = await open(world(null));
    expect(r.queryByTestId("child-season-row")).not.toBeNull();
    expect(r.queryByTestId("child-next-card")).toBeNull();
    expect(r.queryByTestId("banner-retry")).toBeNull();
  });
});

describe("[119b A7] removed shortcuts", () => {
  it("no quick actions and no See schedule", async () => {
    const r = await open(world([item()]));
    for (const id of ["child-quick-schedule", "child-quick-chat", "next-see-schedule"])
      expect(r.queryByTestId(id)).toBeNull();
    expect(allText(r)).not.toMatch(/Roster|Team chat|See schedule/);
  });
});

describe("[FR-013] accessibility", () => {
  it("the row reaches 44 pt", async () => {
    const r = await open(world([item()]));
    expectTapTargets(r, "child-next-card");
  });
  itIsAccessibleLargest("[FR-013]", "the child sheet with a cancelled next event", (v) =>
    open(
      world([
        item({
          next: ev(2, { cancelled: { reason: "heat", reasonText: null } }),
          nextOpen: game(3),
        }),
      ]),
      v,
    ),
  );
  itIsAccessibleLargest("[FR-013]", "the child sheet with a next event", (v) =>
    open(world([item({ next: game(3, { arriveTime: "08:30" }) })]), v),
  );
});
