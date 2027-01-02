import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { Harness, type StackEnv } from "../../../e2e/runner/harness.ts";
import { WAIVER_UPLOAD_ENABLED } from "../src/lib/waiver-upload-flag.ts";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COADMIN_EMAIL = process.env.PORTAL_E2E_COADMIN_EMAIL ?? "marcus.reyes@example.com";
const LEAGUE_EMAIL = process.env.PORTAL_E2E_LEAGUE_EMAIL ?? "carla.mendez@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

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

async function requireStack() {
  if (!isLoopback(API_BASE)) {
    test.skip(true, "registration setup e2e runs only when API_BASE is 127.0.0.1 or localhost");
  }
  if (!isLoopback(MAILPIT)) {
    test.skip(true, "registration setup e2e runs only when Mailpit is 127.0.0.1 or localhost");
  }
  let stack: StackEnv;
  try {
    stack = localStack();
  } catch {
    test.skip(true, "local API and Mailpit must be running");
    return;
  }
  if (!isLoopback(stack.dbUrl)) {
    test.skip(true, "registration setup e2e runs only when the DB host is 127.0.0.1 or localhost");
  }
  if (!isLoopback(stack.apiUrl)) {
    test.skip(true, "registration setup e2e runs only when stack.apiUrl is 127.0.0.1 or localhost");
  }
  if (!isLoopback(stack.mailpitUrl) || !isLoopback(MAILPIT)) {
    test.skip(true, "registration setup e2e runs only when Mailpit is 127.0.0.1 or localhost");
  }
  try {
    const health = await fetch(`${API_BASE}/healthz`);
    const mail = await fetch(`${MAILPIT}/api/v1/messages?limit=1`);
    test.skip(!health.ok || !mail.ok, "local API and Mailpit must be running");
  } catch {
    test.skip(true, "local API and Mailpit must be running");
  }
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
}

async function accessToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const raw = localStorage.getItem(key);
      if (!raw?.includes("access_token")) continue;
      try {
        const parsed = JSON.parse(raw) as { access_token?: string };
        if (parsed.access_token) return parsed.access_token;
      } catch {
        // Session storage is not always JSON at the top level.
      }
    }
    return null;
  });
  if (!token) throw new Error("no access token after sign-in");
  return token;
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

type ClubBFixture = {
  seasonId: string;
  adminEmail: string;
};

let clubBFixture: ClubBFixture | null = null;
let clubASeasonId: string | null = null;
let clubASeasonName: string | null = null;
let extraRegistrationIds: string[] = [];
let extraChildIds: string[] = [];

async function withHarness<T>(fn: (harness: Harness) => Promise<T>): Promise<T> {
  const stack = localStack();
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    return await fn(harness);
  } finally {
    await harness.close();
  }
}

const CLUB_B_EMAIL =
  /^club-b-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example\.test$/;

function assertUuid(id: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("fixture id is not a uuid");
  return id;
}

async function audited(
  harness: Harness,
  action: string,
  text: string,
  params: unknown[] = [],
): Promise<void> {
  await harness.sql(
    `with logged as (
       insert into audit.entry (actor_kind, action)
       values ('operator', $1)
       returning id
     )
     ${text}`,
    [action, ...params],
  );
}

async function fixtureClubIds(harness: Harness): Promise<{ clubA: string; clubB: string }> {
  const clubA = await harness.sql<{ id: string }>(
    `select m.organization_id as id
       from app.membership m
       join auth.users u on u.id = m.adult_id
      where u.email = $1 and m.status = 'active' and m.role = 'org_admin'`,
    [ADMIN_EMAIL],
  );
  const clubB = await harness.sql<{ id: string }>(
    "select id from app.organization where name = $1",
    ["Comfort Cougars Youth Football"],
  );
  if (!clubA[0]?.id || !clubB[0]?.id) throw new Error("fixture clubs were not found");
  return { clubA: clubA[0].id, clubB: clubB[0].id };
}

async function deleteFixtureSeasons(harness: Harness, seasonIds: string[]): Promise<void> {
  const ids = [...new Set(seasonIds.map(assertUuid))];
  if (ids.length === 0) return;
  await audited(
    harness,
    "registration.removed",
    "delete from app.season_registration where season_id = any($2::uuid[])",
    [ids],
  );
  await audited(
    harness,
    "registration.waitlist_removed",
    "delete from app.waitlist_entry where season_id = any($2::uuid[])",
    [ids],
  );
  await audited(
    harness,
    "team.deleted",
    `delete from app.team
      where division_id in (select id from app.division where season_id = any($2::uuid[]))`,
    [ids],
  );
  await audited(
    harness,
    "division.removed",
    "delete from app.division where season_id = any($2::uuid[])",
    [ids],
  );
  await audited(harness, "season.deleted", "delete from app.season where id = any($2::uuid[])", [
    ids,
  ]);
}

