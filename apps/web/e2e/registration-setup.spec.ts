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

async function withHarness<T>(fn: (harness: Harness) => Promise<T>): Promise<T> {
  const stack = localStack();
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    return await fn(harness);
  } finally {
    await harness.close();
  }
}

function uuidList(ids: string[]): string {
  for (const id of ids) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("fixture id is not a uuid");
  }
  return ids.map((id) => `'${id}'`).join(", ");
}

function ownerScript(body: string): void {
  const script = `
    begin;
    set local session_replication_role = replica;
    ${body}
    commit;
  `;
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_sports-mgmt",
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: script, stdio: ["pipe", "pipe", "pipe"] },
  );
}

async function deleteFixtureSeasons(seasonIds: string[]): Promise<void> {
  if (seasonIds.length === 0) return;
  const ids = uuidList(seasonIds);
  ownerScript(
    `
      delete from app.season_waiver where season_id in (${ids});
      delete from app.season_questions where season_id in (${ids});
      delete from app.season_fee where season_id in (${ids});
      delete from app.season_waitlist where season_id in (${ids});
      delete from app.waitlist_entry where season_id in (${ids});
      delete from app.registration_window where season_id in (${ids});
      delete from app.season_registration where season_id in (${ids});
      update app.season set copied_from_season_id = null where copied_from_season_id in (${ids});
      delete from app.team where division_id in (select id from app.division where season_id in (${ids}));
      delete from app.division where season_id in (${ids});
      delete from app.season where id in (${ids});
    `,
  );
}

async function deleteExampleTestUsers(harness: Harness): Promise<void> {
  const users = await harness.sql<{ id: string }>(
    "select id from auth.users where email like '%@example.test'",
  );
  const ids = users.map((row) => row.id);
  if (ids.length === 0) return;
  const adultIds = uuidList(ids);
  const textIds = ids.map((id) => `'${id}'`).join(", ");
  ownerScript(
    `
      delete from app.notice
       where admin_invite_id in (
         select id from app.admin_invite
          where accepted_by_adult_id in (${adultIds})
             or invited_by_adult_id in (${adultIds})
             or decided_by_adult_id in (${adultIds})
             or closed_by_adult_id in (${adultIds})
             or id in (
               select invite_id from app.admin_invite_contact
                where contact_kind = 'email' and contact_value like '%@example.test'
             )
       );
      update app.membership
         set source_invite_id = null
       where source_invite_id in (
         select id from app.admin_invite
          where accepted_by_adult_id in (${adultIds})
             or invited_by_adult_id in (${adultIds})
             or id in (
               select invite_id from app.admin_invite_contact
                where contact_kind = 'email' and contact_value like '%@example.test'
             )
       );
      delete from app.admin_invite_contact
       where contact_kind = 'email' and contact_value like '%@example.test';
      delete from app.admin_invite
       where accepted_by_adult_id in (${adultIds})
          or invited_by_adult_id in (${adultIds})
          or decided_by_adult_id in (${adultIds})
          or closed_by_adult_id in (${adultIds});
      delete from app.membership where adult_id in (${adultIds});
      delete from app.adult_private where adult_id in (${adultIds});
      delete from app.terms_acceptance where adult_id in (${adultIds});
      delete from app.adult where id in (${adultIds});
      delete from auth.sessions where user_id in (${adultIds});
      delete from auth.refresh_tokens where user_id in (${textIds});
      delete from auth.identities where user_id in (${adultIds});
      delete from auth.users where id in (${adultIds});
    `,
  );
}

async function clearLeftoverFixtures(): Promise<void> {
  await withHarness(async (harness) => {
    const seasons = await harness.sql<{ id: string }>(
      `select id from app.season
        where name like 'Web setup %' or name like 'Club B season %'`,
    );
    await deleteFixtureSeasons(seasons.map((row) => row.id));
    await deleteExampleTestUsers(harness);
  });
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

async function cleanupFixtures(): Promise<void> {
  await withHarness(async (harness) => {
    const ids = [clubBFixture?.seasonId, clubASeasonId].filter((id): id is string => Boolean(id));
    if (clubASeasonName) {
      const named = await harness.sql<{ id: string }>("select id from app.season where name = $1", [
        clubASeasonName,
      ]);
      for (const row of named) ids.push(row.id);
    }
    await deleteFixtureSeasons([...new Set(ids)]);
    await deleteExampleTestUsers(harness);
  });
  clubBFixture = null;
  clubASeasonId = null;
  clubASeasonName = null;
}

test.beforeAll(async () => {
  try {
    localStack();
  } catch {
    return;
  }
  if (!isLoopback(API_BASE) || !isLoopback(MAILPIT)) return;
  await clearLeftoverFixtures();
});

test.beforeEach(async () => {
  await requireStack();
});

test.afterAll(async () => {
  try {
    localStack();
  } catch {
    return;
  }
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

test("the registrations hub fits at 1024 with long season data", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1024, height: 800 });
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Registrations" }).click();
  await expect(page.getByRole("heading", { name: "Registrations" })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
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
      return { right: rect.right, left: rect.left };
    };
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      manage: box(manage),
      more: box(more),
      create: box(create),
    };
  });
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  expect(overflow.manage?.right ?? 0).toBeLessThanOrEqual(1024);
  expect(overflow.more?.right ?? 0).toBeLessThanOrEqual(1024);
  expect(overflow.create?.right ?? 0).toBeLessThanOrEqual(1024);
  await expect(page.getByText("Tackle football").first()).toBeVisible();
  await expect(page.getByText(/\$\d+/).first()).toBeVisible();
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
