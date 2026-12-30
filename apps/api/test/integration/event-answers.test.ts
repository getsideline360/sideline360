// areas: schedules, home
/**
 * [146; A2, A3, A7; Principle I, V; specs/146-going-not-going/brief.md "Contracts and API", "Tests first"]
 * `PUT /v1/family/events/:eventId/answers` and each child's `going` in `GET /v1/family/events`.
 *
 * Two orgs, A and B. In A (from `addFamilies`): priya and sam are Leo's guardians (Gold), alice has Ann and Ben and bob has Cal (all Navy).
 * In B: hank, guardian of Hal (Navy): a family of another club. Each test adds its own events.
 *
 * A route that does not exist also answers 404, so every test that expects a refusal first (or then) shows the rightful guardian succeeding.
 */
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor, World } from "./_harness.js";
import { enrol, errorOf, GOLD, NAVY, putOn } from "./_roster-util.js";
import {
  addFamilies,
  addOk,
  adminScope,
  cancelOk,
  changeOk,
  D34,
  type Families,
  practiceBody,
  type ScheduleWorld,
  scheduleWorld,
} from "./_schedule-util.js";
import { shiftIso } from "./_util.js";
import { createWorld, readStackEnv } from "./setup.js";

interface Feed {
  items: {
    id: string;
    startsAt: string;
    children: { id: string; going?: boolean | null }[];
  }[];
}

let w: World;
let a: ScheduleWorld;
let fam: Families;
let hank: Actor;
let hal: { childId: string };

beforeAll(async () => {
  w = await createWorld();
  a = await scheduleWorld(w, "ans-a", { teams: [NAVY, GOLD] });
  const b = await scheduleWorld(w, "ans-b", { teams: [NAVY] });
  fam = await addFamilies(w, a, "ans");
  hank = await w.signIn("ans-hank");
  const kid = await enrol(w, b, hank, { first: "Hal", last: "Hart", grade: "3", division: D34 });
  await putOn(b, kid.registrationId, NAVY);
  hal = kid;
}, 300_000);
afterAll(async () => {
  // never leave the derive trigger off, whatever happened in the started-event test
  await w.sql("alter table app.team_event enable trigger team_event_derive");
  await w.close();
});

const scope = (team: string) => adminScope(a, a.team[team] as string);

async function newEvent(team: string, daysAhead: number): Promise<string> {
  const out = await addOk(a.admin, scope(team), practiceBody(shiftIso(a.today, daysAhead)));
  return out.out.eventIds[0] as string;
}

async function row(actor: Actor, eventId: string) {
  const res = await actor.get<Feed>("/v1/family/events", { query: { limit: 100 } });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const item = res.body.items.find((i) => i.id === eventId);
  if (!item) throw new Error(`event ${eventId} is not in the feed`);
  return item;
}
/** `going` of one child as `actor` reads it */
const going = async (actor: Actor, eventId: string, childId: string) =>
  (await row(actor, eventId)).children.find((c) => c.id === childId)?.going;

const put = (actor: Actor, eventId: string, startsAt: string, answers: unknown) =>
  actor.put(`/v1/family/events/${eventId}/answers`, { startsAt, answers });
const one = (childId: string, value: boolean) => [{ childId, going: value }];

async function expectSaved(res: Promise<{ status: number; body: unknown }>) {
  const r = await res;
  expect(r.status, JSON.stringify(r.body)).toBe(204);
}
async function expectRefused(
  res: ReturnType<typeof put>,
  status: number,
  code: string,
): Promise<void> {
  const r = await res;
  expect(r.status, JSON.stringify(r.body)).toBe(status);
  expect(errorOf(r).code).toBe(code);
}

describe("[A2] save, switch, read back", () => {
  it("null until answered; a guardian says going, then not going; the co-guardian and a new session read it and can change it", async () => {
    const ev = await newEvent(GOLD, 5);
    const { startsAt } = await row(fam.priya, ev);
    const leo = fam.leo.childId;
    expect(await going(fam.priya, ev, leo)).toBeNull();

    await expectSaved(put(fam.priya, ev, startsAt, one(leo, true)));
    expect(await going(fam.priya, ev, leo)).toBe(true);

    await expectSaved(put(fam.priya, ev, startsAt, one(leo, false)));
    expect(await going(await w.secondSession(fam.priya), ev, leo)).toBe(false);
    expect(await going(fam.sam, ev, leo)).toBe(false);

    await expectSaved(put(fam.sam, ev, startsAt, one(leo, true)));
    expect(await going(fam.priya, ev, leo)).toBe(true);
  });
});