async function deleteClubBUser(harness: Harness, email: string, clubB: string): Promise<void> {
  if (!CLUB_B_EMAIL.test(email)) throw new Error("refusing to delete a user outside this test");
  const users = await harness.sql<{ id: string }>(
    `select u.id
       from auth.users u
      where u.email = $1
        and (
          not exists (select 1 from app.membership m where m.adult_id = u.id)
          or exists (
            select 1 from app.membership m
             where m.adult_id = u.id and m.organization_id = $2
          )
        )
        and not exists (
          select 1 from app.membership m
           where m.adult_id = u.id and m.organization_id <> $2
        )`,
    [email, clubB],
  );
  const id = users[0]?.id;
  if (!id) return;
  await audited(
    harness,
    "admin_invite.revoked",
    `delete from app.notice
      where admin_invite_id in (
        select i.id from app.admin_invite i
         where i.accepted_by_adult_id = $2
            or i.invited_by_adult_id = $2
            or i.decided_by_adult_id = $2
            or i.closed_by_adult_id = $2
            or i.id in (
              select c.invite_id from app.admin_invite_contact c
               where c.contact_kind = 'email' and c.contact_value = $3
            )
      )`,
    [id, email],
  );
  await audited(
    harness,
    "admin.removed",
    `update app.membership
        set source_invite_id = null
      where adult_id = $2
        and source_invite_id in (
          select i.id from app.admin_invite i
           where i.accepted_by_adult_id = $2
              or i.id in (
                select c.invite_id from app.admin_invite_contact c
                 where c.contact_kind = 'email' and c.contact_value = $3
              )
        )`,
    [id, email],
  );
  await audited(
    harness,
    "admin_invite.revoked",
    `delete from app.admin_invite_contact
      where contact_kind = 'email' and contact_value = $2`,
    [email],
  );
  await audited(
    harness,
    "admin_invite.revoked",
    `delete from app.admin_invite
      where accepted_by_adult_id = $2
         or invited_by_adult_id = $2
         or decided_by_adult_id = $2
         or closed_by_adult_id = $2`,
    [id],
  );
  await audited(harness, "admin.removed", "delete from app.membership where adult_id = $2", [id]);
  await audited(harness, "adult.profile_updated", "delete from app.adult where id = $2", [id]);
  await harness.sql("delete from auth.sessions where user_id = $1", [id]);
  await harness.sql("delete from auth.refresh_tokens where user_id = $1", [id]);
  await harness.sql("delete from auth.identities where user_id = $1", [id]);
  await harness.sql("delete from auth.users where id = $1", [id]);
}

async function clearLeftoverFixtures(): Promise<void> {
  await withHarness(async (harness) => {
    const clubs = await fixtureClubIds(harness);
    const seasons = await harness.sql<{ id: string }>(
      `select id from app.season
        where (organization_id = $1 and name like 'Web setup %')
           or (organization_id = $2 and name like 'Club B season %')`,
      [clubs.clubA, clubs.clubB],
    );
    await deleteFixtureSeasons(
      harness,
      seasons.map((row) => row.id),
    );
    const leftovers = await harness.sql<{ email: string }>(
      `select email from auth.users
        where email ~ '^club-b-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example\\.test$'`,
    );
    for (const row of leftovers) await deleteClubBUser(harness, row.email, clubs.clubB);
    await deleteExtraSignups(harness);
  });
}

async function deleteExtraSignups(harness: Harness): Promise<void> {
  if (extraRegistrationIds.length > 0) {
    await audited(
      harness,
      "registration.removed",
      "delete from app.season_registration where id = any($2::uuid[])",
      [extraRegistrationIds],
    );
    extraRegistrationIds = [];
  }
  const leftovers = await harness.sql<{ id: string }>(
    `select c.id
       from app.child c
      where c.first_name = 'Hubcheck' and c.last_name = 'Signup'`,
  );
  const childIds = [...new Set([...extraChildIds, ...leftovers.map((row) => row.id)])];
  if (childIds.length === 0) return;
  await audited(
    harness,
    "registration.removed",
    "delete from app.season_registration where child_id = any($2::uuid[])",
    [childIds],
  );
  await audited(
    harness,
    "child.updated",
    `, gone as (
       delete from app.guardianship where child_id = any($2::uuid[]) returning child_id
     )
     delete from app.child where id = any($2::uuid[])`,
    [childIds],
  );
  extraChildIds = [];
}

