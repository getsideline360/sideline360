// areas: chat, schedules, home
/**
 * [157; A1, A3, A5; Principle I, II, V; specs/157-going-in-chat/brief.md "Contracts and API", "Tests first"]
 * `GET /v1/chat/rooms/:teamId/event-answers`, with the answer written by 146's `PUT /v1/family/events/:eventId/answers`.
 *
 * `isolationWorld`: alice and bob are the guardians of C1 (Navy) and alice of C4 (Gold), luis coaches Navy; pia and cody are another club's
 * admin and coach, olga is nobody. Added here: nora's child on Navy (another family on the team) and gina's on Gold (another team's parent).
 * Each test adds its own event.
 *
 * A route that does not exist also answers 404, so every test that expects a refusal shows the rightful reader succeeding first.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorOf, header, type IsolationWorld, isolationWorld, sendBody } from "./_chat-util.js";
import type { Actor, World } from "./_harness.js";
import { D34, enrol, GOLD, NAVY, putOn } from "./_roster-util.js";
import { addOk, adminScope, practiceBody } from "./_schedule-util.js";
import { shiftIso } from "./_util.js";
import { createWorld } from "./setup.js";

interface Answers {
  items: {
    eventId: string;
    startsAt: string;
    going: number;
    barPostId: string;
    children: { id: string; name: string; going: boolean | null }[];
  }[];
}
interface Feed {
  items: { id: string; children: { id: string; going: boolean | null }[] }[];
}

let w: World;
let iw: IsolationWorld;
let navy: string;
let nora: Actor;
let gina: Actor;
let noraKid: string;

beforeAll(async () => {
  let t = Date.now();
  w = await createWorld({ limiterNow: () => (t += 1000) });
  iw = await isolationWorld(w);
  navy = iw.hal.team[NAVY] as string;
  const family = async (label: string, first: string, team: string) => {
    const parent = await w.signIn(label);
    const kid = await enrol(w, iw.hal, parent, {
      first,
      last: "Vale",
      grade: "3",
      division: D34,
    });
    await putOn(iw.hal, kid.registrationId, team);
    return { parent, childId: kid.childId };
  };
  const n = await family("cea-nora", "Norakid", NAVY);
  nora = n.parent;
  noraKid = n.childId;
  gina = (await family("cea-gina", "Ginakid", GOLD)).parent;
}, 300_000);
afterAll(async () => {
  await w.close();
});

let day = 20;
/** A new Navy practice with the coach's post about it, so the post carries the bar. */
async function posted(): Promise<{ ev: string; postId: string }> {
  const ev = (
    await addOk(
      iw.hal.admin,
      adminScope(iw.hal, navy),
      practiceBody(shiftIso(iw.hal.startDate, day++)),
    )
  ).out.eventIds[0] as string;
  return { ev, postId: await about(ev) };
}
async function about(ev: string): Promise<string> {
  const body = sendBody(`Who is in? ${randomUUID()}`);
  const res = await iw.luis.post(`/v1/chat/rooms/${navy}/posts`, { ...body, eventId: ev });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return body.postId;
}

const ask = (actor: Actor, eventIds: string, team = navy) =>
  actor.get<Answers>(`/v1/chat/rooms/${team}/event-answers`, { query: { eventIds } });

/** The one item about `ev` as `actor` reads it. */
async function card(actor: Actor, ev: string) {
  const res = await ask(actor, ev);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const item = res.body.items.find((i) => i.eventId === ev);
  if (!item) throw new Error(`no item for event ${ev}: ${JSON.stringify(res.body)}`);
  return item;
}
const childrenOf = async (actor: Actor, ev: string) =>
  (await card(actor, ev)).children.map((c) => ({ id: c.id, going: c.going }));

async function answer(actor: Actor, ev: string, childId: string, going: boolean) {
  const { startsAt } = await card(actor, ev);
  const res = await actor.put(`/v1/family/events/${ev}/answers`, {
    startsAt,
    answers: [{ childId, going }],
  });
  expect(res.status, JSON.stringify(res.body)).toBe(204);
}

async function onSchedule(actor: Actor, ev: string, childId: string) {
  const res = await actor.get<Feed>("/v1/family/events", { query: { limit: 100 } });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.items.find((i) => i.id === ev)?.children.find((c) => c.id === childId)?.going;
}

