/**
 * Screenshot-only Oakridge Youth club. Creates fictional people at runtime.
 * Cleanup resets only IDs this fixture recorded, through the public API, with
 * triggers left on. It never deletes users and never touches the repo seed.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { Harness, type Persona, type StackEnv } from "../../../e2e/runner/harness.ts";
import { dobForAge, registerAs } from "../../../e2e/runner/plans-009.ts";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const OUT = process.env.OAKRIDGE_FIXTURE_PATH ?? "/tmp/oakridge-fixture.json";
const PREFIX = "oak213-";
const CLUB = "Oakridge Youth";
const SEASON = "Fall 2027";

const PEOPLE = {
  admin: { email: `${PREFIX}jordan-hale@example.test`, first: "Jordan", last: "Hale" },
  david: { email: `${PREFIX}david-carter@example.test`, first: "David", last: "Carter" },
  ryan: { email: `${PREFIX}ryan-brooks@example.test`, first: "Ryan", last: "Brooks" },
  sarah: { email: `${PREFIX}sarah-carter@example.test`, first: "Sarah", last: "Carter" },
  pat: { email: `${PREFIX}pat-rivera@example.test`, first: "Pat", last: "Rivera" },
  morgan: { email: `${PREFIX}morgan-chen@example.test`, first: "Morgan", last: "Chen" },
  casey: { email: `${PREFIX}casey-nguyen@example.test`, first: "Casey", last: "Nguyen" },
} as const;

export type OakridgeFixture = {
  orgId: string;
  seasonId: string;
  adminEmail: string;
  adminName: string;
  divisionIds: string[];
  teamIds: string[];
  registrationIds: string[];
  childIds: string[];
  eventIds: string[];
  assignmentIds: string[];
  personaCounts: {
    before: PersonaCounts;
    afterSetup: PersonaCounts;
  };
};

export type PersonaCounts = {
  adults: number;
  exampleTest: number;
  seed: number;
};

function hostOf(url: string): string | null {
  try {
    return new URL(url.replace(/^postgres(ql)?:/, "http:")).hostname;
  } catch {
    return null;
  }
}

function isLoopback(url: string): boolean {
  const host = hostOf(url);
  return host === "127.0.0.1" || host === "localhost";
}

function localStack(): StackEnv {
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

function assertLocal(stack: StackEnv) {
  if (
    !isLoopback(API_BASE) ||
    !isLoopback(MAILPIT) ||
    !isLoopback(stack.dbUrl) ||
    !isLoopback(stack.apiUrl) ||
    !isLoopback(stack.mailpitUrl)
  ) {
    throw new Error("Oakridge fixture runs only when API, Mailpit, and the database are localhost");
  }
}

const SEED_PERSONAS = [
  "dana.whitfield@example.com",
  "marcus.reyes@example.com",
  "carla.mendez@example.com",
  "ray.dawson@example.com",
];

async function personaCount(h: Harness): Promise<PersonaCounts> {
  const rows = await h.sql<{ adults: number; example_test: number; seed: number }>(
    `select
       (select count(*)::int from app.adult) as adults,
       (select count(*)::int from app.adult a
          join auth.users u on u.id = a.id
         where u.email like '%@example.test') as example_test,
       (select count(*)::int from app.adult a
          join auth.users u on u.id = a.id
         where u.email = any($1::text[])) as seed`,
    [SEED_PERSONAS],
  );
  return {
    adults: rows[0]?.adults ?? 0,
    exampleTest: rows[0]?.example_test ?? 0,
    seed: rows[0]?.seed ?? 0,
  };
}

async function findCreatedOrg(h: Harness, recordedId?: string): Promise<string | null> {
  if (recordedId) {
    const rows = await h.sql<{ id: string }>(
      "select id from app.organization where id = $1 and name = $2",
      [recordedId, CLUB],
    );
    if (rows[0]) return rows[0].id;
  }
  const named = await h.sql<{ id: string }>(
    "select id from app.organization where name = $1 order by created_at desc limit 1",
    [CLUB],
  );
  return named[0]?.id ?? null;
}

async function ensureAdult(
  h: Harness,
  person: { email: string; first: string; last: string },
): Promise<Persona> {
  if (await h.adultRowExists(person.email)) {
    return h.existing(person.email, { first: person.first, last: person.last });
  }
  return h.adult(person.email, { first: person.first, last: person.last });
}

async function ensureAdmin(h: Harness, orgId: string): Promise<Persona> {
  const person = PEOPLE.admin;
  if (await h.adultRowExists(person.email)) {
    const admin = await h.existing(person.email, { first: person.first, last: person.last });
    try {
      await h.membershipId(orgId, admin);
      return admin;
    } catch {
      // The club already has an admin from an earlier fixture run.
    }
  }
  const existing = await h.sql<{ email: string; first_name: string; last_name: string }>(
    `select u.email, a.first_name, a.last_name
       from app.membership m
       join app.adult a on a.id = m.adult_id
       join auth.users u on u.id = a.id
      where m.organization_id = $1
        and m.status = 'active'
        and m.role = 'org_admin'
      order by m.started_at
      limit 1`,
    [orgId],
  );
  if (existing[0]) {
    return h.existing(existing[0].email, {
      first: existing[0].first_name,
      last: existing[0].last_name,
    });
  }
  return h.firstAdmin(orgId, person.email, { first: person.first, last: person.last });
}

async function connectStripe(admin: Persona, orgId: string, seasonId: string) {
  const conn = await admin.post<{ url: string }>(`/v1/admin/orgs/${orgId}/stripe/connect`, {
    seasonId,
  });
  if (conn.status !== 200) throw new Error(`stripe connect answered ${conn.status}`);
  const hosted = await fetch(conn.body.url, { redirect: "manual" });
  if (hosted.status !== 302 && hosted.status !== 200) {
    throw new Error(`fake onboarding answered ${hosted.status}`);
  }
  const sync = await admin.post<{ stripe: string }>(`/v1/admin/orgs/${orgId}/stripe/sync`, {});
  if (sync.status !== 200) throw new Error(`stripe sync answered ${sync.status}`);
}

type SeasonView = {
  version: number;
  archived: unknown;
  registration: { state: string; link: string | null; version: number | null } | null;
  divisions: {
    id: string;
    version: number;
    teams: {
      id: string;
      version: number;
      archived: unknown;
      staff: { kind: string; assignmentId?: string; version?: number }[] | null;
    }[];
  }[];
};

async function seasonDetail(admin: Persona, orgId: string, seasonId: string) {
  const detail = await admin.get<SeasonView>(`/v1/admin/orgs/${orgId}/seasons/${seasonId}`);
  if (detail.status !== 200) throw new Error(`season read answered ${detail.status}`);
  return detail.body;
}

async function resetSeason(admin: Persona, orgId: string, seasonId: string) {
  let detail = await seasonDetail(admin, orgId, seasonId);
  if (detail.archived) {
    const restored = await admin.post(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/restore`, {
      expectedVersion: detail.version,
    });
    if (restored.status !== 200) throw new Error(`season restore answered ${restored.status}`);
    detail = await seasonDetail(admin, orgId, seasonId);
  }

  const regs = await admin.get<{
    needsDivision: { id: string }[];
    divisions: { rows: { id: string }[] }[];
  }>(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations`);
  if (regs.status !== 200) throw new Error(`registrations read answered ${regs.status}`);
  const rows = [
    ...(regs.body.needsDivision ?? []),
    ...(regs.body.divisions ?? []).flatMap((group) => group.rows),
  ];
  for (const row of rows) {
    const detailRow = await admin.get<{ version: number; team: { id: string } | null }>(
      `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations/${row.id}`,
    );
    if (detailRow.status !== 200) throw new Error(`registration read answered ${detailRow.status}`);
    let version = detailRow.body.version;
    if (detailRow.body.team) {
      const moved = await admin.post<{ version: number }>(
        `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations/${row.id}/team`,
        { expectedVersion: version, teamId: null },
      );
      if (moved.status !== 200) throw new Error(`unassign answered ${moved.status}`);
      version = moved.body.version;
    }
    const removed = await admin.post(
      `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations/${row.id}/remove`,
      { expectedVersion: version },
    );
    if (removed.status !== 204 && removed.status !== 200) {
      throw new Error(`registration remove answered ${removed.status}`);
    }
  }

  detail = await seasonDetail(admin, orgId, seasonId);
  for (const division of detail.divisions) {
    for (const team of division.teams) {
      const schedule = await admin.get<{
        upcoming: { id: string; version: number }[];
        past: { id: string; version: number }[] | null;
      }>(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/teams/${team.id}/schedule?past=true`);
      if (schedule.status !== 200) throw new Error(`schedule read answered ${schedule.status}`);
      for (const event of [...(schedule.body.upcoming ?? []), ...(schedule.body.past ?? [])]) {
        const deleted = await admin.post(
          `/v1/admin/orgs/${orgId}/seasons/${seasonId}/teams/${team.id}/events/${event.id}/delete`,
          { expectedVersion: event.version },
        );
        if (deleted.status !== 204 && deleted.status !== 200) {
          throw new Error(`event delete answered ${deleted.status}`);
        }
      }
      for (const entry of team.staff ?? []) {
        if (entry.kind === "member" && entry.assignmentId && entry.version) {
          const removed = await admin.post(
            `/v1/admin/orgs/${orgId}/seasons/${seasonId}/teams/${team.id}/staff/${entry.assignmentId}/remove`,
            { expectedVersion: entry.version },
          );
          if (removed.status !== 200) throw new Error(`staff remove answered ${removed.status}`);
        }
      }
      const refreshed = await seasonDetail(admin, orgId, seasonId);
      const current = refreshed.divisions
        .flatMap((item) => item.teams)
        .find((item) => item.id === team.id);
      if (!current) continue;
      let version = current.version;
      if (current.archived) {
        const restored = await admin.post(
          `/v1/admin/orgs/${orgId}/seasons/${seasonId}/teams/${team.id}/restore`,
          { expectedVersion: version },
        );
        if (restored.status !== 200) throw new Error(`team restore answered ${restored.status}`);
        const again = await seasonDetail(admin, orgId, seasonId);
        version =
          again.divisions.flatMap((item) => item.teams).find((item) => item.id === team.id)
            ?.version ?? version;
      }
      const deleted = await admin.post(
        `/v1/admin/orgs/${orgId}/seasons/${seasonId}/teams/${team.id}/delete`,
        { expectedVersion: version },
      );
      if (deleted.status !== 200) throw new Error(`team delete answered ${deleted.status}`);
    }
  }

  detail = await seasonDetail(admin, orgId, seasonId);
  for (const division of detail.divisions) {
    const removed = await admin.post(
      `/v1/admin/orgs/${orgId}/seasons/${seasonId}/divisions/${division.id}/remove`,
      { expectedVersion: division.version },
    );
    if (removed.status !== 200) throw new Error(`division remove answered ${removed.status}`);
  }
}

async function sweepCreatedClub(h: Harness, admin: Persona, orgId: string) {
  const seasons = await h.sql<{ id: string; name: string }>(
    "select id, name from app.season where organization_id = $1",
    [orgId],
  );
  for (const season of seasons) {
    if (season.name !== SEASON && !season.name.startsWith(PREFIX)) continue;
    await resetSeason(admin, orgId, season.id);
  }
}

function readRecorded(): OakridgeFixture | null {
  try {
    return JSON.parse(readFileSync(OUT, "utf8")) as OakridgeFixture;
  } catch {
    return null;
  }
}

export async function setupOakridge(): Promise<OakridgeFixture> {
  const stack = localStack();
  assertLocal(stack);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    const before = await personaCount(h);
    const recorded = readRecorded();
    let orgId = await findCreatedOrg(h, recorded?.orgId);
    if (!orgId) orgId = await h.createOrg(null, CLUB);
    const admin = await ensureAdmin(h, orgId);
    await sweepCreatedClub(h, admin, orgId);

    const existing = await admin.get<{ seasons: { items: { id: string; name: string }[] } }>(
      `/v1/admin/orgs/${orgId}`,
    );
    if (existing.status !== 200) throw new Error(`org read answered ${existing.status}`);
    let seasonId = existing.body.seasons.items.find((item) => item.name === SEASON)?.id;
    if (!seasonId) {
      const created = await h.createSeason(admin, orgId, {
        name: SEASON,
        sport: "tackle_football",
        startDate: "2027-08-03",
        endDate: "2027-11-14",
        ageAsOf: "2027-09-02",
      });
      seasonId = created.id;
    }

    const jv = await h.addDivision(admin, orgId, seasonId, {
      name: "JV Football",
      rangeFrom: 3,
      rangeTo: 4,
    });
    const flag = await h.addDivision(admin, orgId, seasonId, {
      name: "Flag Football",
      rangeFrom: 0,
      rangeTo: 2,
    });
    const senior = await h.addDivision(admin, orgId, seasonId, {
      name: "Senior Tackle",
      rangeFrom: 5,
      rangeTo: 6,
    });
    const navy = await h.addTeam(admin, orgId, seasonId, jv.id, "JV Navy");
    const white = await h.addTeam(admin, orgId, seasonId, jv.id, "JV White");
    const flagNavy = await h.addTeam(admin, orgId, seasonId, flag.id, "Flag Football — Navy");
    const seniorBlue = await h.addTeam(admin, orgId, seasonId, senior.id, "Senior Tackle — Blue");

    const david = await ensureAdult(h, PEOPLE.david);
    await h.addCoach(orgId, admin, david, { teamId: navy.id, position: "head" });
    const ryan = await ensureAdult(h, PEOPLE.ryan);
    await h.addCoach(orgId, admin, ryan, { teamId: white.id, position: "head" });
    const sarah = await ensureAdult(h, PEOPLE.sarah);
    const mom = await h.inviteStaff(admin, orgId, {
      name: "Sarah Carter",
      email: sarah.email,
      roleKey: "team_mom",
      teamId: navy.id,
    });
    await h.acceptAdminInvite(sarah, mom.token);

    await connectStripe(admin, orgId, seasonId);
    const season = await seasonDetail(admin, orgId, seasonId);
    if (!season.registration || season.registration.state === "not_opened") {
      const fee = await admin.post(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/fees/amount`, {
        expectedVersion: null,
        amountCents: 15000,
      });
      if (fee.status !== 200 && fee.status !== 409) {
        throw new Error(`set fee answered ${fee.status}`);
      }
      const opened = await admin.post<{ registration: { link: string } }>(
        `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registration/open`,
        { expectedVersion: season.registration?.version ?? null, closeDate: "2027-07-15" },
      );
      if (opened.status !== 200) throw new Error(`open registration answered ${opened.status}`);
    }
    const openedSeason = await seasonDetail(admin, orgId, seasonId);
    const link = openedSeason.registration?.link;
    const code = link ? /r#c=([A-Za-z0-9_-]{22})$/.exec(link)?.[1] : null;
    if (!code) throw new Error("registration link has no code");

    const pat = await ensureAdult(h, PEOPLE.pat);
    const morgan = await ensureAdult(h, PEOPLE.morgan);
    const casey = await ensureAdult(h, PEOPLE.casey);
    const registrationIds: string[] = [];
    const childIds: string[] = [];

    const place = async (
      parent: Persona,
      first: string,
      last: string,
      age: number,
      grade: string,
      divisionId: string,
      teamId: string | null,
    ) => {
      const child = await h.createChild(parent, { first, last }, dobForAge("2027-09-02", age));
      childIds.push(child.id);
      const regId = await registerAs(parent, code, child.id, grade, divisionId);
      registrationIds.push(regId);
      if (!teamId) return;
      const detail = await admin.get<{ version: number }>(
        `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations/${regId}`,
      );
      const moved = await admin.post(
        `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations/${regId}/team`,
        { expectedVersion: detail.body.version, teamId },
      );
      if (moved.status !== 200) throw new Error(`place ${first} answered ${moved.status}`);
    };

    await place(pat, "Alex", "Rivera", 9, "4", jv.id, null);
    await place(pat, "Jamie", "Rivera", 8, "3", jv.id, navy.id);
    await place(morgan, "Riley", "Chen", 9, "4", jv.id, navy.id);
    await place(morgan, "Quinn", "Chen", 8, "3", jv.id, white.id);
    await place(casey, "Avery", "Nguyen", 6, "1", flag.id, flagNavy.id);
    await place(casey, "Drew", "Nguyen", 11, "5", senior.id, seniorBlue.id);

    const eventIds = await h.addEventsAs(admin, orgId, seasonId, navy.id, {
      kind: "practice",
      date: "2027-08-05",
      startTime: "18:00",
      endTime: "19:30",
      arriveTime: null,
      location: "Oakridge Park Field 2",
      notes: null,
      repeat: null,
    });

    const after = await seasonDetail(admin, orgId, seasonId);
    const assignmentIds = after.divisions
      .flatMap((division) => division.teams)
      .flatMap((team) => team.staff ?? [])
      .flatMap((entry) =>
        entry.kind === "member" && entry.assignmentId ? [entry.assignmentId] : [],
      );

    const fixture: OakridgeFixture = {
      orgId,
      seasonId,
      adminEmail: admin.email,
      adminName: `${admin.firstName} ${admin.lastName}`,
      divisionIds: [jv.id, flag.id, senior.id],
      teamIds: [navy.id, white.id, flagNavy.id, seniorBlue.id],
      registrationIds,
      childIds,
      eventIds,
      assignmentIds,
      personaCounts: { before, afterSetup: await personaCount(h) },
    };
    writeFileSync(OUT, JSON.stringify(fixture, null, 2));
    return fixture;
  } finally {
    await h.close();
  }
}

export async function cleanupOakridge(): Promise<{ before: PersonaCounts; after: PersonaCounts }> {
  const stack = localStack();
  assertLocal(stack);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    const before = await personaCount(h);
    const recorded = readRecorded();
    const orgId = await findCreatedOrg(h, recorded?.orgId);
    if (!orgId) return { before, after: before };
    const admin = await ensureAdmin(h, orgId);
    if (recorded?.seasonId) {
      const owned = await h.sql<{ id: string }>(
        "select id from app.season where id = $1 and organization_id = $2",
        [recorded.seasonId, orgId],
      );
      if (owned[0]) await resetSeason(admin, orgId, recorded.seasonId);
    } else {
      await sweepCreatedClub(h, admin, orgId);
    }
    return { before, after: await personaCount(h) };
  } finally {
    await h.close();
  }
}

const command = process.argv[2];
if (command === "setup") {
  setupOakridge()
    .then((fixture) => {
      process.stdout.write(
        `${fixture.orgId} personas adults ${fixture.personaCounts.before.adults}->${fixture.personaCounts.afterSetup.adults} example.test ${fixture.personaCounts.before.exampleTest}->${fixture.personaCounts.afterSetup.exampleTest} seed ${fixture.personaCounts.before.seed}->${fixture.personaCounts.afterSetup.seed}\n`,
      );
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
} else if (command === "cleanup") {
  cleanupOakridge()
    .then((counts) => {
      process.stdout.write(
        `cleaned personas adults ${counts.before.adults}->${counts.after.adults} example.test ${counts.before.exampleTest}->${counts.after.exampleTest} seed ${counts.before.seed}->${counts.after.seed}\n`,
      );
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
} else if (command === "personas") {
  const stack = localStack();
  assertLocal(stack);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  personaCount(h)
    .then((count) => {
      process.stdout.write(`${JSON.stringify(count)}\n`);
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    })
    .finally(() => h.close());
}
