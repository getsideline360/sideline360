import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { demoPdf } from "../../../e2e/runner/demo-pdf.ts";
import { Harness, type Persona, type StackEnv } from "../../../e2e/runner/harness.ts";
import { dobForAge } from "../../../e2e/runner/plans-009.ts";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const SHOTS = "/opt/cursor/artifacts/212/built";
const COUNTS = "/opt/cursor/artifacts/212/persona-counts.txt";
const PREFIX = "oakridge-";
const AGE_AS_OF = "2027-08-01";
const WAIVERS = [
  { kind: "concussion", title: "Concussion information", childSigns: true, amountCents: null },
  { kind: "liability", title: "Participation agreement", childSigns: true, amountCents: null },
  { kind: "photo", title: "Photo release", childSigns: false, amountCents: null },
  { kind: "equipment", title: "Equipment return", childSigns: false, amountCents: 25000 },
] as const;

type Fixture = {
  orgId: string;
  seasonId: string;
  adminEmail: string;
  coachEmail: string;
};

type FixtureIds = {
  orgIds: string[];
  seasonIds: string[];
  divisionIds: string[];
  teamIds: string[];
  registrationIds: string[];
  childIds: string[];
  adultIds: string[];
};

let fixture: Fixture | null = null;
let recorded: FixtureIds = emptyIds();

function emptyIds(): FixtureIds {
  return {
    orgIds: [],
    seasonIds: [],
    divisionIds: [],
    teamIds: [],
    registrationIds: [],
    childIds: [],
    adultIds: [],
  };
}

function remember(list: string[], id: string) {
  if (!list.includes(id)) list.push(id);
}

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
    cwd: "../..",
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

function assertLocalStack(stack: StackEnv) {
  if (!isLoopback(API_BASE)) throw new Error("API_BASE must be 127.0.0.1 or localhost");
  if (!isLoopback(MAILPIT)) throw new Error("MAILPIT must be 127.0.0.1 or localhost");
  if (!isLoopback(stack.dbUrl)) throw new Error("dbUrl must be 127.0.0.1 or localhost");
  if (!isLoopback(stack.apiUrl)) throw new Error("apiUrl must be 127.0.0.1 or localhost");
  if (!isLoopback(stack.mailpitUrl)) throw new Error("mailpitUrl must be 127.0.0.1 or localhost");
}

async function requireStack() {
  if (!isLoopback(API_BASE)) {
    test.skip(true, "sign-up screenshots run only when API_BASE is 127.0.0.1 or localhost");
  }
  if (!isLoopback(MAILPIT)) {
    test.skip(true, "sign-up screenshots run only when MAILPIT is 127.0.0.1 or localhost");
  }
  let stack: StackEnv;
  try {
    stack = localStack();
  } catch {
    test.skip(true, "local API and Mailpit must be running");
    return;
  }
  if (!isLoopback(stack.dbUrl)) {
    test.skip(true, "sign-up screenshots run only when dbUrl is 127.0.0.1 or localhost");
  }
  if (!isLoopback(stack.apiUrl)) {
    test.skip(true, "sign-up screenshots run only when apiUrl is 127.0.0.1 or localhost");
  }
  if (!isLoopback(stack.mailpitUrl)) {
    test.skip(true, "sign-up screenshots run only when mailpitUrl is 127.0.0.1 or localhost");
  }
  try {
    const health = await fetch(`${API_BASE}/healthz`);
    const mail = await fetch(`${MAILPIT}/api/v1/messages?limit=1`);
    test.skip(!health.ok || !mail.ok, "local API and Mailpit must be running");
  } catch {
    test.skip(true, "local API and Mailpit must be running");
  }
}

function assertUuids(ids: string[]) {
  for (const id of ids) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error("fixture id is not a uuid");
    }
  }
}

async function withHarness<T>(fn: (harness: Harness, stack: StackEnv) => Promise<T>): Promise<T> {
  const stack = localStack();
  assertLocalStack(stack);
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    return await fn(harness, stack);
  } finally {
    await harness.close();
  }
}