describe("[A3] only the child's guardians", () => {
  it("another family of the same club and a family of another club get 404 and the answer is unchanged", async () => {
    const ev = await newEvent(GOLD, 6);
    const { startsAt } = await row(fam.priya, ev);
    const leo = fam.leo.childId;
    await expectSaved(put(fam.priya, ev, startsAt, one(leo, true)));

    for (const other of [fam.bob, hank]) {
      await expectRefused(put(other, ev, startsAt, one(leo, false)), 404, "not_found");
    }
    // their own child is not on this team either
    await expectRefused(put(hank, ev, startsAt, one(hal.childId, true)), 404, "not_found");
    expect(await going(fam.priya, ev, leo)).toBe(true);
  });

  it("the other family on the same team sees its own child's answer only", async () => {
    const ev = await newEvent(NAVY, 7);
    const { startsAt } = await row(fam.alice, ev);
    await expectSaved(put(fam.alice, ev, startsAt, one(fam.ann.childId, true)));
    const theirs = await row(fam.bob, ev);
    expect(theirs.children.map((c) => c.id)).toEqual([fam.cal.childId]);
    expect(theirs.children[0]?.going).toBeNull();
  });

  it("one child who is not the caller's refuses the whole list: nothing is saved", async () => {
    const ev = await newEvent(NAVY, 8);
    const { startsAt } = await row(fam.alice, ev);
    await expectRefused(
      put(fam.alice, ev, startsAt, [...one(fam.ann.childId, true), ...one(fam.cal.childId, false)]),
      404,
      "not_found",
    );
    expect(await going(fam.alice, ev, fam.ann.childId)).toBeNull();
    expect(await going(fam.bob, ev, fam.cal.childId)).toBeNull();

    await expectSaved(
      put(fam.alice, ev, startsAt, [...one(fam.ann.childId, true), ...one(fam.ben.childId, false)]),
    );
    expect(await going(fam.alice, ev, fam.ann.childId)).toBe(true);
    expect(await going(fam.alice, ev, fam.ben.childId)).toBe(false);
  });

  it("an empty list is refused 422", async () => {
    const ev = await newEvent(NAVY, 9);
    const { startsAt } = await row(fam.alice, ev);
    await expectRefused(put(fam.alice, ev, startsAt, []), 422, "validation_failed");
  });

  it("an oversized list and a start time the database has no year for are refused 422", async () => {
    const ev = await newEvent(NAVY, 25);
    const { startsAt } = await row(fam.alice, ev);
    const many = Array.from({ length: 21 }, () => ({ childId: fam.ann.childId, going: true }));
    await expectRefused(put(fam.alice, ev, startsAt, many), 422, "validation_failed");
    await expectRefused(
      put(fam.alice, ev, "0000-01-01T00:00:00Z", one(fam.ann.childId, true)),
      422,
      "validation_failed",
    );
  });
});

