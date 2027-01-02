/**
 * Oakridge Youth screenshot fixture for Overview.
 *
 * Cleanup deletes ONLY the IDs this run recorded (or IDs saved from a previous
 * run of this same script). There is no prefix, LIKE, or email-pattern delete.
 *
 * Pinned leftover from the earlier screenshot run on this VM:
 *   a1b77fed-2220-42b9-b34d-e299be9d6eb0
 * That user has no adult row and no club membership. It is deleted only by that
 * recorded ID, after the localhost guard.
 *
 * If a later run cannot delete a recorded row with triggers on, pin that ID
 * here, reuse it, and do not add a pattern sweep.
 *
 * Triggers stay on. Audit rows stay. The harness owner connection is used only
 * after API_BASE, MAILPIT, dbUrl, apiUrl and mailpitUrl are all loopback.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import type { Harness, StackEnv } from "../../../e2e/runner/harness.ts";

export const API_BASE = "http://127.0.0.1:8787";
export const MAILPIT = "http://127.0.0.1:54324";
export const IDS_PATH = "/tmp/overview-fixture-ids.json";

/** Leftover auth user from the earlier screenshot run. Delete by this ID only. */
export const PINNED_AUTH_USER_IDS = ["a1b77fed-2220-42b9-b34d-e299be9d6eb0"] as const;

export type RecordedIds = {
  orgIds: string[];
  adultIds: string[];
  childIds: string[];
};

export type OverviewFixture = RecordedIds & {
  orgId: string;
  emptyOrgId: string;
  seasonId: string;
  adminEmail: string;
  emptyEmail: string;
  coachEmail: string;
};