async function personaCounts(harness: Harness): Promise<string> {
  const rows = await harness.sql<{
    total: string;
    seed: string;
    fixture: string;
    other_test: string;
  }>(
    `select
       count(*)::text as total,
       count(*) filter (where email like '%@example.com')::text as seed,
       count(*) filter (where email like $1)::text as fixture,
       count(*) filter (where email like '%@example.test' and email not like $1)::text as other_test
     from auth.users`,
    [`${PREFIX}%@example.test`],
  );
  const row = rows[0];
  return `total=${row?.total ?? "0"} seed_example_com=${row?.seed ?? "0"} oakridge=${row?.fixture ?? "0"} other_example_test=${row?.other_test ?? "0"}`;
}

async function writeCounts(label: string) {
  await withHarness(async (harness) => {
    mkdirSync("/opt/cursor/artifacts/212", { recursive: true });
    const line = `${label} ${await personaCounts(harness)}\n`;
    writeFileSync(COUNTS, line, { flag: "a" });
  });
}

async function idsIn(harness: Harness, sql: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  assertUuids(ids);
  const rows = await harness.sql<{ id: string }>(sql, [ids]);
  return rows.map((row) => row.id);
}

async function del(harness: Harness, sql: string, ids: string[]) {
  if (ids.length === 0) return;
  assertUuids(ids);
  // require_entry looks for an audit row in this transaction. Keep triggers on and leave existing audit rows.
  await harness.sql(
    `with marker as (
       insert into audit.entry (actor_kind, actor_display_name, action)
       values ('system', 'Oakridge fixture cleanup', 'account.abandoned_signups_deleted')
       returning id
     )
     ${sql}`,
    [ids],
  );
}

async function collectPrefixIds(harness: Harness): Promise<FixtureIds> {
  const orgs = await harness.sql<{ id: string }>(
    `select distinct organization_id as id from (
       select m.organization_id
         from app.membership m
         join auth.users u on u.id = m.adult_id
        where u.email like $1
       union
       select c.organization_id
         from app.admin_invite_contact c
        where c.contact_kind = 'email' and c.contact_value like $1
     ) clubs`,
    [`${PREFIX}%@example.test`],
  );
  const orgIds = orgs.map((row) => row.id);
  const seasonIds = await idsIn(
    harness,
    "select id from app.season where organization_id = any($1::uuid[])",
    orgIds,
  );
  const divisionIds = await idsIn(
    harness,
    "select id from app.division where season_id = any($1::uuid[])",
    seasonIds,
  );
  const teamIds = await idsIn(
    harness,
    "select id from app.team where season_id = any($1::uuid[])",
    seasonIds,
  );
  const registrationIds = await idsIn(
    harness,
    "select id from app.season_registration where organization_id = any($1::uuid[])",
    orgIds,
  );
  const childRows = await harness.sql<{ id: string }>(
    `select distinct g.child_id as id
       from app.guardianship g
       join auth.users u on u.id = g.adult_id
      where u.email like $1`,
    [`${PREFIX}%@example.test`],
  );
  const adultRows = await harness.sql<{ id: string }>(
    "select id from auth.users where email like $1",
    [`${PREFIX}%@example.test`],
  );
  return {
    orgIds,
    seasonIds,
    divisionIds,
    teamIds,
    registrationIds,
    childIds: childRows.map((row) => row.id),
    adultIds: adultRows.map((row) => row.id),
  };
}

