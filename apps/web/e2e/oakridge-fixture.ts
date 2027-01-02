/**
 * Screenshot-only Oakridge Youth club. Creates fictional people at runtime.
 *
 * Pinned users (reuse by ID; create only when that ID is missing):
 *   admin   a2130001-0000-4000-8000-000000000001  oakridge-jordan-hale@example.test
 *   david   a2130001-0000-4000-8000-000000000002  oakridge-david-carter@example.test
 *   ryan    a2130001-0000-4000-8000-000000000003  oakridge-ryan-brooks@example.test
 *   sarah   a2130001-0000-4000-8000-000000000004  oakridge-sarah-carter@example.test
 *   pat     a2130001-0000-4000-8000-000000000005  oakridge-pat-rivera@example.test
 *   morgan  a2130001-0000-4000-8000-000000000006  oakridge-morgan-chen@example.test
 *   casey   a2130001-0000-4000-8000-000000000007  oakridge-casey-nguyen@example.test
 *
 * Each process writes a unique state file and records every ID as soon as it
 * exists. Cleanup reads that file, fails if it is missing, and deletes only
 * those IDs in FK order through the harness connection, with triggers on.
 * Users and audit rows stay. Harness personas are never touched.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Harness, type Persona, type StackEnv } from "../../../e2e/runner/harness.ts";
import { dobForAge, registerAs } from "../../../e2e/runner/plans-009.ts";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const CLUB = "Oakridge Youth";
const SEASON = "Fall 2027";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PEOPLE = {
  admin: {
    id: "a2130001-0000-4000-8000-000000000001",
    email: "oakridge-jordan-hale@example.test",
    first: "Jordan",
    last: "Hale",
  },
  david: {
    id: "a2130001-0000-4000-8000-000000000002",
    email: "oakridge-david-carter@example.test",
    first: "David",
    last: "Carter",
  },
  ryan: {
    id: "a2130001-0000-4000-8000-000000000003",
    email: "oakridge-ryan-brooks@example.test",
    first: "Ryan",
    last: "Brooks",
  },
  sarah: {
    id: "a2130001-0000-4000-8000-000000000004",
    email: "oakridge-sarah-carter@example.test",
    first: "Sarah",
    last: "Carter",
  },
  pat: {
    id: "a2130001-0000-4000-8000-000000000005",
    email: "oakridge-pat-rivera@example.test",
    first: "Pat",
    last: "Rivera",
  },
  morgan: {
    id: "a2130001-0000-4000-8000-000000000006",
    email: "oakridge-morgan-chen@example.test",
    first: "Morgan",
    last: "Chen",
  },
  casey: {
    id: "a2130001-0000-4000-8000-000000000007",
    email: "oakridge-casey-nguyen@example.test",
    first: "Casey",
    last: "Nguyen",
  },
} as const;

export type OakridgeFixture = {
  statePath: string;
  orgId: string;
  seasonId: string;
  adminId: string;
  adminEmail: string;
  adminName: string;
  membershipIds: string[];
  inviteIds: string[];
  divisionIds: string[];
  teamIds: string[];
  registrationIds: string[];
  childIds: string[];
  eventIds: string[];
  assignmentIds: string[];
  counts: {
    before: RowCounts;
    afterSetup: RowCounts;
  };
};

export type RowCounts = {
  teams: number;
  seasons: number;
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

function statePathForSetup(): string {
  if (process.env.OAKRIDGE_FIXTURE_PATH) return process.env.OAKRIDGE_FIXTURE_PATH;
  return `/tmp/oakridge-213-${process.pid}-${Date.now()}.json`;
}

function statePathForCleanup(): string {
  const path = process.env.OAKRIDGE_FIXTURE_PATH;
  if (!path) {
    throw new Error("Oakridge cleanup needs OAKRIDGE_FIXTURE_PATH for this run's state file");
  }
  if (!existsSync(path)) {
    throw new Error(`Oakridge cleanup state file is missing: ${path}`);
  }
  return path;
}

function emptyState(statePath: string): OakridgeFixture {
  return {
    statePath,
    orgId: "",
    seasonId: "",
    adminId: PEOPLE.admin.id,
    adminEmail: PEOPLE.admin.email,
    adminName: `${PEOPLE.admin.first} ${PEOPLE.admin.last}`,
    membershipIds: [],
    inviteIds: [],
    divisionIds: [],
    teamIds: [],
    registrationIds: [],
    childIds: [],
    eventIds: [],
    assignmentIds: [],
    counts: {
      before: { teams: 0, seasons: 0, adults: 0, exampleTest: 0, seed: 0 },
      afterSetup: { teams: 0, seasons: 0, adults: 0, exampleTest: 0, seed: 0 },
    },
  };
}

function save(state: OakridgeFixture) {
  writeFileSync(state.statePath, JSON.stringify(state, null, 2));
}

function readState(path: string): OakridgeFixture {
  return JSON.parse(readFileSync(path, "utf8")) as OakridgeFixture;
}

function assertIds(ids: string[], label: string) {
  for (const id of ids) {
    if (!UUID.test(id)) throw new Error(`Oakridge ${label} has a non-uuid id`);
  }
}

function sqlIds(ids: string[]): string {
  assertIds(ids, "id list");
  if (ids.length === 0) return "ARRAY[]::uuid[]";
  return `ARRAY[${ids.map((id) => `'${id}'`).join(",")}]::uuid[]`;
}

async function rowCounts(h: Harness): Promise<RowCounts> {
  const rows = await h.sql<{
    teams: number;
    seasons: number;
    adults: number;
    example_test: number;
    seed: number;
  }>(
    `select
       (select count(*)::int from app.team) as teams,
       (select count(*)::int from app.season) as seasons,
       (select count(*)::int from app.adult) as adults,
       (select count(*)::int from app.adult a
          join auth.users u on u.id = a.id
         where right(lower(u.email), 13) = '@example.test') as example_test,
       (select count(*)::int from app.adult a
          join auth.users u on u.id = a.id
         where u.email = any($1::text[])) as seed`,
    [SEED_PERSONAS],
  );
  return {
    teams: rows[0]?.teams ?? 0,
    seasons: rows[0]?.seasons ?? 0,
    adults: rows[0]?.adults ?? 0,
    exampleTest: rows[0]?.example_test ?? 0,
    seed: rows[0]?.seed ?? 0,
  };
}

async function ensurePinned(
  h: Harness,
  person: { id: string; email: string; first: string; last: string },
): Promise<Persona> {
  const users = await h.sql<{ id: string; email: string | null }>(
    "select id, email from auth.users where id = $1",
    [person.id],
  );
  if (!users[0]) {
    const created = await h.admin.auth.admin.createUser({
      id: person.id,
      email: person.email,
      email_confirm: true,
    });
    if (created.error || created.data.user?.id !== person.id) {
      throw new Error(`could not create pinned user ${person.id}`);
    }
  } else if ((users[0].email ?? "").toLowerCase() !== person.email.toLowerCase()) {
    throw new Error(`pinned user ${person.id} does not match the fixture address`);
  }
  const persona = await h.existing(person.email, { first: person.first, last: person.last });
  if (persona.userId !== person.id) {
    throw new Error(`pinned user ${person.id} signed in as a different id`);
  }
  const adult = await h.sql<{ id: string }>("select id from app.adult where id = $1", [person.id]);
  if (!adult[0]) {
    const profile = await persona.post("/v1/me/profile", {
      firstName: person.first,
      lastName: person.last,
      phone: "+14155552671",
      isAdult: true,
      ageAttestationVersion: "age18.v1",
    });
    if (profile.status !== 201) throw new Error(`profile setup answered ${profile.status}`);
  }
  return persona;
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
  registration: { state: string; link: string | null; version: number | null } | null;
  divisions: {
    teams: {
      staff: { kind: string; assignmentId?: string }[] | null;
    }[];
  }[];
};

async function seasonDetail(admin: Persona, orgId: string, seasonId: string) {
  const detail = await admin.get<SeasonView>(`/v1/admin/orgs/${orgId}/seasons/${seasonId}`);
  if (detail.status !== 200) throw new Error(`season read answered ${detail.status}`);
  return detail.body;
}

async function deleteRecorded(h: Harness, state: OakridgeFixture) {
  if (!state.orgId || !UUID.test(state.orgId)) {
    throw new Error("Oakridge cleanup state file has no recorded club id");
  }
  const org = sqlIds([state.orgId]);
  const seasons = sqlIds(state.seasonId ? [state.seasonId] : []);
  const divisions = sqlIds(state.divisionIds);
  const teams = sqlIds(state.teamIds);
  const registrations = sqlIds(state.registrationIds);
  const children = sqlIds(state.childIds);
  const events = sqlIds(state.eventIds);
  const assignments = sqlIds(state.assignmentIds);
  const memberships = sqlIds(state.membershipIds);
  const invites = sqlIds(state.inviteIds);

  await h.sql(`
    do $cleanup$
    begin
      insert into audit.entry (actor_kind, action, after)
      values ('system', 'team.deleted', jsonb_build_object('fixture', 'oakridge-213'));

      delete from app.event_answer where event_id = any(${events});
      delete from app.chat_post where event_id = any(${events}) or team_id = any(${teams});
      delete from app.notice
       where team_event_id = any(${events})
          or team_id = any(${teams})
          or organization_id = any(${org});
      delete from app.team_event where id = any(${events}) and organization_id = any(${org});
      delete from app.chat_room_state where team_id = any(${teams});
      delete from app.chat_viewer where team_id = any(${teams});
      delete from app.chat_room where team_id = any(${teams}) and organization_id = any(${org});

      delete from app.waiver_signature where registration_id = any(${registrations});
      delete from app.registration_answers where registration_id = any(${registrations});
      delete from app.fee_mark where registration_id = any(${registrations});
      delete from app.card_payment where registration_id = any(${registrations});
      delete from app.emergency_copy where registration_id = any(${registrations});
      delete from app.team_spot where registration_id = any(${registrations}) or team_id = any(${teams});
      delete from app.waitlist_entry where registration_id = any(${registrations}) or season_id = any(${seasons});
      delete from app.season_registration
       where id = any(${registrations}) and organization_id = any(${org});

      update app.team_assignment
         set status = 'ended',
             ended_at = now(),
             ended_reason = 'removed',
             ended_by_adult_id = '${PEOPLE.admin.id}'::uuid,
             updated_by_adult_id = '${PEOPLE.admin.id}'::uuid
       where (id = any(${assignments}) or team_id = any(${teams}))
         and organization_id = any(${org})
         and status = 'active';
      delete from app.team_assignment
       where (id = any(${assignments}) or team_id = any(${teams}))
         and organization_id = any(${org})
         and status = 'ended';
      update app.team
         set archived_at = null
       where id = any(${teams})
         and organization_id = any(${org})
         and archived_at is not null;
      delete from app.membership
       where organization_id = any(${org})
         and (id = any(${memberships}) or adult_id = any(${sqlIds(Object.values(PEOPLE).map((person) => person.id))}));
      delete from app.admin_invite_contact where organization_id = any(${org});
      delete from app.admin_invite
       where organization_id = any(${org})
         and (id = any(${invites}) or team_id = any(${teams}) or team_id is null);
      delete from app.team where id = any(${teams}) and organization_id = any(${org});
      delete from app.division where id = any(${divisions}) and organization_id = any(${org});
      delete from app.registration_window where season_id = any(${seasons});
      delete from app.season_fee where season_id = any(${seasons});
      delete from app.season_questions where season_id = any(${seasons});
      delete from app.season_waiver where season_id = any(${seasons});
      delete from app.season_waitlist where season_id = any(${seasons});
      delete from app.season where id = any(${seasons}) and organization_id = any(${org});

      delete from app.address_restriction where child_id = any(${children});
      delete from app.child_address where child_id = any(${children});
      delete from app.child_contact where child_id = any(${children});
      delete from app.child_doctor where child_id = any(${children});
      delete from app.child_health where child_id = any(${children});
      delete from app.child_insurance where child_id = any(${children});
      delete from app.child_school where child_id = any(${children});
      delete from app.child_sensitive where child_id = any(${children});
      delete from app.guardian_invite_contact where child_id = any(${children});
      delete from app.guardian_invite where child_id = any(${children});
      delete from app.guardianship where child_id = any(${children});
      delete from app.child where id = any(${children});

      delete from app.org_stripe_account where organization_id = any(${org});
      delete from app.org_listing where organization_id = any(${org});
      delete from app.org_branding where organization_id = any(${org});
      delete from app.organization where id = any(${org});
    end
    $cleanup$;
  `);
}

export async function setupOakridge(): Promise<OakridgeFixture> {
  const stack = localStack();
  assertLocal(stack);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  const state = emptyState(statePathForSetup());
  save(state);
  try {
    state.counts.before = await rowCounts(h);
    save(state);

    const admin = await ensurePinned(h, PEOPLE.admin);
    const orgId = await h.createOrg(null, CLUB);
    state.orgId = orgId;
    save(state);

    const invite = await h.operatorInvite(orgId, state.adminName, admin.email);
    state.inviteIds.push(invite.inviteId);
    save(state);
    const accepted = await h.acceptAdminInvite(admin, invite.token);
    if (accepted.state !== "admin")
      throw new Error(`first-admin accept answered ${accepted.state}`);
    state.membershipIds.push(await h.membershipId(orgId, admin));
    save(state);

    const created = await h.createSeason(admin, orgId, {
      name: SEASON,
      sport: "tackle_football",
      startDate: "2027-08-03",
      endDate: "2027-11-14",
      ageAsOf: "2027-09-02",
    });
    state.seasonId = created.id;
    save(state);

    const jv = await h.addDivision(admin, orgId, state.seasonId, {
      name: "JV Football",
      rangeFrom: 3,
      rangeTo: 4,
    });
    state.divisionIds.push(jv.id);
    save(state);
    const flag = await h.addDivision(admin, orgId, state.seasonId, {
      name: "Flag Football",
      rangeFrom: 0,
      rangeTo: 2,
    });
    state.divisionIds.push(flag.id);
    save(state);
    const senior = await h.addDivision(admin, orgId, state.seasonId, {
      name: "Senior Tackle",
      rangeFrom: 5,
      rangeTo: 6,
    });
    state.divisionIds.push(senior.id);
    save(state);

    const navy = await h.addTeam(admin, orgId, state.seasonId, jv.id, "JV Navy");
    state.teamIds.push(navy.id);
    save(state);
    const white = await h.addTeam(admin, orgId, state.seasonId, jv.id, "JV White");
    state.teamIds.push(white.id);
    save(state);
    const flagNavy = await h.addTeam(admin, orgId, state.seasonId, flag.id, "Flag Football — Navy");
    state.teamIds.push(flagNavy.id);
    save(state);
    const seniorBlue = await h.addTeam(
      admin,
      orgId,
      state.seasonId,
      senior.id,
      "Senior Tackle — Blue",
    );
    state.teamIds.push(seniorBlue.id);
    save(state);

    const david = await ensurePinned(h, PEOPLE.david);
    const davidInvite = await h.inviteStaff(admin, orgId, {
      name: "David Carter",
      email: david.email,
      teamId: navy.id,
      position: "head",
    });
    state.inviteIds.push(davidInvite.inviteId);
    save(state);
    await h.acceptAdminInvite(david, davidInvite.token);
    state.membershipIds.push(await h.membershipId(orgId, david));
    save(state);

    const ryan = await ensurePinned(h, PEOPLE.ryan);
    const ryanInvite = await h.inviteStaff(admin, orgId, {
      name: "Ryan Brooks",
      email: ryan.email,
      teamId: white.id,
      position: "head",
    });
    state.inviteIds.push(ryanInvite.inviteId);
    save(state);
    await h.acceptAdminInvite(ryan, ryanInvite.token);
    state.membershipIds.push(await h.membershipId(orgId, ryan));
    save(state);

    const sarah = await ensurePinned(h, PEOPLE.sarah);
    const mom = await h.inviteStaff(admin, orgId, {
      name: "Sarah Carter",
      email: sarah.email,
      roleKey: "team_mom",
      teamId: navy.id,
    });
    state.inviteIds.push(mom.inviteId);
    save(state);
    await h.acceptAdminInvite(sarah, mom.token);
    state.membershipIds.push(await h.membershipId(orgId, sarah));
    save(state);

    await connectStripe(admin, orgId, state.seasonId);
    const season = await seasonDetail(admin, orgId, state.seasonId);
    if (!season.registration || season.registration.state === "not_opened") {
      const fee = await admin.post(
        `/v1/admin/orgs/${orgId}/seasons/${state.seasonId}/fees/amount`,
        {
          expectedVersion: null,
          amountCents: 15000,
        },
      );
      if (fee.status !== 200 && fee.status !== 409) {
        throw new Error(`set fee answered ${fee.status}`);
      }
      const opened = await admin.post<{ registration: { link: string } }>(
        `/v1/admin/orgs/${orgId}/seasons/${state.seasonId}/registration/open`,
        { expectedVersion: season.registration?.version ?? null, closeDate: "2027-07-15" },
      );
      if (opened.status !== 200) throw new Error(`open registration answered ${opened.status}`);
    }
    const openedSeason = await seasonDetail(admin, orgId, state.seasonId);
    const link = openedSeason.registration?.link;
    const code = link ? /r#c=([A-Za-z0-9_-]{22})$/.exec(link)?.[1] : null;
    if (!code) throw new Error("registration link has no code");

    const pat = await ensurePinned(h, PEOPLE.pat);
    const morgan = await ensurePinned(h, PEOPLE.morgan);
    const casey = await ensurePinned(h, PEOPLE.casey);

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
      state.childIds.push(child.id);
      save(state);
      const regId = await registerAs(parent, code, child.id, grade, divisionId);
      state.registrationIds.push(regId);
      save(state);
      if (!teamId) return;
      const detail = await admin.get<{ version: number }>(
        `/v1/admin/orgs/${orgId}/seasons/${state.seasonId}/registrations/${regId}`,
      );
      const moved = await admin.post(
        `/v1/admin/orgs/${orgId}/seasons/${state.seasonId}/registrations/${regId}/team`,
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

    const eventIds = await h.addEventsAs(admin, orgId, state.seasonId, navy.id, {
      kind: "practice",
      date: "2027-08-05",
      startTime: "18:00",
      endTime: "19:30",
      arriveTime: null,
      location: "Oakridge Park Field 2",
      notes: null,
      repeat: null,
    });
    state.eventIds.push(...eventIds);
    save(state);

    const after = await seasonDetail(admin, orgId, state.seasonId);
    state.assignmentIds = after.divisions
      .flatMap((division) => division.teams)
      .flatMap((team) => team.staff ?? [])
      .flatMap((entry) =>
        entry.kind === "member" && entry.assignmentId ? [entry.assignmentId] : [],
      );
    state.counts.afterSetup = await rowCounts(h);
    save(state);
    return state;
  } finally {
    await h.close();
  }
}

export async function cleanupOakridge(): Promise<{ before: RowCounts; after: RowCounts }> {
  const stack = localStack();
  assertLocal(stack);
  const path = statePathForCleanup();
  const state = readState(path);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    const before = await rowCounts(h);
    await deleteRecorded(h, state);
    return { before, after: await rowCounts(h) };
  } finally {
    await h.close();
  }
}

const command = process.argv[2];
if (command === "setup") {
  setupOakridge()
    .then((fixture) => {
      process.stdout.write(
        `${fixture.statePath}\n${fixture.orgId} teams ${fixture.counts.before.teams}->${fixture.counts.afterSetup.teams} seasons ${fixture.counts.before.seasons}->${fixture.counts.afterSetup.seasons} adults ${fixture.counts.before.adults}->${fixture.counts.afterSetup.adults} example.test ${fixture.counts.before.exampleTest}->${fixture.counts.afterSetup.exampleTest} seed ${fixture.counts.before.seed}->${fixture.counts.afterSetup.seed}\n`,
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
        `cleaned teams ${counts.before.teams}->${counts.after.teams} seasons ${counts.before.seasons}->${counts.after.seasons} adults ${counts.before.adults}->${counts.after.adults} example.test ${counts.before.exampleTest}->${counts.after.exampleTest} seed ${counts.before.seed}->${counts.after.seed}\n`,
      );
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
} else if (command === "counts" || command === "personas") {
  const stack = localStack();
  assertLocal(stack);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  rowCounts(h)
    .then((count) => {
      process.stdout.write(`${JSON.stringify(count)}\n`);
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    })
    .finally(() => h.close());
}