export type PersonaCounts = {
  auth_users: string;
  example_test: string;
  example_com: string;
  adults: string;
  orgs: string;
  audit_entries: string;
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

export function localStack(): StackEnv {
  const raw = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
    encoding: "utf8",
    cwd: "/agent/repos/sideline360",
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

export function assertLocalOnly(stack: StackEnv): void {
  const checks: [string, string][] = [
    ["API_BASE", API_BASE],
    ["MAILPIT", MAILPIT],
    ["dbUrl", stack.dbUrl],
    ["apiUrl", stack.apiUrl],
    ["mailpitUrl", stack.mailpitUrl],
  ];
  for (const [name, url] of checks) {
    if (!isLoopback(url)) {
      throw new Error(`${name} is not localhost; refusing fixture deletes`);
    }
  }
}

export async function personaCounts(h: Harness): Promise<PersonaCounts> {
  const rows = await h.sql<PersonaCounts>(
    `select
       (select count(*)::text from auth.users) as auth_users,
       (select count(*)::text from auth.users where email like '%@example.test') as example_test,
       (select count(*)::text from auth.users where email like '%@example.com') as example_com,
       (select count(*)::text from app.adult) as adults,
       (select count(*)::text from app.organization) as orgs,
       (select count(*)::text from audit.entry) as audit_entries`,
  );
  const row = rows[0];
  if (!row) throw new Error("persona counts query returned no row");
  return row;
}

function emptyIds(): RecordedIds {
  return { orgIds: [], adultIds: [], childIds: [] };
}

export function loadRecordedIds(): RecordedIds {
  if (!existsSync(IDS_PATH)) return emptyIds();
  const parsed = JSON.parse(readFileSync(IDS_PATH, "utf8")) as Partial<RecordedIds>;
  return {
    orgIds: parsed.orgIds ?? [],
    adultIds: parsed.adultIds ?? [],
    childIds: parsed.childIds ?? [],
  };
}

export function saveRecordedIds(ids: RecordedIds): void {
  writeFileSync(IDS_PATH, `${JSON.stringify(ids, null, 2)}\n`);
}

function remember(ids: RecordedIds, patch: Partial<RecordedIds>): RecordedIds {
  const next = {
    orgIds: [...ids.orgIds, ...(patch.orgIds ?? [])],
    adultIds: [...ids.adultIds, ...(patch.adultIds ?? [])],
    childIds: [...ids.childIds, ...(patch.childIds ?? [])],
  };
  saveRecordedIds(next);
  return next;
}

async function auditedSql(
  h: Harness,
  text: string,
  params: unknown[],
  orgIds: string[],
): Promise<void> {
  await h.sql(
    `with marker as (
       insert into audit.entry (actor_kind, actor_display_name, action, organization_ids)
       values ('operator', 'screenshot fixture cleanup', 'season.deleted', $1::uuid[])
       returning id
     )
     ${text}`,
    [orgIds, ...params],
  );
}

async function deleteRecordedChildren(h: Harness, childIds: string[]): Promise<void> {
  if (childIds.length === 0) return;
  // guardianship_assert_guardians is deferred: delete the guardianship and the
  // child in one transaction so the child is gone before the check runs.
  await h.sql(
    `with marker as (
       insert into audit.entry (actor_kind, actor_display_name, action, organization_ids)
       values ('operator', 'screenshot fixture cleanup', 'season.deleted', '{}'::uuid[])
       returning id
     ),
     d_event as (
       delete from app.event_answer
        where child_id = any($1::uuid[]) and exists (select 1 from marker)
        returning 1
     ),
     d_restrict as (
       delete from app.address_restriction
        where child_id = any($1::uuid[]) and (select count(*) from d_event) >= 0
        returning 1
     ),
     d_notice as (
       update app.notice set child_id = null
        where child_id = any($1::uuid[]) and (select count(*) from d_restrict) >= 0
        returning 1
     ),
     d_waiver as (
       delete from app.waiver_signature
        where child_id = any($1::uuid[]) and (select count(*) from d_notice) >= 0
        returning 1
     ),
     d_wait as (
       delete from app.waitlist_entry
        where child_id = any($1::uuid[]) and (select count(*) from d_waiver) >= 0
        returning 1
     ),
     d_mark as (
       delete from app.fee_mark
        where registration_id in (select id from app.season_registration where child_id = any($1::uuid[]))
          and (select count(*) from d_wait) >= 0
        returning 1
     ),
     d_card as (
       delete from app.card_payment
        where registration_id in (select id from app.season_registration where child_id = any($1::uuid[]))
          and (select count(*) from d_mark) >= 0
        returning 1
     ),
     d_reg as (
       delete from app.season_registration
        where child_id = any($1::uuid[]) and (select count(*) from d_card) >= 0
        returning 1
     ),
     d_invite_contact as (
       delete from app.guardian_invite_contact
        where invite_id in (select id from app.guardian_invite where child_id = any($1::uuid[]))
          and (select count(*) from d_reg) >= 0
        returning 1
     ),
     d_invite as (
       delete from app.guardian_invite
        where child_id = any($1::uuid[]) and (select count(*) from d_invite_contact) >= 0
        returning 1
     ),
     d_address as (
       delete from app.child_address
        where child_id = any($1::uuid[]) and (select count(*) from d_invite) >= 0
        returning 1
     ),
     d_contact as (
       delete from app.child_contact
        where child_id = any($1::uuid[]) and (select count(*) from d_address) >= 0
        returning 1
     ),
     d_health as (
       delete from app.child_health
        where child_id = any($1::uuid[]) and (select count(*) from d_contact) >= 0
        returning 1
     ),
     d_doctor as (
       delete from app.child_doctor
        where child_id = any($1::uuid[]) and (select count(*) from d_health) >= 0
        returning 1
     ),
     d_insurance as (
       delete from app.child_insurance
        where child_id = any($1::uuid[]) and (select count(*) from d_doctor) >= 0
        returning 1
     ),
     d_school as (
       delete from app.child_school
        where child_id = any($1::uuid[]) and (select count(*) from d_insurance) >= 0
        returning 1
     ),
     d_sensitive as (
       delete from app.child_sensitive
        where child_id = any($1::uuid[]) and (select count(*) from d_school) >= 0
        returning 1
     ),
     d_guard as (
       delete from app.guardianship
        where child_id = any($1::uuid[]) and (select count(*) from d_sensitive) >= 0
        returning 1
     ),
     d_child as (
       delete from app.child
        where id = any($1::uuid[]) and (select count(*) from d_guard) >= 0
        returning 1
     )
     select count(*) from d_child`,
    [childIds],
  );
}

export async function deleteRecordedIds(
  h: Harness,
  stack: StackEnv,
  ids: RecordedIds,
): Promise<void> {
  assertLocalOnly(stack);
  const orgIds = ids.orgIds;
  const adultIds = [...new Set([...ids.adultIds, ...PINNED_AUTH_USER_IDS])];
  const childIds = ids.childIds;

  if (orgIds.length > 0) {
    const present = await h.sql<{ id: string }>(
      `select id from app.organization where id = any($1::uuid[])`,
      [orgIds],
    );
    const presentIds = present.map((row) => row.id);
    if (presentIds.length > 0) {
      const orgDeletes = [
        `delete from app.chat_viewer
          where team_id in (select id from app.team where organization_id = any($2::uuid[]))`,
        `delete from app.chat_room_state where organization_id = any($2::uuid[])`,
        `delete from app.chat_mention where organization_id = any($2::uuid[])`,
        `delete from app.chat_reaction where organization_id = any($2::uuid[])`,
        `delete from app.chat_report where organization_id = any($2::uuid[])`,
        `delete from app.chat_post_history where organization_id = any($2::uuid[])`,
        `delete from app.chat_post where organization_id = any($2::uuid[])`,
        `delete from app.chat_room where organization_id = any($2::uuid[])`,
        `delete from app.team_event where organization_id = any($2::uuid[])`,
        `delete from app.team_spot where organization_id = any($2::uuid[])`,
        `update app.team_assignment
            set status = 'ended',
                ended_at = now(),
                ended_reason = 'removed',
                ended_by_adult_id = adult_id
          where organization_id = any($2::uuid[])
            and status <> 'ended'`,
        `delete from app.team_assignment where organization_id = any($2::uuid[])`,
        `delete from app.waiver_signature where organization_id = any($2::uuid[])`,
        `delete from app.fee_mark where organization_id = any($2::uuid[])`,
        `delete from app.card_payment where organization_id = any($2::uuid[])`,
        `delete from app.season_registration where organization_id = any($2::uuid[])`,
        `delete from app.waitlist_entry where organization_id = any($2::uuid[])`,
        `delete from app.registration_window where organization_id = any($2::uuid[])`,
        `delete from app.season_waiver where organization_id = any($2::uuid[])`,
        `delete from app.season_questions where organization_id = any($2::uuid[])`,
        `delete from app.season_fee where organization_id = any($2::uuid[])`,
        `delete from app.season_waitlist where organization_id = any($2::uuid[])`,
        `delete from app.team where organization_id = any($2::uuid[])`,
        `delete from app.division where organization_id = any($2::uuid[])`,
        `update app.season set copied_from_season_id = null where organization_id = any($2::uuid[])`,
        `delete from app.season where organization_id = any($2::uuid[])`,
        `delete from app.notice where organization_id = any($2::uuid[])`,
        `update app.membership set source_invite_id = null where organization_id = any($2::uuid[])`,
        `delete from app.admin_invite_contact where organization_id = any($2::uuid[])`,
        `delete from app.admin_invite where organization_id = any($2::uuid[])`,
        `delete from app.membership where organization_id = any($2::uuid[])`,
        `delete from app.org_listing where organization_id = any($2::uuid[])`,
        `delete from app.org_branding where organization_id = any($2::uuid[])`,
        `delete from app.org_stripe_account where organization_id = any($2::uuid[])`,
        `delete from app.waiver_file where organization_id = any($2::uuid[])`,
        `delete from app.address_restriction where organization_id = any($2::uuid[])`,
        `delete from app.organization where id = any($2::uuid[])`,
      ];
      for (const statement of orgDeletes) {
        await auditedSql(h, statement, [presentIds], presentIds);
      }
    }
  }

  await deleteRecordedChildren(h, childIds);

  if (adultIds.length > 0) {
    const adultDeletes = [
      `delete from app.notice where recipient_adult_id = any($2::uuid[])`,
      `delete from app.terms_acceptance where adult_id = any($2::uuid[])`,
      `delete from app.adult_private where adult_id = any($2::uuid[])`,
      `delete from app.push_registration where adult_id = any($2::uuid[])`,
      `delete from app.consent_event where adult_id = any($2::uuid[])`,
      `delete from app.guardianship where adult_id = any($2::uuid[])`,
      `delete from app.adult where id = any($2::uuid[])`,
    ];
    for (const statement of adultDeletes) {
      await auditedSql(h, statement, [adultIds], []);
    }
    await h.sql(`delete from auth.sessions where user_id = any($1::uuid[])`, [adultIds]);
    await h.sql(`delete from auth.refresh_tokens where user_id = any($1::text[])`, [adultIds]);
    await h.sql(`delete from auth.identities where user_id = any($1::uuid[])`, [adultIds]);
    await h.sql(`delete from auth.users where id = any($1::uuid[])`, [adultIds]);
  }

  if (existsSync(IDS_PATH)) unlinkSync(IDS_PATH);
}

async function saveChildDetails(
  parent: { call: HarnessAdultCall },
  childId: string,
): Promise<void> {
  const r = await parent.call("PUT", `/v1/children/${childId}/details`, {
    items: {
      address: {
        version: null,
        value: {
          line1: "12 Oakridge Lane",
          line2: null,
          city: "Oakridge",
          state: "TX",
          zip: "78006",
        },
      },
      contact_1: {
        version: null,
        value: { name: "Morgan Hale", relationship: "Aunt", phone: "+14155552671" },
      },
      health: { version: null, value: { nothing: true, note: null } },
    },
  });
  if (r.status !== 200) throw new Error(`save details answered ${r.status}`);
}

type HarnessAdultCall = (
  method: string,
  path: string,
  json?: unknown,
) => Promise<{ status: number; body: unknown }>;

async function registrationCode(
  admin: { get: <T>(path: string) => Promise<{ status: number; body: T }> },
  orgId: string,
  seasonId: string,
): Promise<string> {
  const season = await admin.get<{ registration: { link: string | null } | null }>(
    `/v1/admin/orgs/${orgId}/seasons/${seasonId}`,
  );
  const link = season.body.registration?.link ?? "";
  const match = /r#c=([A-Za-z0-9_-]{22})$/.exec(link);
  if (!match?.[1]) throw new Error("season registration link has no code");
  return match[1];
}

async function registerChild(
  parent: {
    post: <T>(path: string, json?: unknown) => Promise<{ status: number; body: T }>;
  },
  code: string,
  childId: string,
  divisionId: string | null,
): Promise<string> {
  const id = randomUUID();
  const r = await parent.post<{ registrationId: string }>("/v1/registrations", {
    id,
    code,
    childId,
    grade: "3",
    divisionId,
    sharingWordingVersion: "registration.sharing.v2",
  });
  if (r.status !== 201) {
    throw new Error(`register answered ${r.status} ${JSON.stringify(r.body)}`);
  }
  return r.body.registrationId;
}

async function registrationVersion(
  admin: { get: <T>(path: string) => Promise<{ status: number; body: T }> },
  orgId: string,
  seasonId: string,
  registrationId: string,
): Promise<number> {
  const r = await admin.get<{ version: number }>(
    `/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations/${registrationId}`,
  );
  if (r.status !== 200) throw new Error(`registration detail answered ${r.status}`);
  return r.body.version;
}

export async function createOverviewFixture(h: Harness): Promise<OverviewFixture> {
  let ids = emptyIds();
  saveRecordedIds(ids);
  const suffix = randomUUID().slice(0, 8);
  const adminEmail = `alex.rivera.${suffix}@example.test`;
  const emptyEmail = `riley.chen.${suffix}@example.test`;
  const coachEmail = `casey.nguyen.${suffix}@example.test`;
  const parentEmail = `jordan.hale.${suffix}@example.test`;

  const orgId = await h.createOrg(null, "Oakridge Youth");
  ids = remember(ids, { orgIds: [orgId] });
  const admin = await h.firstAdmin(orgId, adminEmail, { first: "Alex", last: "Rivera" });
  ids = remember(ids, { adultIds: [admin.userId] });

  const season = await h.createSeason(admin, orgId, {
    name: "Fall 2027",
    startDate: "2027-08-03",
    endDate: "2027-11-14",
    ageAsOf: "2027-08-01",
  });
  const division = await h.addDivision(admin, orgId, season.id, {
    name: "3rd-4th",
    rangeFrom: 3,
    rangeTo: 4,
  });
  const navy = await h.addTeam(admin, orgId, season.id, division.id, "Oakridge Navy");
  await h.addTeam(admin, orgId, season.id, division.id, "Oakridge Gold");
  await h.addEventsAs(admin, orgId, season.id, navy.id, {
    kind: "practice",
    date: "2027-08-03",
    startTime: "18:00",
    endTime: "19:30",
    arriveTime: null,
    location: "Oakridge Field 1",
    notes: null,
    repeat: null,
  });
  await h.addEventsAs(admin, orgId, season.id, navy.id, {
    kind: "game",
    date: "2027-08-07",
    startTime: "10:00",
    endTime: "12:00",
    arriveTime: "09:15",
    location: "Oakridge Sports Complex",
    opponent: "Westlake",
    homeAway: "home",
    notes: null,
    repeat: null,
  });
  await h.addEventsAs(admin, orgId, season.id, navy.id, {
    kind: "practice",
    date: "2027-08-10",
    startTime: "18:00",
    endTime: "19:30",
    arriveTime: null,
    location: "Oakridge Field 1",
    notes: null,
    repeat: null,
  });

  const opened = await admin.post(
    `/v1/admin/orgs/${orgId}/seasons/${season.id}/registration/open`,
    {
      expectedVersion: null,
      closeDate: "2027-07-15",
    },
  );
  if (opened.status !== 200) throw new Error(`open registration answered ${opened.status}`);

  const fee = await admin.post(`/v1/admin/orgs/${orgId}/seasons/${season.id}/fees/amount`, {
    expectedVersion: null,
    amountCents: 10000,
  });
  if (fee.status !== 200) throw new Error(`set fee answered ${fee.status}`);

  const coach = await h.adult(coachEmail, { first: "Casey", last: "Nguyen" });
  ids = remember(ids, { adultIds: [coach.userId] });
  await h.addCoach(orgId, admin, coach, { teamId: navy.id, position: "head" });

  const parent = await h.adult(parentEmail, { first: "Jordan", last: "Hale" });
  ids = remember(ids, { adultIds: [parent.userId] });
  const code = await registrationCode(admin, orgId, season.id);
  const children = [
    { first: "Sam", last: "Hale", divisionId: division.id, team: true, paid: true },
    { first: "Riley", last: "Hale", divisionId: division.id, team: true, paid: true },
    { first: "Quinn", last: "Hale", divisionId: division.id, team: false, paid: false },
    { first: "Avery", last: "Hale", divisionId: null, team: false, paid: false },
  ] as const;

  for (const child of children) {
    const created = await h.createChild(
      parent,
      { first: child.first, last: child.last },
      "2018-04-02",
    );
    ids = remember(ids, { childIds: [created.id] });
    await saveChildDetails(parent, created.id);
    const registrationId = await registerChild(parent, code, created.id, child.divisionId);
    if (child.team) {
      const version = await registrationVersion(admin, orgId, season.id, registrationId);
      const placed = await admin.post(
        `/v1/admin/orgs/${orgId}/seasons/${season.id}/registrations/${registrationId}/team`,
        { expectedVersion: version, teamId: navy.id },
      );
      if (placed.status !== 200) throw new Error(`set team answered ${placed.status}`);
    }
    if (child.paid) {
      const marked = await admin.post(
        `/v1/admin/orgs/${orgId}/seasons/${season.id}/payments/${registrationId}/mark`,
        { method: "cash", note: null },
      );
      if (marked.status !== 200) throw new Error(`mark paid answered ${marked.status}`);
    }
  }

  const emptyOrgId = await h.createOrg(null, "Oakridge Youth");
  ids = remember(ids, { orgIds: [emptyOrgId] });
  const emptyAdmin = await h.firstAdmin(emptyOrgId, emptyEmail, {
    first: "Riley",
    last: "Chen",
  });
  ids = remember(ids, { adultIds: [emptyAdmin.userId] });

  return {
    orgId,
    emptyOrgId,
    seasonId: season.id,
    adminEmail,
    emptyEmail,
    coachEmail,
    orgIds: ids.orgIds,
    adultIds: ids.adultIds,
    childIds: ids.childIds,
  };
}