async function deleteRecorded(harness: Harness, ids: FixtureIds) {
  assertLocalStack(localStack());
  const signed = await idsIn(
    harness,
    "select distinct registration_id as id from app.waiver_signature where registration_id = any($1::uuid[])",
    ids.registrationIds,
  );
  const unsignedRegs = ids.registrationIds.filter((id) => !signed.includes(id));
  await del(
    harness,
    "delete from app.fee_mark where registration_id = any($1::uuid[])",
    unsignedRegs,
  );
  await del(
    harness,
    "delete from app.card_payment where registration_id = any($1::uuid[])",
    unsignedRegs,
  );
  await del(
    harness,
    "delete from app.team_spot where registration_id = any($1::uuid[])",
    unsignedRegs,
  );
  await del(
    harness,
    "delete from app.registration_answers where registration_id = any($1::uuid[])",
    unsignedRegs,
  );
  await del(
    harness,
    "delete from app.waitlist_entry where registration_id = any($1::uuid[])",
    unsignedRegs,
  );
  await del(
    harness,
    "delete from app.emergency_copy where registration_id = any($1::uuid[])",
    unsignedRegs,
  );
  await del(
    harness,
    "delete from app.season_registration where id = any($1::uuid[])",
    unsignedRegs,
  );

  // Children stay while a guardianship exists, and a guardianship cannot end while the child exists.
  // Signed registrations stay because waiver signatures are append-only. Leave those rows, and leave audit.
  const remainingRegs = await idsIn(
    harness,
    "select id from app.season_registration where id = any($1::uuid[])",
    ids.registrationIds,
  );

  if (remainingRegs.length === 0) {
    await del(
      harness,
      "delete from app.team_assignment where team_id = any($1::uuid[])",
      ids.teamIds,
    );
    await del(harness, "delete from app.team where id = any($1::uuid[])", ids.teamIds);
    await del(harness, "delete from app.division where id = any($1::uuid[])", ids.divisionIds);
    await del(
      harness,
      "delete from app.season_waiver where season_id = any($1::uuid[])",
      ids.seasonIds,
    );
    await del(
      harness,
      "delete from app.season_questions where season_id = any($1::uuid[])",
      ids.seasonIds,
    );
    await del(
      harness,
      "delete from app.season_fee where season_id = any($1::uuid[])",
      ids.seasonIds,
    );
    await del(
      harness,
      "delete from app.season_waitlist where season_id = any($1::uuid[])",
      ids.seasonIds,
    );
    await del(
      harness,
      "delete from app.registration_window where season_id = any($1::uuid[])",
      ids.seasonIds,
    );
    await del(
      harness,
      "update app.season set copied_from_season_id = null where copied_from_season_id = any($1::uuid[])",
      ids.seasonIds,
    );
    await del(harness, "delete from app.season where id = any($1::uuid[])", ids.seasonIds);
  }
}

async function sweepPrefixClubs() {
  await withHarness(async (harness) => {
    assertLocalStack(localStack());
    if (await reusableFixture(harness)) return;
    const ids = await collectPrefixIds(harness);
    await deleteRecorded(harness, ids);
  });
}

async function reusableFixture(harness: Harness): Promise<Fixture | null> {
  const rows = await harness.sql<{
    org_id: string;
    season_id: string;
    admin_email: string;
    coach_email: string | null;
  }>(
    `select o.id as org_id, s.id as season_id, admin.email as admin_email, coach.email as coach_email
       from app.organization o
       join app.season s on s.organization_id = o.id
       join app.membership am on am.organization_id = o.id and am.role = 'org_admin' and am.status = 'active'
       join auth.users admin on admin.id = am.adult_id
       left join app.membership cm on cm.organization_id = o.id and cm.role = 'coach' and cm.status = 'active'
       left join auth.users coach on coach.id = cm.adult_id
      where o.name = 'Oakridge Youth'
        and admin.email like $1
        and exists (select 1 from app.division d where d.season_id = s.id)
        and exists (
          select 1 from app.season_registration r
          join app.child c on c.id = r.child_id
          where r.season_id = s.id and c.first_name = 'Alex' and c.last_name = 'Rivera'
        )
      order by s.created_at desc
      limit 1`,
    [`${PREFIX}admin-%@example.test`],
  );
  const row = rows[0];
  if (!row?.coach_email) return null;
  return {
    orgId: row.org_id,
    seasonId: row.season_id,
    adminEmail: row.admin_email,
    coachEmail: row.coach_email,
  };
}

async function mailFor(email: string): Promise<{ ID: string }[]> {
  const list = (await fetch(`${MAILPIT}/api/v1/messages?limit=200`).then((r) => r.json())) as {
    messages?: { ID: string; To: { Address: string }[] }[];
  };
  return (list.messages ?? []).filter((m) =>
    m.To.some((t) => t.Address.toLowerCase() === email.toLowerCase()),
  );
}

async function latestCode(email: string, previousId: string | null): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const mine = await mailFor(email);
    const newest = mine[0]?.ID ?? null;
    if (newest && newest !== previousId) {
      const body = (await fetch(`${MAILPIT}/api/v1/message/${newest}`).then((r) => r.json())) as {
        HTML?: string;
        Text?: string;
      };
      const text = `${body.Text ?? ""} ${body.HTML ?? ""}`;
      const match = text.match(/\b(\d{6})\b/);
      if (match?.[1]) return match[1];
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("sign-in code did not arrive");
}

