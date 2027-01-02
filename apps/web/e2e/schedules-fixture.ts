/**
 * Oakridge screenshot and e2e fixture helpers for schedules.
 *
 * Cleanup deletes only recorded IDs, in FK order, with triggers on, through the
 * harness guarded connection. There are no pattern deletes. Audit rows stay.
 * If a recorded row cannot be deleted, its IDs stay in the pin file and the
 * next run reuses or retries those IDs.
 *
 * Pin files (not committed):
 * - /tmp/sched216-shot-pin.json  screenshot club, season, teams, events, people
 * - /tmp/sched216-e2e-pin.json   events created by the Playwright happy path
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { Harness, type StackEnv } from "../../../e2e/runner/harness.ts";

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
export const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
export const SHOT_PIN = "/tmp/sched216-shot-pin.json";
export const E2E_PIN = "/tmp/sched216-e2e-pin.json";

export type ShotPin = {
  leagueId: string;
  orgId: string;
  seasonId: string;
  adminEmail: string;
  coachEmail: string;
  adminId: string;
  coachId: string;
  emptyTeamId: string;
  navyTeamId: string;
  eventIds: { teamId: string; eventId: string }[];
  divisionIds: string[];
  teamIds: string[];
};

export type E2ePin = {
  eventIds: string[];
  location?: string;
};

function hostOf(url: string): string | null {
  try {
    return new URL(url.replace(/^postgres(ql)?:/, "http:")).hostname;
  } catch {
    return null;
  }
}

export function isLoopback(url: string): boolean {
  const host = hostOf(url);
  return host === "127.0.0.1" || host === "localhost";
}

export function localStack(): StackEnv {
  const raw = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
    encoding: "utf8",
    cwd: new URL("../../..", import.meta.url).pathname,
    stdio: ["ignore", "pipe", "ignore"],
  });
  const status = JSON.parse(raw) as {
    API_URL: string;
    DB_URL: string;
    SECRET_KEY: string;
    PUBLISHABLE_KEY?: string;
    ANON_KEY?: string;
    MAILPIT_URL: string;
  };
  return {
    apiUrl: status.API_URL,
    dbUrl: status.DB_URL,
    secretKey: status.SECRET_KEY,
    publishableKey: (status.PUBLISHABLE_KEY ?? status.ANON_KEY) as string,
    mailpitUrl: status.MAILPIT_URL,
  };
}

export function assertLocal(stack: StackEnv) {
  for (const [name, url] of [
    ["API_BASE", API_BASE],
    ["MAILPIT", MAILPIT],
    ["dbUrl", stack.dbUrl],
    ["apiUrl", stack.apiUrl],
    ["mailpitUrl", stack.mailpitUrl],
  ] as const) {
    if (!isLoopback(url)) throw new Error(`${name} is not localhost`);
  }
}

export async function personaCount(harness: Harness): Promise<number> {
  const rows = await harness.sql<{ n: number }>(
    "select count(*)::int as n from auth.users where email like '%@example.com'",
  );
  return rows[0]?.n ?? 0;
}

export function readPin<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export function writePin(path: string, value: unknown) {
  writeFileSync(path, JSON.stringify(value, null, 2));
}

export function clearPin(path: string) {
  if (existsSync(path)) unlinkSync(path);
}

async function auditedDelete(harness: Harness, sql: string, params: unknown[]) {
  await harness.sql(
    `with a as (
       insert into audit.entry (actor_kind, action)
       values ('system', 'account.abandoned_signups_deleted')
       returning id
     )
     ${sql}`,
    params,
  );
}

export async function deleteRecordedEvents(harness: Harness, eventIds: string[]) {
  if (eventIds.length === 0) return;
  await auditedDelete(harness, "delete from app.event_answer where event_id = any($1::uuid[])", [
    eventIds,
  ]);
  await auditedDelete(harness, "delete from app.team_event where id = any($1::uuid[])", [eventIds]);
}

export async function cleanupShotPin(harness: Harness, pin: ShotPin): Promise<boolean> {
  const eventIds = pin.eventIds.map((item) => item.eventId);
  try {
    await deleteRecordedEvents(harness, eventIds);
    if (!pin.orgId) return true;
    if (pin.teamIds.length > 0) {
      await auditedDelete(
        harness,
        "delete from app.team_assignment where team_id = any($1::uuid[])",
        [pin.teamIds],
      );
      await auditedDelete(harness, "delete from app.team where id = any($1::uuid[])", [
        pin.teamIds,
      ]);
    }
    if (pin.divisionIds.length > 0) {
      await auditedDelete(harness, "delete from app.division where id = any($1::uuid[])", [
        pin.divisionIds,
      ]);
    }
    if (pin.seasonId) {
      await auditedDelete(harness, "delete from app.season where id = $1", [pin.seasonId]);
    }
    await auditedDelete(harness, "delete from app.membership where organization_id = $1", [
      pin.orgId,
    ]);
    await auditedDelete(
      harness,
      "delete from app.admin_invite_contact where organization_id = $1",
      [pin.orgId],
    );
    await auditedDelete(harness, "delete from app.admin_invite where organization_id = $1", [
      pin.orgId,
    ]);
    await auditedDelete(harness, "delete from app.org_branding where organization_id = $1", [
      pin.orgId,
    ]);
    await auditedDelete(harness, "delete from app.org_listing where organization_id = $1", [
      pin.orgId,
    ]);
    await auditedDelete(harness, "delete from app.notice where organization_id = $1", [pin.orgId]);
    await auditedDelete(harness, "delete from app.organization where id = $1", [pin.orgId]);
    await auditedDelete(
      harness,
      `delete from app.league
        where id = $1
          and not exists (select 1 from app.organization o where o.league_id = app.league.id)`,
      [pin.leagueId],
    );
    const adultIds = [pin.adminId, pin.coachId].filter(Boolean);
    if (adultIds.length > 0) {
      await auditedDelete(
        harness,
        "delete from app.notice where recipient_adult_id = any($1::uuid[])",
        [adultIds],
      );
      await auditedDelete(harness, "delete from app.adult where id = any($1::uuid[])", [adultIds]);
      await harness.sql("delete from auth.sessions where user_id = any($1::uuid[])", [adultIds]);
      await harness.sql("delete from auth.refresh_tokens where user_id = any($1::text[])", [
        adultIds,
      ]);
      await harness.sql("delete from auth.identities where user_id = any($1::uuid[])", [adultIds]);
      await harness.sql("delete from auth.users where id = any($1::uuid[])", [adultIds]);
    }
    return true;
  } catch (error) {
    console.error("shot pin cleanup failed; IDs stay pinned", error);
    return false;
  }
}

export async function createShotFixture(harness: Harness): Promise<ShotPin> {
  const stamp = Date.now().toString(36);
  const adminEmail = `alex.rivera.${stamp}@example.test`;
  const coachEmail = `jordan.hale.${stamp}@example.test`;
  const leagueId = await harness.createLeague("Oakridge Youth League");
  const orgId = await harness.createOrg(leagueId, "Oakridge Youth");
  const pin: ShotPin = {
    leagueId,
    orgId,
    seasonId: "",
    adminEmail,
    coachEmail,
    adminId: "",
    coachId: "",
    emptyTeamId: "",
    navyTeamId: "",
    eventIds: [],
    divisionIds: [],
    teamIds: [],
  };
  writePin(SHOT_PIN, pin);
  const admin = await harness.firstAdmin(orgId, adminEmail, { first: "Alex", last: "Rivera" });
  const coach = await harness.adult(coachEmail, { first: "Jordan", last: "Hale" });
  pin.adminId = admin.userId;
  pin.coachId = coach.userId;
  writePin(SHOT_PIN, pin);

  const season = await harness.createSeason(admin, orgId, {
    name: "Fall 2027",
    startDate: "2027-08-03",
    endDate: "2027-11-14",
    ageAsOf: "2027-08-01",
  });
  pin.seasonId = season.id;
  writePin(SHOT_PIN, pin);

  const jv = await harness.addDivision(admin, orgId, season.id, {
    name: "JV Football",
    rangeFrom: 3,
    rangeTo: 4,
  });
  const senior = await harness.addDivision(admin, orgId, season.id, {
    name: "Senior Tackle",
    rangeFrom: 7,
    rangeTo: 8,
  });
  const cheer = await harness.addDivision(admin, orgId, season.id, {
    name: "Mini Cheer",
    rangeFrom: 1,
    rangeTo: 2,
  });
  pin.divisionIds = [jv.id, senior.id, cheer.id];
  writePin(SHOT_PIN, pin);

  const navy = await harness.addTeam(admin, orgId, season.id, jv.id, "JV Navy");
  const white = await harness.addTeam(admin, orgId, season.id, jv.id, "JV White");
  const blue = await harness.addTeam(admin, orgId, season.id, senior.id, "Senior Tackle Blue");
  const empty = await harness.addTeam(admin, orgId, season.id, cheer.id, "Mini Cheer Gold");
  pin.teamIds = [navy.id, white.id, blue.id, empty.id];
  pin.navyTeamId = navy.id;
  pin.emptyTeamId = empty.id;
  writePin(SHOT_PIN, pin);

  const add = async (teamId: string, req: Record<string, unknown>) => {
    const ids = await harness.addEventsAs(admin, orgId, season.id, teamId, req);
    for (const eventId of ids) pin.eventIds.push({ teamId, eventId });
    writePin(SHOT_PIN, pin);
  };

  await add(navy.id, {
    kind: "practice",
    date: "2027-09-03",
    startTime: "18:00",
    endTime: "19:30",
    arriveTime: "17:45",
    location: "Oakridge Sports Complex · Field 2",
    notes: null,
    repeat: null,
  });
  await add(white.id, {
    kind: "practice",
    date: "2027-09-03",
    startTime: "18:00",
    endTime: "19:30",
    arriveTime: "17:45",
    location: "Oakridge Sports Complex · Field 3",
    notes: null,
    repeat: null,
  });
  await add(navy.id, {
    kind: "game",
    date: "2027-09-05",
    startTime: "10:00",
    endTime: "12:00",
    arriveTime: "09:00",
    location: "Oakridge Sports Complex · Field 1",
    opponent: "Westlake",
    homeAway: "home",
    notes: null,
    repeat: null,
  });
  await add(white.id, {
    kind: "game",
    date: "2027-09-05",
    startTime: "11:30",
    endTime: "13:30",
    arriveTime: "10:15",
    location: "Eastview Stadium · Field 2",
    opponent: "Eastview",
    homeAway: "away",
    notes: null,
    repeat: null,
  });
  await add(blue.id, {
    kind: "game",
    date: "2027-09-05",
    startTime: "12:30",
    endTime: "14:30",
    arriveTime: "11:30",
    location: "Oakridge Sports Complex · Field 2",
    opponent: "Hill Country",
    homeAway: "home",
    notes: null,
    repeat: null,
  });
  await add(navy.id, {
    kind: "practice",
    date: "2027-09-08",
    startTime: "18:00",
    endTime: "19:30",
    arriveTime: "17:45",
    location: "Oakridge Sports Complex · Field 2",
    notes: null,
    repeat: null,
  });

  return pin;
}

export function openHarness(stack: StackEnv): Harness {
  return new Harness(stack, API_BASE, stack.dbUrl);
}