async function clubBSeasonId(clubBId: string): Promise<string> {
  const seasonId = randomUUID();
  const adminEmail = `club-b-${randomUUID()}@example.test`;
  clubBFixture = { seasonId, adminEmail };
  return withHarness(async (harness) => {
    const admins = await harness.sql<{ email: string }>(
      `select u.email
         from app.membership m
         join auth.users u on u.id = m.adult_id
        where m.organization_id = $1 and m.status = 'active' and m.role = 'org_admin'`,
      [clubBId],
    );
    if (admins.length > 0) {
      throw new Error("club B already has an admin after leftover cleanup");
    }
    const admin = await harness.firstAdmin(clubBId, adminEmail, { first: "Blair", last: "Nguyen" });
    const created = await admin.post(`/v1/admin/orgs/${clubBId}/seasons`, {
      id: seasonId,
      name: `Club B season ${seasonId.slice(0, 8)}`,
      sport: "tackle_football",
      startDate: "2027-08-03",
      endDate: "2027-11-14",
      ageAsOf: "2027-08-01",
      copyFromSeasonId: null,
      copyTeams: false,
    });
    if (created.status !== 201 && created.status !== 200) {
      throw new Error(`club B season create answered ${created.status}`);
    }
    return seasonId;
  });
}

async function cleanupAllowed(): Promise<boolean> {
  if (!isLoopback(API_BASE) || !isLoopback(MAILPIT)) return false;
  let stack: StackEnv;
  try {
    stack = localStack();
  } catch {
    return false;
  }
  return (
    isLoopback(stack.dbUrl) &&
    isLoopback(stack.apiUrl) &&
    isLoopback(stack.mailpitUrl) &&
    isLoopback(MAILPIT)
  );
}

async function cleanupFixtures(): Promise<void> {
  await withHarness(async (harness) => {
    const clubs = await fixtureClubIds(harness);
    const ids = [clubBFixture?.seasonId, clubASeasonId].filter((id): id is string => Boolean(id));
    if (clubASeasonName) {
      const named = await harness.sql<{ id: string }>(
        "select id from app.season where name = $1 and organization_id = $2",
        [clubASeasonName, clubs.clubA],
      );
      for (const row of named) ids.push(row.id);
    }
    await deleteFixtureSeasons(harness, ids);
    if (clubBFixture?.adminEmail) {
      await deleteClubBUser(harness, clubBFixture.adminEmail, clubs.clubB);
    }
    await deleteExtraSignups(harness);
  });
  clubBFixture = null;
  clubASeasonId = null;
  clubASeasonName = null;
  extraRegistrationIds = [];
  extraChildIds = [];
}

test.beforeAll(async () => {
  if (!(await cleanupAllowed())) return;
  await clearLeftoverFixtures();
});

test.beforeEach(async () => {
  await requireStack();
});

test.afterAll(async () => {
  if (!(await cleanupAllowed())) return;
  await cleanupFixtures();
});