async function signIn(page: Page, email: string) {
  if (!page.url().includes("/sign-in")) {
    await page.goto("/sign-in");
  }
  await page.getByLabel("Email").fill(email);
  const send = page.getByRole("button", { name: /email|code|send/i });
  const codeField = page.getByLabel(/code/i);
  const deadline = Date.now() + 75_000;
  let previousId = (await mailFor(email))[0]?.ID ?? null;
  while (Date.now() < deadline) {
    await send.click();
    try {
      await codeField.waitFor({ state: "visible", timeout: 3_000 });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 5_000));
      previousId = (await mailFor(email))[0]?.ID ?? previousId;
    }
  }
  await expect(codeField).toBeVisible();
  const code = await latestCode(email, previousId);
  await codeField.fill(code);
  await page.getByRole("button", { name: /sign in|continue|verify/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
  await expect(page.getByRole("heading", { name: "Could not load this page" })).toHaveCount(0);
}

async function shot(page: Page, name: string) {
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

async function saveFamily(parent: Persona, childId: string, questionsVersion: number) {
  const items = {
    address: {
      version: null,
      value: {
        line1: "18 Example Ridge Road",
        line2: null,
        city: "Oakridge",
        state: "TX",
        zip: "78000",
      },
    },
    contact_1: {
      version: null,
      value: { name: "Riley Hale", relationship: "Aunt", phone: "+14155550141" },
    },
    health: {
      version: null,
      value: { nothing: false, note: "Peanut allergy. Carries medicine in the bag." },
    },
    insurance: {
      version: null,
      value: { company: "Example Health", policyNumber: "POL-1001" },
    },
    school: {
      version: null,
      value: { school: "Oakridge Elementary", district: "Oakridge ISD" },
    },
  };
  const saved = await parent.call<{ items: Record<string, { version: number } | null> }>(
    "PUT",
    `/v1/children/${childId}/details`,
    { items },
  );
  check(saved.status === 200, `save details answered ${saved.status}`);
  const seen = Object.fromEntries(
    ["address", "contact_1", "health", "insurance", "school"].map((key) => [
      key,
      saved.body.items[key]?.version ?? null,
    ]),
  );
  if (!seen.address || !seen.contact_1 || !seen.health || !seen.insurance || !seen.school) {
    throw new Error("saved details are missing a version");
  }
  return {
    questionsVersion,
    seen,
    addressWithheld: false,
    answers: { jersey: "ym" },
  };
}

async function addWaivers(admin: Persona, orgId: string, seasonId: string) {
  const base = `/v1/admin/orgs/${orgId}`;
  for (const waiver of WAIVERS) {
    const pdf = demoPdf(waiver.title, [
      "DEMO ONLY. This is not a real waiver and has no legal effect.",
      "Oakridge Youth, Fall 2027.",
    ]);
    const res = await fetch(`${API_BASE}${base}/waiver-files`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${admin.token}`,
        "Content-Type": "application/pdf",
        "X-File-Name": encodeURIComponent(`${waiver.title}.pdf`),
      },
      body: pdf as Uint8Array<ArrayBuffer>,
    });
    check(res.status === 201, `waiver upload answered ${res.status}`);
    const { fileId } = (await res.json()) as { fileId: string };
    const set = await admin.call("PUT", `${base}/seasons/${seasonId}/waivers/${waiver.kind}`, {
      expectedVersion: 0,
      fileId,
      childSigns: waiver.childSigns,
      amountCents: waiver.amountCents,
    });
    check(set.status === 200, `set waiver answered ${set.status}`);
  }
}

async function signWaivers(parent: Persona, code: string, typedName: string) {
  type Paper = { kind: string; fileId: string; childSigns: boolean; amountCents: number | null };
  const page = await parent.post<{ waivers: Paper[] }>("/v1/registration-links/lookup", { code });
  check(page.status === 200, `link lookup answered ${page.status}`);
  const papers = [];
  for (const { kind, fileId, childSigns, amountCents } of page.body.waivers) {
    const opened = await parent.post("/v1/registration-links/waiver", { code, fileId });
    check(opened.status === 200, `opening a waiver answered ${opened.status}`);
    const signed = kind !== "photo";
    papers.push({
      kind,
      fileId,
      childAsked: childSigns,
      amountCents,
      answer: signed ? "signed" : "declined",
      typedName: signed ? typedName : null,
      childTypedName: null,
      childTooYoung: signed && childSigns,
    });
  }
  return { wordingVersion: "waiver.sign.v1", papers };
}

async function createFixture(): Promise<Fixture> {
  const stack = localStack();
  assertLocalStack(stack);
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    const existing = await reusableFixture(harness);
    if (existing) {
      fixture = existing;
      recorded = await collectPrefixIds(harness);
      return existing;
    }
    recorded = emptyIds();
    const orgId = await harness.createOrg(null, "Oakridge Youth");
    remember(recorded.orgIds, orgId);
    const adminEmail = `oakridge-admin-${randomUUID()}@example.test`;
    const admin = await harness.firstAdmin(orgId, adminEmail, { first: "Jordan", last: "Hale" });
    remember(recorded.adultIds, admin.userId);
    const season = await harness.createSeason(admin, orgId, {
      name: "Fall 2027",
      sport: "tackle_football",
      startDate: "2027-08-03",
      endDate: "2027-11-14",
      ageAsOf: AGE_AS_OF,
    });
    remember(recorded.seasonIds, season.id);
    fixture = { orgId, seasonId: season.id, adminEmail, coachEmail: "" };
    const k2 = await harness.addDivision(admin, orgId, season.id, {
      name: "K–2nd",
      rangeFrom: 0,
      rangeTo: 2,
    });
    remember(recorded.divisionIds, k2.id);
    const mid = await harness.addDivision(admin, orgId, season.id, {
      name: "3rd–4th",
      rangeFrom: 3,
      rangeTo: 4,
    });
    remember(recorded.divisionIds, mid.id);
    const fifth = await harness.addDivision(admin, orgId, season.id, {
      name: "5th",
      rangeFrom: 5,
      rangeTo: 5,
    });
    remember(recorded.divisionIds, fifth.id);
    const hawks = await harness.addTeam(admin, orgId, season.id, mid.id, "Oakridge Hawks");
    remember(recorded.teamIds, hawks.id);
    const kites = await harness.addTeam(admin, orgId, season.id, k2.id, "Oakridge Kites");
    remember(recorded.teamIds, kites.id);
    const falcons = await harness.addTeam(admin, orgId, season.id, fifth.id, "Oakridge Falcons");
    remember(recorded.teamIds, falcons.id);

    const base = `/v1/admin/orgs/${orgId}`;
    const fee = await admin.post(`${base}/seasons/${season.id}/fees/amount`, {
      expectedVersion: null,
      amountCents: 15000,
    });
    check(fee.status === 200, `set fee answered ${fee.status}`);
    const asked = await admin.call("PUT", `${base}/seasons/${season.id}/questions`, {
      expectedVersion: 0,
      items: ["school", "insurance", "jersey"],
    });
    check(asked.status === 200, `set questions answered ${asked.status}`);
    const questions = await admin.get<{ version: number }>(
      `${base}/seasons/${season.id}/questions`,
    );
    check(questions.status === 200, `questions read answered ${questions.status}`);

    const opened = await admin.post<{ registration: { link: string } }>(
      `${base}/seasons/${season.id}/registration/open`,
      { expectedVersion: null, closeDate: "2027-11-01" },
    );
    check(opened.status === 200, `open registration answered ${opened.status}`);
    const code = /r#c=([A-Za-z0-9_-]{22})$/.exec(opened.body.registration.link)?.[1];
    check(Boolean(code), "the registration link carries a code");

    const enrol = async (input: {
      parentFirst: string;
      parentLast: string;
      childFirst: string;
      childLast: string;
      age: number;
      grade: string;
      divisionId: string | null;
      teamId?: string;
      paid?: boolean;
      details?: boolean;
      signs?: boolean;
    }) => {
      const parent = await harness.adult(
        `oakridge-${input.childFirst.toLowerCase()}-${randomUUID()}@example.test`,
        { first: input.parentFirst, last: input.parentLast },
      );
      remember(recorded.adultIds, parent.userId);
      const child = await harness.createChild(
        parent,
        { first: input.childFirst, last: input.childLast },
        dobForAge(AGE_AS_OF, input.age),
      );
      remember(recorded.childIds, child.id);
      const details = input.details
        ? await saveFamily(parent, child.id, questions.body.version)
        : undefined;
      const signatures = input.signs
        ? await signWaivers(parent, code as string, `${input.parentFirst} ${input.parentLast}`)
        : undefined;
      const registrationId = randomUUID();
      const registered = await parent.post<{ registrationId?: string; code?: string }>(
        "/v1/registrations",
        {
          id: registrationId,
          code,
          childId: child.id,
          grade: input.grade,
          divisionId: input.divisionId,
          ...(details
            ? { sharingWordingVersion: "registration.sharing.v3", details }
            : { sharingWordingVersion: "registration.sharing.v2" }),
          ...(signatures ? { signatures } : {}),
        },
      );
      check(
        registered.status === 201,
        `register answered ${registered.status} ${JSON.stringify(registered.body)}`,
      );
      remember(recorded.registrationIds, registrationId);
      if (input.teamId) {
        const detail = await admin.get<{ version: number }>(
          `${base}/seasons/${season.id}/registrations/${registrationId}`,
        );
        check(detail.status === 200, `registration read answered ${detail.status}`);
        const placed = await admin.post(
          `${base}/seasons/${season.id}/registrations/${registrationId}/team`,
          { expectedVersion: detail.body.version, teamId: input.teamId },
        );
        check(placed.status === 200, `put on team answered ${placed.status}`);
      }
      if (input.paid) {
        const marked = await admin.post(
          `${base}/seasons/${season.id}/payments/${registrationId}/mark`,
          { method: "cash", note: null },
        );
        check(marked.status === 200, `mark paid answered ${marked.status}`);
      }
      return registrationId;
    };

    await enrol({
      parentFirst: "Morgan",
      parentLast: "Ellis",
      childFirst: "Morgan",
      childLast: "Ellis",
      age: 8,
      grade: "3",
      divisionId: mid.id,
      details: true,
    });
    await enrol({
      parentFirst: "Casey",
      parentLast: "Nguyen",
      childFirst: "Casey",
      childLast: "Nguyen",
      age: 9,
      grade: "4",
      divisionId: mid.id,
      paid: true,
    });
    await enrol({
      parentFirst: "Taylor",
      parentLast: "Kim",
      childFirst: "Taylor",
      childLast: "Kim",
      age: 8,
      grade: "3",
      divisionId: null,
    });

    await addWaivers(admin, orgId, season.id);

    await enrol({
      parentFirst: "Sam",
      parentLast: "Rivera",
      childFirst: "Alex",
      childLast: "Rivera",
      age: 8,
      grade: "3",
      divisionId: mid.id,
      teamId: hawks.id,
      paid: true,
      details: true,
      signs: true,
    });
    await enrol({
      parentFirst: "Riley",
      parentLast: "Patel",
      childFirst: "Riley",
      childLast: "Patel",
      age: 8,
      grade: "3",
      divisionId: mid.id,
      signs: true,
    });
    await enrol({
      parentFirst: "Quinn",
      parentLast: "Brooks",
      childFirst: "Quinn",
      childLast: "Brooks",
      age: 6,
      grade: "1",
      divisionId: k2.id,
      paid: true,
      signs: true,
    });
    await enrol({
      parentFirst: "Avery",
      parentLast: "Shah",
      childFirst: "Avery",
      childLast: "Shah",
      age: 10,
      grade: "5",
      divisionId: fifth.id,
      paid: true,
      signs: true,
    });
    await enrol({
      parentFirst: "Jamie",
      parentLast: "Cole",
      childFirst: "Jamie",
      childLast: "Cole",
      age: 9,
      grade: "4",
      divisionId: mid.id,
      paid: true,
      signs: true,
    });

    const coachEmail = `oakridge-coach-${randomUUID()}@example.test`;
    const coach = await harness.adult(coachEmail, { first: "Pat", last: "Nguyen" });
    remember(recorded.adultIds, coach.userId);
    await harness.addCoach(orgId, admin, coach, { teamId: hawks.id, position: "head" });

    fixture = { orgId, seasonId: season.id, adminEmail, coachEmail };
    return fixture;
  } finally {
    await harness.close();
  }
}

async function cleanupFixture() {
  await withHarness(async (harness) => {
    assertLocalStack(localStack());
    const ids =
      recorded.orgIds.length > 0 || recorded.adultIds.length > 0
        ? recorded
        : await collectPrefixIds(harness);
    await deleteRecorded(harness, ids);
  });
  fixture = null;
}

test.beforeAll(async () => {
  try {
    localStack();
  } catch {
    return;
  }
  mkdirSync("/opt/cursor/artifacts/212", { recursive: true });
  writeFileSync(COUNTS, "");
  await writeCounts("before");
  await sweepPrefixClubs();
  await writeCounts("after-sweep");
});

test.beforeEach(async () => {
  await requireStack();
});

test.afterAll(async () => {
  const complete = await withHarness((harness) => reusableFixture(harness));
  if (!complete) await cleanupFixture();
  await writeCounts("after");
});

test("Oakridge Youth screenshots for the sign-ups screens", async ({ page }) => {
  test.setTimeout(240_000);
  const club = await createFixture();
  await signIn(page, club.adminEmail);
  await expect(page.getByText("Oakridge Youth").first()).toBeVisible();
  await page.getByRole("link", { name: "Registrations", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign-ups/i }).first()).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "hub-1440");
  await page
    .getByRole("button", { name: /More actions for/ })
    .first()
    .click();
  await expect(page.getByRole("menuitem", { name: "View sign-ups" })).toBeVisible();
  await shot(page, "hub-menu-1440");
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  await expect(page.getByRole("heading", { name: /Delete / })).toBeVisible();
  await shot(page, "hub-delete-1440");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.setViewportSize({ width: 1024, height: 900 });
  await shot(page, "hub-1024");
  await page.setViewportSize({ width: 768, height: 900 });
  await shot(page, "hub-768");
  await page.setViewportSize({ width: 1440, height: 900 });

  await page
    .getByRole("link", { name: /sign-ups/i })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Athlete" })).toBeVisible();
  await expect(page.getByText("Alex Rivera")).toBeVisible();
  await shot(page, "signups-1440");
  await page.setViewportSize({ width: 1024, height: 900 });
  await shot(page, "signups-1024");
  await page.setViewportSize({ width: 768, height: 900 });
  await shot(page, "signups-768");
  await page.setViewportSize({ width: 1440, height: 900 });

  await page
    .context()
    .addCookies([{ name: "sm-web-mode", value: "dark", url: "http://127.0.0.1:3010" }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Athlete" })).toBeVisible();
  await shot(page, "signups-dark-1440");
  await page.getByRole("button", { name: "View" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Loading sign-up")).toHaveCount(0);
  await shot(page, "drawer-dark-1440");
  await page.getByRole("button", { name: "Close" }).first().click();
  await page.getByRole("link", { name: "Registrations", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign-ups/i }).first()).toBeVisible();
  await shot(page, "hub-dark-1440");
  await page
    .context()
    .addCookies([{ name: "sm-web-mode", value: "light", url: "http://127.0.0.1:3010" }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.goto(`/orgs/${club.orgId}/registrations/${club.seasonId}/signups`);
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await page.locator("button.signupathlete", { hasText: "Alex Rivera" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Loading sign-up")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open private details" })).toBeVisible();
  await page.getByRole("button", { name: "Open private details" }).scrollIntoViewIfNeeded();
  await shot(page, "drawer-1440");
  await page.setViewportSize({ width: 1024, height: 900 });
  await shot(page, "drawer-1024");
  await page.setViewportSize({ width: 768, height: 900 });
  await shot(page, "drawer-768");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Open private details" }).click();
  await expect(page.getByText("Address", { exact: true })).toBeVisible();
  await expect(page.getByText("Health", { exact: true })).toBeVisible();
  await expect(page.getByText("Insurance", { exact: true })).toBeVisible();
  await page.getByText("Insurance", { exact: true }).scrollIntoViewIfNeeded();
  await shot(page, "private-open-1440");
  await page.getByRole("button", { name: "Close" }).first().click();

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signIn(page, club.coachEmail);
  await expect(page).toHaveURL(/\/denied/);
  await shot(page, "denied-1440");
});
