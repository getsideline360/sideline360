// areas: schedules, coach
/**
 * [156; A1, A2, A4, A5, A6; Principles I, II; specs/156-coach-going/brief.md "Contracts and API", "Tests first"]
 * `GET /v1/teams/:teamId/events/:eventId/answers` and the same under the admin's team path, with the answers written by 146's
 * `PUT /v1/family/events/:eventId/answers`.
 *
 * Two clubs (`scheduleWorld` twice). Club A: Ann, Ben (alice) and Cal (bob) on Navy, Leo (priya) on Gold; luis (head) and kendra
 * (assistant) coach Navy, ray coaches Gold; amy is Navy's Team Mom. Club B: its own admin and its own head coach of its own Navy.
 * Answers are read through local types, so this file typechecks before the contract exists. Each test adds its own event.
 *
 * A route that does not exist also answers 404, so every test that expects a refusal shows the rightful reader succeeding first.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorOf } from "./_chat-util.js";
import type { Actor, World } from "./_harness.js";
import { coachOf, GOLD, NAVY, putOn } from "./_roster-util.js";
import {
  addCoaches,
  addFamilies,
  addOk,
  adminScope,
  cancelOk,
  type Families,
  pastEvent,
  practiceBody,
  type ScheduleWorld,
  scheduleWorld,
} from "./_schedule-util.js";
import { acceptAs, shiftIso, teamStaffUrl, tokenFromAdminInviteUrl } from "./_util.js";
import { createWorld } from "./setup.js";

interface Name {
  firstName: string;
  lastName: string;
  going: boolean | null;
}
interface Body {
  answers: {
    startsAt: string;
    roster: number;
    going: number;
    notGoing: number;
    noAnswer: number;
    names: Name[] | null;
  } | null;
}
interface Feed {
  items: { id: string; startsAt: string }[];
}

let w: World;
let a: ScheduleWorld;
let b: ScheduleWorld;
let fam: Families;
let luis: Actor;
let kendra: Actor;
let ray: Actor;
let amy: Actor;
let bCoach: Actor;
let navy: string;

beforeAll(async () => {
  let t = Date.now();
  w = await createWorld({ limiterNow: () => (t += 1000) });
  a = await scheduleWorld(w, "tea-a", { teams: [NAVY, GOLD] });
  b = await scheduleWorld(w, "tea-b", { teams: [NAVY] });
  ({ luis, kendra, ray } = (await addCoaches(w, a, "tea-a")) as {
    luis: Actor;
    kendra: Actor;
    ray: Actor;
  });
  bCoach = (await addCoaches(w, b, "tea-b", ["luis"])).luis as Actor;
  fam = await addFamilies(w, a, "tea-a");
  navy = a.team[NAVY] as string;
}, 300_000);
afterAll(async () => {
  await w.close();
});

/** Made on first use, so only the Team Mom tests depend on it. */
let mom: Promise<Actor> | undefined;
function teamMom(): Promise<Actor> {
  mom ??= (async () => {
    amy = await w.signIn("tea-amy", {
      profile: { firstName: "Amy", lastName: "Moss", phone: "+15125550156" },
    });
    const res = await a.admin.post(`/v1/admin/orgs/${a.org.orgId}/invites`, {
      id: randomUUID(),
      inviteeName: "Amy Moss",
      contact: { kind: "email", value: amy.email },
      roleKey: "team_mom",
      teamId: navy,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const { inviteUrl } = res.body as { inviteUrl: string };
    expect(await acceptAs(amy, tokenFromAdminInviteUrl(inviteUrl))).toBe("staff");
    return amy;
  })();
  return mom;
}

let day = 5;
async function newEvent(sw: ScheduleWorld = a, team: string = NAVY): Promise<string> {
  const teamId = sw.team[team] as string;
  const body = practiceBody(shiftIso(sw.today, day++));
  return (await addOk(sw.admin, adminScope(sw, teamId), body)).out.eventIds[0] as string;
}

const coachUrl = (ev: string, team = navy) => `/v1/teams/${team}/events/${ev}/answers`;
const adminUrl = (ev: string, team = navy, sw: ScheduleWorld = a) =>
  `${adminScope(sw, team).base}/events/${ev}/answers`;

async function read(actor: Actor, url: string): Promise<Body> {
  const res = await actor.get<Body>(url);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body;
}

async function answer(actor: Actor, ev: string, childId: string, going: boolean) {
  const feed = await actor.get<Feed>("/v1/family/events", { query: { limit: 100 } });
  const startsAt = feed.body.items.find((i) => i.id === ev)?.startsAt;
  expect(startsAt, `event ${ev} is in the family's feed`).toBeDefined();
  const res = await actor.put(`/v1/family/events/${ev}/answers`, {
    startsAt,
    answers: [{ childId, going }],
  });
  expect(res.status, JSON.stringify(res.body)).toBe(204);
}

/** Ann goes, Ben does not, Cal has not answered. */
async function answeredEvent(): Promise<string> {
  const ev = await newEvent();
  await answer(fam.alice, ev, fam.ann.childId, true);
  await answer(fam.alice, ev, fam.ben.childId, false);
  return ev;
}
const NAMES: Name[] = [
  { firstName: "Ann", lastName: "Alpha", going: true },
  { firstName: "Ben", lastName: "Alpha", going: false },
  { firstName: "Cal", lastName: "Bravo", going: null },
];
const COUNTS = { roster: 3, going: 1, notGoing: 1, noAnswer: 1 };

/** A 404 that says nothing about the team's children. */
async function expectHidden(actor: Actor, url: string) {
  const res = await actor.get(url);
  expect(res.status, JSON.stringify(res.body)).toBe(404);
  expect(errorOf(res).code).toBe("not_found");
  const text = JSON.stringify(res.body);
  for (const secret of ["Alpha", "Bravo", "firstName", "roster", fam.ann.childId])
    expect(text).not.toContain(secret);
}

describe("[156 A1, A2] a parent answers, the club reads it back", () => {
  it("the head coach, the assistant and the admin get the numbers and the names, with no other field", async () => {
    const ev = await answeredEvent();
    for (const [who, url] of [
      [luis, coachUrl(ev)],
      [kendra, coachUrl(ev)],
      [a.admin, adminUrl(ev)],
    ] as const) {
      const body = await read(who, url);
      // toStrictEqual: an id, a birth date or a guardian beside these keys would fail
      expect(body).toStrictEqual({
        answers: { startsAt: expect.any(String), ...COUNTS, names: NAMES },
      });
    }
  });

  it("a changed answer is read on the next request", async () => {
    const ev = await answeredEvent();
    await answer(fam.bob, ev, fam.cal.childId, true);
    expect((await read(luis, coachUrl(ev))).answers).toMatchObject({
      going: 2,
      notGoing: 1,
      noAnswer: 0,
    });
  });

  it("a child moved to another team is no longer counted or named", async () => {
    const ev = await newEvent(a, GOLD);
    const gold = a.team[GOLD] as string;
    await answer(fam.priya, ev, fam.leo.childId, true);
    expect((await read(ray, coachUrl(ev, gold))).answers).toMatchObject({ roster: 1, going: 1 });
    await putOn(a, fam.leo.registrationId, NAVY);
    try {
      expect((await read(ray, coachUrl(ev, gold))).answers).toMatchObject({
        roster: 0,
        going: 0,
        notGoing: 0,
        noAnswer: 0,
        names: [],
      });
    } finally {
      await putOn(a, fam.leo.registrationId, GOLD);
    }
  });
});

describe("[156 A5] a Team Mom", () => {
  it("gets the numbers and no names", async () => {
    const who = await teamMom();
    const ev = await answeredEvent();
    const body = await read(who, coachUrl(ev));
    expect(body).toStrictEqual({
      answers: { startsAt: expect.any(String), ...COUNTS, names: null },
    });
  });
});

describe("[156 A4] everyone else", () => {
  it("a parent, another team's coach and the other club get 404 on the coach route", async () => {
    const ev = await answeredEvent();
    expect((await read(luis, coachUrl(ev))).answers?.names).toStrictEqual(NAMES);
    for (const who of [fam.alice, fam.bob, fam.priya, ray, bCoach, b.admin, a.admin])
      await expectHidden(who, coachUrl(ev));
  });

  it("a parent, a coach, a Team Mom and the other club's admin and coach get 404 on the admin route", async () => {
    const who = await teamMom();
    const ev = await answeredEvent();
    expect((await read(a.admin, adminUrl(ev))).answers?.names).toStrictEqual(NAMES);
    for (const x of [fam.alice, luis, who, ray, bCoach, b.admin])
      await expectHidden(x, adminUrl(ev));
  });

  it("neither club reaches the other's event through its own team", async () => {
    const ev = await answeredEvent();
    expect((await read(a.admin, adminUrl(ev))).answers?.names).toStrictEqual(NAMES);
    const bNavy = b.team[NAVY] as string;
    const bEv = await newEvent(b);
    expect((await read(bCoach, coachUrl(bEv, bNavy))).answers).toMatchObject({ roster: 0 });
    for (const [who, url] of [
      [bCoach, coachUrl(ev, bNavy)],
      [b.admin, adminUrl(ev, bNavy, b)],
    ] as const) {
      const res = await who.get<Body>(url);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain("Alpha");
      // refused, or told there is nothing: never numbers
      if (res.status === 200) expect(res.body).toStrictEqual({ answers: null });
      else expect([404, 410]).toContain(res.status);
    }
  });

  it("a coach whose assignment ended gets 404 on the next request", async () => {
    const gone = await coachOf(w, a, "tea-gone", NAVY, "assistant", {
      firstName: "Gale",
      lastName: "Gone",
    });
    const ev = await answeredEvent();
    expect((await read(gone.coach, coachUrl(ev))).answers?.names).toStrictEqual(NAMES);
    const res = await a.admin.post(
      `${teamStaffUrl(a.org.orgId, a.seasonId, navy)}/${gone.assignmentId}/remove`,
      { expectedVersion: 1 },
    );
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    await expectHidden(gone.coach, coachUrl(ev));
  });
});

describe("[156 A6] cancelled and ended events", () => {
  it("a cancelled event gives answers: null to the coach and the admin", async () => {
    const ev = await answeredEvent();
    expect((await read(luis, coachUrl(ev))).answers).not.toBeNull();
    await cancelOk(a.admin, adminScope(a, navy), ev, 1);
    expect(await read(luis, coachUrl(ev))).toStrictEqual({ answers: null });
    expect(await read(a.admin, adminUrl(ev))).toStrictEqual({ answers: null });
  });

  it("an ended event gives answers: null to the coach and the admin", async () => {
    const ev = await pastEvent(w, a, NAVY);
    expect(await read(luis, coachUrl(ev))).toStrictEqual({ answers: null });
    expect(await read(a.admin, adminUrl(ev))).toStrictEqual({ answers: null });
  });
});