test("an Org Admin sets up a season, division cap, fee and questions", async ({ page }) => {
  test.setTimeout(150_000);
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Registrations" }).click();
  await expect(page.getByRole("heading", { name: "Registrations" })).toBeVisible();

  await page.getByRole("button", { name: "New Registration" }).click();
  await expect(page.getByRole("heading", { name: "New Registration" })).toBeVisible();
  await page.getByLabel("Create a season").check();
  const seasonName = `Web setup ${Date.now()}`;
  clubASeasonName = seasonName;
  page.on("request", (req) => {
    if (req.method() !== "POST" || !req.url().includes("/seasons")) return;
    try {
      const body = req.postDataJSON() as { id?: string; name?: string };
      if (body.name === seasonName && body.id) clubASeasonId = body.id;
    } catch {
      // The create body is JSON; ignore other posts.
    }
  });
  await page.getByLabel("Registration name").fill(seasonName);
  await page.getByLabel("Start date").fill("2028-08-01");
  await page.getByLabel("End date").fill("2028-11-01");
  await page.getByLabel("Age as of").fill("2028-08-01");
  await page.getByRole("button", { name: "Start Setup" }).click();
  await expect(page.getByRole("heading", { name: /Season, divisions/i })).toBeVisible();

  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }
  await page.getByRole("button", { name: "Add Division" }).click();
  await page.getByLabel("Division name").fill("Varsity");
  await page.getByLabel("From", { exact: true }).fill("5");
  await page.getByLabel("To", { exact: true }).fill("6");
  await page.getByLabel("Place cap").fill("18");
  await page.getByRole("button", { name: "Save division" }).click();
  await expect(page.getByRole("cell", { name: "Varsity" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "18" })).toBeVisible();

  await page.getByLabel("Amount families pay").fill("125");
  await page.getByRole("button", { name: "Save fee" }).click();
  await expect(page.getByText("Fee saved")).toBeVisible();
  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }

  await page.getByRole("button", { name: "Save questions" }).click();
  await expect(page.getByText("Questions saved")).toBeVisible();
  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }

  await page.getByRole("button", { name: "Next: Waivers" }).click();
  await expect(page.getByRole("heading", { name: "Waivers", exact: true })).toBeVisible();
  if (WAIVER_UPLOAD_ENABLED) {
    await expect(page.getByRole("button", { name: "Upload" }).first()).toBeVisible();
    await expect(page.getByText("PDF upload unavailable")).toHaveCount(0);
  } else {
    await expect(page.getByText("PDF upload unavailable").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Upload" })).toHaveCount(0);
  }

  await page.getByRole("link", { name: "Seasons & Divisions" }).click();
  await expect(page.getByRole("heading", { name: "Not available yet" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Registrations" })).toHaveCount(0);

  if (process.env.FORCE_REG_CLEANUP_FAIL === "1") {
    throw new Error("forced cleanup failure");
  }
});

async function ensureTwoDigitSignups(): Promise<void> {
  await withHarness(async (harness) => {
    const season = await harness.sql<{
      id: string;
      organization_id: string;
      registered: string;
    }>(
      `select s.id, s.organization_id,
              (select count(*)::text from app.season_registration r
                where r.season_id = s.id and r.status = 'active') as registered
         from app.season s
         join app.organization o on o.id = s.organization_id
        where o.name = 'Boerne Youth Chargers' and s.sport = 'tackle_football'
        order by s.start_date
        limit 1`,
    );
    const row = season[0];
    if (!row) throw new Error("tackle football season was not found");
    const have = Number(row.registered);
    if (have >= 10) return;
    const division = await harness.sql<{ id: string }>(
      "select id from app.division where season_id = $1 order by name limit 1",
      [row.id],
    );
    const adult = await harness.sql<{ id: string }>(
      `select m.adult_id as id
         from app.membership m
         join auth.users u on u.id = m.adult_id
        where u.email = $1 and m.organization_id = $2 and m.status = 'active'`,
      [ADMIN_EMAIL, row.organization_id],
    );
    if (!division[0] || !adult[0]) throw new Error("could not add a two-digit sign-up row");
    const guardian = await harness.sql<{ email: string }>(
      `select u.email
         from app.season_registration r
         join app.guardianship g on g.child_id = r.child_id and g.ended_at is null
         join auth.users u on u.id = g.adult_id
        where r.organization_id = $1 and r.status = 'active'
        limit 1`,
      [row.organization_id],
    );
    if (!guardian[0]?.email) throw new Error("could not add a two-digit sign-up row");
    const parent = await harness.existing(guardian[0].email, { first: "Pat", last: "Guardian" });
    const childIds: string[] = [];
    while (childIds.length < 10 - have) {
      const created = await harness.createChild(parent, { first: "Hubcheck", last: "Signup" });
      extraChildIds.push(created.id);
      childIds.push(created.id);
    }
    for (const childId of childIds) {
      const id = randomUUID();
      await audited(
        harness,
        "registration.created",
        `insert into app.season_registration (
           id, organization_id, season_id, division_id, child_id, grade, status,
           registered_by_adult_id, registered_at, sharing_wording_version,
           updated_by_adult_id, updated_at, version
         ) values (
           $2, $3, $4, $5, $6, '5', 'active', $7, now(), 'registration.sharing.v3', $7, now(), 1
         )`,
        [id, row.organization_id, row.id, division[0].id, childId, adult[0].id],
      );
      extraRegistrationIds.push(id);
    }
  });
}

test("the registrations hub fits at 1024 with long season data", async ({ page }) => {
  test.setTimeout(150_000);
  await ensureTwoDigitSignups();
  await page.setViewportSize({ width: 1024, height: 800 });
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Registrations" }).click();
  await expect(page.getByRole("heading", { name: "Registrations" })).toBeVisible();
  await expect(page.getByText("Tackle football").first()).toBeVisible();
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    const manage = [...document.querySelectorAll("a")].find((el) => el.textContent === "Manage");
    const more = document.querySelector(".regmore");
    const create = [...document.querySelectorAll("button")].find((el) =>
      el.textContent?.includes("New Registration"),
    );
    const box = (el: Element | null | undefined) => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    };
    const rows = [...document.querySelectorAll(".regtable tbody tr")].map((row) => {
      const cells = [...row.querySelectorAll("td")]
        .filter((cell) => getComputedStyle(cell).display !== "none")
        .map((cell) => box(cell));
      return { text: row.textContent ?? "", cells };
    });
    const longRow = rows.find(
      (row) =>
        row.text.includes("Tackle football") &&
        /\b\d{2,}\b/.test(row.text) &&
        /\$\d+/.test(row.text),
    );
    const overlaps: string[] = [];
    for (const row of rows) {
      for (let i = 0; i < row.cells.length; i++) {
        const left = row.cells[i];
        const right = row.cells[i + 1];
        if (!left || !right) continue;
        const hit =
          left.left < right.right &&
          right.left < left.right &&
          left.top < right.bottom &&
          right.top < left.bottom;
        if (hit) overlaps.push(row.text.slice(0, 40));
      }
    }
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      manage: box(manage),
      more: box(more),
      create: box(create),
      longRow: longRow ? longRow.text : null,
      overlaps,
    };
  });
  if (!overflow.manage || !overflow.more || !overflow.create || !overflow.longRow) {
    throw new Error("a measured hub element was missing");
  }
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  expect(overflow.manage.right).toBeLessThanOrEqual(1024);
  expect(overflow.more.right).toBeLessThanOrEqual(1024);
  expect(overflow.create.right).toBeLessThanOrEqual(1024);
  expect(overflow.manage.width).toBeGreaterThan(0);
  expect(overflow.more.width).toBeGreaterThan(0);
  expect(overflow.create.width).toBeGreaterThan(0);
  expect(overflow.overlaps).toEqual([]);
});