describe("[157 A1] one answer, read in chat and on Schedule", () => {
  it("answered through 146's route: the card, the count and the family events follow, for both guardians", async () => {
    const { ev, postId } = await posted();
    const c1 = iw.c1.childId;
    expect(await card(iw.alice, ev)).toMatchObject({
      going: 0,
      barPostId: postId,
      children: [{ id: c1, name: expect.any(String), going: null }],
    });

    await answer(iw.alice, ev, c1, true);
    expect((await card(iw.alice, ev)).going).toBe(1);
    expect(await childrenOf(iw.alice, ev)).toEqual([{ id: c1, going: true }]);
    expect(await childrenOf(iw.bob, ev)).toEqual([{ id: c1, going: true }]);
    expect(await onSchedule(iw.alice, ev, c1)).toBe(true);

    await answer(iw.bob, ev, c1, false);
    expect((await card(iw.alice, ev)).going).toBe(0);
    expect(await childrenOf(iw.alice, ev)).toEqual([{ id: c1, going: false }]);
    expect(await onSchedule(iw.alice, ev, c1)).toBe(false);
  });

  it("a newer post about the event takes the bar; an event of another team or with no post has no item", async () => {
    const { ev } = await posted();
    const newer = await about(ev);
    expect((await card(iw.alice, ev)).barPostId).toBe(newer);

    const res = await ask(iw.alice, [ev, iw.ev.goldPractice, iw.ev.navyGame].join(","));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.items.map((i) => i.eventId)).toEqual([ev]);
  });
});

describe("[157 A3, A4, A5] a number for everyone in the room, children for their own guardians", () => {
  it("another family's answer moves the count and shows no child; a coach gets the count and no children", async () => {
    const { ev } = await posted();
    expect((await card(iw.alice, ev)).going).toBe(0);
    await answer(nora, ev, noraKid, true);

    const mine = await ask(iw.alice, ev);
    expect(mine.body.items[0]?.going).toBe(1);
    expect(await childrenOf(iw.alice, ev)).toEqual([{ id: iw.c1.childId, going: null }]);
    expect(JSON.stringify(mine.body)).not.toContain(noraKid);
    expect(JSON.stringify(mine.body)).not.toContain("Norakid");

    expect(await card(iw.luis, ev)).toMatchObject({ going: 1, children: [] });
    expect(await card(iw.hal.admin, ev)).toMatchObject({ going: 1, children: [] });
  });

  it("an outsider gets what any unreadable room gives", async () => {
    const { ev, postId } = await posted();
    expect((await card(iw.alice, ev)).barPostId).toBe(postId);

    for (const who of [gina, iw.pia, iw.cody, iw.olga]) {
      const room = await header(who, navy);
      const res = await ask(who, ev);
      expect(res.status, JSON.stringify(res.body)).toBe(404);
      expect(res.status).toBe(room.status);
      expect(errorOf(res).code).toBe(errorOf(room).code);
      expect(JSON.stringify(res.body)).not.toContain(postId);
      expect(JSON.stringify(res.body)).not.toContain(iw.c1.childId);
    }
  });
});

describe("[157 A5, V] a removed guardian", () => {
  it("gets what any unreadable room gives; the remaining guardian keeps the count and the child", async () => {
    const { ev, postId } = await posted();
    const keeper = await w.signIn("cea-keeper");
    await w.addGuardian(noraKid, nora, keeper);
    await answer(nora, ev, noraKid, true);
    expect(await card(keeper, ev)).toMatchObject({
      going: 1,
      children: [{ id: noraKid, going: true }],
    });

    const detail = await nora.get<{ guardians: { adultId: string; guardianshipId: string }[] }>(
      `/v1/children/${noraKid}`,
    );
    const gid = detail.body.guardians.find((g) => g.adultId === keeper.userId)?.guardianshipId;
    const removed = await nora.post(`/v1/children/${noraKid}/guardians/${gid}/remove`);
    expect(removed.status, JSON.stringify(removed.body)).toBe(204);

    const room = await header(keeper, navy);
    const res = await ask(keeper, ev);
    expect(res.status, JSON.stringify(res.body)).toBe(404);
    expect(res.status).toBe(room.status);
    expect(errorOf(res).code).toBe(errorOf(room).code);
    expect(JSON.stringify(res.body)).not.toContain(postId);
    expect(JSON.stringify(res.body)).not.toContain(noraKid);

    expect(await card(nora, ev)).toMatchObject({
      going: 1,
      children: [{ id: noraKid, going: true }],
    });
  });
});

describe("[157] the query", () => {
  it("takes 1 to 50 ids: none, a bad one and 51 are refused 422", async () => {
    const { ev } = await posted();
    const ids = (n: number) => [ev, ...Array.from({ length: n - 1 }, () => randomUUID())].join(",");
    const ok = await ask(iw.alice, ids(50));
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(ok.body.items.map((i) => i.eventId)).toEqual([ev]);

    for (const bad of ["", "nope", `${ev},nope`, ids(51)]) {
      const res = await ask(iw.alice, bad);
      expect(res.status, JSON.stringify(res.body)).toBe(422);
      expect(errorOf(res).code).toBe("validation_failed");
    }
  });
});