describe("[A5, A6, A7] changed, cancelled and started events", () => {
  it("a new start time clears the answer; a tap with the old time gets 409 and saves nothing", async () => {
    const ev = await newEvent(GOLD, 10);
    const before = (await row(fam.priya, ev)).startsAt;
    const leo = fam.leo.childId;
    await expectSaved(put(fam.priya, ev, before, one(leo, true)));

    await changeOk(a.admin, scope(GOLD), ev, 1, { startTime: "17:00" });
    expect(await going(fam.priya, ev, leo)).toBeNull();
    await expectRefused(put(fam.priya, ev, before, one(leo, false)), 409, "edit_conflict");
    expect(await going(fam.priya, ev, leo)).toBeNull();

    const after = (await row(fam.priya, ev)).startsAt;
    expect(after).not.toBe(before);
    await expectSaved(put(fam.priya, ev, after, one(leo, false)));
    expect(await going(fam.priya, ev, leo)).toBe(false);
  });

  it("a cancelled event refuses with event_cancelled", async () => {
    const ev = await newEvent(GOLD, 11);
    const { startsAt } = await row(fam.priya, ev);
    await expectSaved(put(fam.priya, ev, startsAt, one(fam.leo.childId, true)));
    await cancelOk(a.admin, scope(GOLD), ev, 1);
    await expectRefused(
      put(fam.priya, ev, startsAt, one(fam.leo.childId, false)),
      409,
      "event_cancelled",
    );
  });

  it("an event that has started refuses with event_ended and saves nothing", async () => {
    const ev = await newEvent(GOLD, 12);
    const { startsAt } = await row(fam.priya, ev);
    const leo = fam.leo.childId;
    await expectSaved(put(fam.priya, ev, startsAt, one(leo, true)));
    // a minute ago, set past the derive trigger; the event has not ended, so it is still in the feed
    await w.sql("alter table app.team_event disable trigger team_event_derive");
    try {
      await w.sql(
        "update app.team_event set starts_at = now() - interval '1 minute' where id = $1",
        [ev],
      );
    } finally {
      await w.sql("alter table app.team_event enable trigger team_event_derive");
    }
    const started = (await row(fam.priya, ev)).startsAt;
    await expectRefused(put(fam.priya, ev, started, one(leo, false)), 409, "event_ended");
    // moving starts_at cleared the answer (the trigger on starts_at); the refused tap saved none
    expect(await going(fam.priya, ev, leo)).toBeNull();
  });

  it("a tap racing a time change never leaves an answer for the old time", async () => {
    const leo = fam.leo.childId;
    for (let i = 0; i < 6; i++) {
      const ev = await newEvent(GOLD, 14 + i);
      const before = (await row(fam.priya, ev)).startsAt;
      const change = () => changeOk(a.admin, scope(GOLD), ev, 1, { startTime: "17:00" });
      const tap = () => put(fam.priya, ev, before, one(leo, true));
      // alternate which is sent first
      const [res] =
        i % 2 === 0
          ? await Promise.all([tap(), change()])
          : await Promise.all([change(), tap()]).then(([c, t]) => [t, c] as const);
      // saved then cleared, or refused because the time had moved
      expect([204, 409], JSON.stringify(res.body)).toContain(res.status);
      expect(await going(fam.priya, ev, leo)).toBeNull();
    }
  });
});

// last: it removes sam as Leo's guardian
describe("[A3] a removal under way", () => {
  it("a tap sent while the guardian's removal is uncommitted waits, then saves nothing", async () => {
    const ev = await newEvent(GOLD, 24);
    const { startsAt } = await row(fam.sam, ev);
    const leo = fam.leo.childId;
    const other = postgres(readStackEnv().dbUrl, { max: 1, prepare: false, onnotice: () => {} });
    try {
      let sent: ReturnType<typeof put> | undefined;
      await other.begin(async (tx) => {
        await tx`select 1 from app.child where id = ${leo}::uuid for update`;
        sent = put(fam.sam, ev, startsAt, one(leo, true));
        for (let blocked = 0; blocked === 0; ) {
          await new Promise((r) => setTimeout(r, 50));
          const rows = await w.sql<{ n: number }>(
            "select count(*)::int as n from pg_stat_activity where wait_event_type = 'Lock' and usename = 'api_service'",
          );
          blocked = rows[0]?.n ?? 0;
        }
        const [g] = await tx<{ id: string }[]>`
          select x.id from app.guardianship x
           where x.child_id = ${leo}::uuid and x.adult_id = ${fam.sam.userId}::uuid and x.status = 'active'`;
        const claims = JSON.stringify({
          sub: fam.priya.userId,
          session_id: fam.priya.sessionId,
          role: "authenticated",
          aal: "aal1",
        });
        await tx`select set_config('request.jwt.claims', ${claims}, true)`;
        await tx`select app.remove_guardian(${g?.id as string}::uuid)`;
      });
      await expectRefused(sent as ReturnType<typeof put>, 404, "not_found");
    } finally {
      await other.end({ timeout: 5 });
    }
    expect(await going(fam.priya, ev, leo)).toBeNull();
  }, 30_000);
});