test("an admin of club A cannot open club B registration routes", async ({ page, request }) => {
  test.setTimeout(180_000);
  await signIn(page, LEAGUE_EMAIL);
  const leagueToken = await accessToken(page);
  const leagues = (await request
    .get(`${API_BASE}/v1/admin/leagues`, {
      headers: { Authorization: `Bearer ${leagueToken}` },
    })
    .then((r) => r.json())) as { leagues: { id: string }[] };
  const leagueId = leagues.leagues[0]?.id;
  expect(leagueId).toBeTruthy();
  const detail = (await request
    .get(`${API_BASE}/v1/admin/leagues/${leagueId}`, {
      headers: { Authorization: `Bearer ${leagueToken}` },
    })
    .then((r) => r.json())) as { members: { id: string; name: string }[] };

  await page.getByRole("button", { name: /sign out/i }).click();
  await page.waitForURL(/\/sign-in/);
  await signIn(page, COADMIN_EMAIL);
  const adminToken = await accessToken(page);
  const orgs = (await request
    .get(`${API_BASE}/v1/admin/orgs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    .then((r) => r.json())) as { orgs: { id: string; name: string; permissions: string[] }[] };
  const clubA = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  expect(clubA).toBeTruthy();
  const clubB = detail.members.find((member) => member.id !== clubA?.id);
  expect(clubB).toBeTruthy();
  const clubBSeason = await clubBSeasonId(clubB?.id as string);

  if (process.env.FORCE_REG_CLEANUP_FAIL === "1") {
    throw new Error("forced cleanup failure");
  }

  const clubBCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (clubB?.id && url.includes(clubB.id) && url.includes("/v1/")) clubBCalls.push(url);
  });

  await page.goto(`/orgs/${clubB?.id}/registrations`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);

  await page.goto(`/orgs/${clubB?.id}/registrations/${clubBSeason}`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);

  await page.goto(`/orgs/${clubA?.id}/registrations/${clubBSeason}`);
  await expect(page.getByText("Registration not found")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Registrations" })).toBeVisible();
  await expect(page.getByText("Check your connection")).toHaveCount(0);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);

  expect(clubBCalls).toEqual([]);
});
