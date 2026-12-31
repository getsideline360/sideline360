// areas: chat, staff, coach, rosters
/**
 * [158; A1, A2, A4, A5; Principles I, II; specs/158-team-mom-chat/brief.md "Contracts and API", "Tests first"]
 * A club admin makes someone Team Mom through the existing staff routes; chat senders and the people in the room carry `coach`.
 *
 * Two clubs (`chatWorld` twice). Added here: amy, Team Mom of club A's Navy; tina, of its Gold; mona, of club B's Navy.
 * Answers are read loosely, so this file typechecks before the contracts have `coach`. Every refusal shows the rightful reader
 * succeeding on the same data.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type ChatWorld,
  chatWorld,
  errorOf,
  expectHidden,
  header,
  people,
  posts,
  remove,
  report,
  reportDetail,
  send,
} from "./_chat-util.js";
import type { Actor, World } from "./_harness.js";
import { addOk, coachScope, practiceBody } from "./_schedule-util.js";
import {
  acceptAs,
  orgToday,
  shiftIso,
  teamStaffOf,
  teamStaffUrl,
  tokenFromAdminInviteUrl,
} from "./_util.js";
import { createWorld } from "./setup.js";

interface Sender {
  adultId?: string;
  place: string;
  tag: string | null;
  coach: boolean;
}
interface Post {
  id: string;
  sender: Sender;
}
type Person = Sender & { adultId: string };
interface People {
  coaches: Person[];
  admins: Person[];
  families: Person[];
}
const TAG = "Team Mom";

let w: World;
let a: ChatWorld;
let b: ChatWorld;

beforeAll(async () => {
  let t = Date.now();
  w = await createWorld({ limiterNow: () => (t += 1000) });
  a = await chatWorld(w, "tm-a");
  b = await chatWorld(w, "tm-b");
}, 300_000);
afterAll(async () => {
  await w.close();
});

/** Invite and accept, as the admin's staff screens do it: no position, the role has none. */
async function teamMom(cw: ChatWorld, teamId: string, label: string, firstName: string) {
  const mom = await w.signIn(`tm-${label}`, {
    profile: { firstName, lastName: "Moss", phone: "+15125550158" },
  });
  const res = await cw.hal.post(`/v1/admin/orgs/${cw.org.orgId}/invites`, {
    id: randomUUID(),
    inviteeName: `${firstName} Moss`,
    contact: { kind: "email", value: mom.email },
    roleKey: "team_mom",
    teamId,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const { inviteUrl } = res.body as { inviteUrl: string };
  expect(await acceptAs(mom, tokenFromAdminInviteUrl(inviteUrl))).toBe("staff");
  return mom;
}
// Made on first use, so each test fails on its own when the role is missing.
const once = <T>(make: () => Promise<T>) => {
  let made: Promise<T> | undefined;
  return () => {
    made ??= make();
    return made;
  };
};
const amy = once(() => teamMom(a, a.navy, "amy", "Amy"));
const tina = once(() => teamMom(a, a.gold, "tina", "Tina"));
const mona = once(() => teamMom(b, b.navy, "mona", "Mona"));

async function say(actor: Actor, teamId: string, text = `Note ${randomUUID()}`) {
  const res = await send(actor, teamId, text);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return (res.body as { post: Post }).post;
}
async function read(actor: Actor, teamId: string, postId: string): Promise<Post> {
  const res = await posts(actor, teamId, { anchor: "latest", limit: 100 });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const post = (res.body as { posts: Post[] }).posts.find((p) => p.id === postId);
  if (!post) throw new Error(`no post ${postId}: ${JSON.stringify(res.body)}`);
  return post;
}

describe("[158 A1] the admin makes a Team Mom through the existing routes", () => {
  it("is offered beside Coach, can be invited to a team, and a team can have two", async () => {
    const roles = await a.hal.get<{
      roles: { key: string; label: string; invitable: boolean; positions: unknown }[];
    }>("/v1/roles");
    expect(roles.status, JSON.stringify(roles.body)).toBe(200);
    expect(roles.body.roles.find((r) => r.key === "team_mom")).toMatchObject({
      label: TAG,
      invitable: true,
      positions: null,
    });

    const mom = await amy();
    const second = await teamMom(a, a.navy, "second", "Bea");
    const staff = await teamStaffOf(a.hal, a.org.orgId, a.seasonId, a.navy);
    for (const who of [mom, second])
      expect(staff.find((e) => e.kind === "member" && e.adultId === who.userId)).toMatchObject({
        roleKey: "team_mom",
        position: null,
      });
  });
});

describe("[158 A2, A3] who is a coach in chat", () => {
  it("her post is tagged Team Mom and not coach; a coach's is coach; a parent's and an admin's are not", async () => {
    const mom = await amy();
    const mine = await say(mom, a.navy);
    expect(mine.sender).toMatchObject({ place: "team_staff", tag: TAG, coach: false });
    expect((await read(a.tanya, a.navy, mine.id)).sender).toMatchObject({ tag: TAG, coach: false });

    for (const [who, coach, place] of [
      [a.luis, true, "team_staff"],
      [a.kendra, true, "team_staff"],
      [a.tanya, false, "family"],
      [a.hal, false, "org_moderator"],
    ] as const) {
      const post = await say(who, a.navy);
      expect((await read(a.rob, a.navy, post.id)).sender).toMatchObject({ place, coach });
    }
  });

  it("the people in the room carry the same: she is listed with the coaches, not as one", async () => {
    const mom = await amy();
    await say(a.hal, a.navy);
    const res = await people(a.tanya, a.navy);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const body = res.body as People;
    expect(body.coaches.find((p) => p.adultId === mom.userId)).toMatchObject({
      tag: TAG,
      coach: false,
    });
    expect(body.coaches.find((p) => p.adultId === a.luis.userId)).toMatchObject({ coach: true });
    expect(body.families.find((p) => p.adultId === a.tanya.userId)).toMatchObject({ coach: false });
    expect(body.admins.find((p) => p.adultId === a.hal.userId)).toMatchObject({ coach: false });
  });

  it("an admin reading a report sees the reported sender's flag", async () => {
    const mom = await amy();
    const post = await say(mom, a.navy);
    const reportId = randomUUID();
    expect((await report(a.tanya, post.id, reportId)).status).toBe(201);
    const res = await reportDetail(a.hal, a.org.orgId, reportId);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect((res.body as { post: Post }).post.sender).toMatchObject({ tag: TAG, coach: false });
  });
});

describe("[158 A4] what a Team Mom sees, and no more", () => {
  it("has the team page with staff names and the schedule, and no roster or emergency details", async () => {
    const mom = await amy();
    const page = await mom.get<{ roster: unknown; staff: { name: string }[] }>(
      `/v1/teams/${a.navy}`,
    );
    expect(page.status, JSON.stringify(page.body)).toBe(200);
    expect(page.body.roster).toBeNull();
    expect(page.body.staff.map((s) => s.name)).toContain("Luis Ortega");
    expect(JSON.stringify(page.body)).not.toContain("Tess");
    expect((await mom.get(`/v1/teams/${a.navy}/schedule`)).status).toBe(200);

    const coach = await a.luis.get<{ roster: unknown }>(`/v1/teams/${a.navy}`);
    expect(JSON.stringify(coach.body.roster)).toContain("Tess");

    const theirs = await a.luis.post<{ teams: unknown[] }>("/v1/emergency/details");
    expect(JSON.stringify(theirs.body)).toContain("Tess");
    const hers = await mom.post<{ teams: unknown[] }>("/v1/emergency/details");
    expect(hers.status, JSON.stringify(hers.body)).toBe(200);
    expect(hers.body.teams).toEqual([]);
  });

  it("cannot set practices or remove another person's message", async () => {
    const mom = await amy();
    const today = await orgToday(a.hal, a.org.orgId);
    const from = [a.startDate, today].sort()[1] as string; // the later of two ISO dates
    const day = (n: number) => shiftIso(from, n);
    await addOk(a.luis, coachScope(a.navy), practiceBody(day(20)));
    const practice = await mom.post(`${coachScope(a.navy).base}/events`, practiceBody(day(21)));
    expect(practice.status, JSON.stringify(practice.body)).toBe(404);

    const post = await say(a.luis, a.navy);
    const parent = await remove(a.tanya, post.id);
    const res = await remove(mom, post.id);
    expect(res.status, JSON.stringify(res.body)).toBeGreaterThanOrEqual(400);
    expect(res.status).toBe(parent.status);
    expect(errorOf(res).code).toBe(errorOf(parent).code);
    expect(await read(a.tanya, a.navy, post.id)).toMatchObject({ removed: false });
  });
});

describe("[158 A5, I] other teams, other clubs, and after removal", () => {
  it("a Team Mom of another team or club gets what any unreadable room gives", async () => {
    const post = await say(await amy(), a.navy);
    const olga = await w.signIn("tm-olga");
    const outsiders = [await tina(), await mona(), olga];
    for (const who of outsiders) {
      expectHidden(await posts(who, a.navy), await posts(a.tanya, a.navy));
      expectHidden(await people(who, a.navy), await people(a.tanya, a.navy));
      expect((await header(a.tanya, a.navy)).status).toBe(200);
      expect((await header(who, a.navy)).status).toBe(404);
      const sent = await send(who, a.navy, "hello");
      expect(sent.status, JSON.stringify(sent.body)).toBe(404);
      expect((await who.get(`/v1/teams/${a.navy}`)).status).toBe(404);
      expect(JSON.stringify((await who.get("/v1/chat/rooms")).body)).not.toContain(post.id);
    }
    // and each has her own team's room
    expect((await header(await tina(), a.gold)).status).toBe(200);
    expect((await header(await mona(), b.navy)).status).toBe(200);
    // nor does ours reach theirs
    expect((await header(await amy(), a.gold)).status).toBe(404);
    expect((await header(await amy(), b.navy)).status).toBe(404);
  });

  it("taken off the team she loses the chat on the next request; her old message stays as it was", async () => {
    const mom = await teamMom(a, a.navy, "leaver", "Lena");
    const post = await say(mom, a.navy);
    const entry = (await teamStaffOf(a.hal, a.org.orgId, a.seasonId, a.navy)).find(
      (e) => e.kind === "member" && e.adultId === mom.userId,
    ) as { assignmentId: string; version: number };
    const removed = await a.hal.post(
      `${teamStaffUrl(a.org.orgId, a.seasonId, a.navy)}/${entry.assignmentId}/remove`,
      { expectedVersion: entry.version },
    );
    expect(removed.status, JSON.stringify(removed.body)).toBeLessThan(300);

    expectHidden(await posts(mom, a.navy), await posts(a.tanya, a.navy));
    expect((await header(mom, a.navy)).status).toBe(404);
    expect((await read(a.tanya, a.navy, post.id)).sender).toMatchObject({ tag: TAG, coach: false });
  });
});

// Added by the builder.
describe("[158 A3] someone who is Team Mom and coach of one team", () => {
  it("has that team once in her teams, as the coach", async () => {
    const mom = await teamMom(a, a.navy, "both", "Dee");
    const added = await a.hal.post(`/v1/admin/orgs/${a.org.orgId}/invites`, {
      id: randomUUID(),
      inviteeName: "Dee Moss",
      contact: { kind: "email", value: mom.email },
      roleKey: "coach",
      teamId: a.navy,
      position: "assistant",
    });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    const { inviteUrl } = added.body as { inviteUrl: string };
    await acceptAs(mom, tokenFromAdminInviteUrl(inviteUrl));

    const res = await mom.get<{
      orgs: { seasons: { teams: { teamId: string; role: { label: string } }[] }[] }[];
    }>("/v1/teams");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const mine = res.body.orgs
      .flatMap((o) => o.seasons.flatMap((s) => s.teams))
      .filter((t) => t.teamId === a.navy);
    expect(mine.map((t) => t.role.label)).toEqual(["Coach"]);
  });
});
