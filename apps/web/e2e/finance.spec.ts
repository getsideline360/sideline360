/**
 * Finance portal e2e.
 *
 * Pinned, never deleted, reused by ID:
 * - the local demo seed club, season, registrations, payments and @example.com accounts
 * - any harness @example.test persona that already exists when the run starts
 *
 * This spec creates fee_mark rows when an Org Admin marks a fee paid. Undo writes
 * undone_at on that same row. Those mark IDs are recorded in a per-run state file
 * as soon as they exist, then afterAll deletes only those IDs.
 *
 * The spec creates no fixture users or orgs. If a later change does, those IDs
 * must be recorded the moment they exist and deleted by ID in FK order.
 *
 * Cleanup runs only on localhost, through the harness DB connection, with
 * triggers left on. Audit rows stay. Deletes never use a name, email, LIKE or
 * regular expression.
 *
 * FINANCE_E2E_FAIL_SETUP=1 stops the process after the state file is written, so
 * a later run can prove stale-file cleanup. Leave it unset for a normal run.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { Harness, type StackEnv } from "../../../e2e/runner/harness.ts";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COACH_EMAIL = process.env.PORTAL_E2E_COACH_EMAIL ?? "ray.dawson@example.com";
const LEAGUE_EMAIL = process.env.PORTAL_E2E_LEAGUE_EMAIL ?? "carla.mendez@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const STATE_PREFIX = "finance-e2e-run-";
const STATE_PATH = join(tmpdir(), `${STATE_PREFIX}${process.pid}.json`);
const ADMIN_STATE = join(tmpdir(), `portal-finance-admin-${process.pid}.json`);

type RunState = {
  pid: number;
  dbUrl: string;
  pinned: {
    orgIds: string[];
    seasonIds: string[];
    registrationIds: string[];
    adultIds: string[];
    feeMarkIds: string[];
  };
  created: {
    feeMarkIds: string[];
    undoMarkIds: string[];
    adultIds: string[];
    orgIds: string[];
    childIds: string[];
    registrationIds: string[];
  };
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

function requireLocalhost(stack: StackEnv): void {
  const checks: [string, string][] = [
    ["API_BASE", API_BASE],
    ["MAILPIT", MAILPIT],
    ["dbUrl", stack.dbUrl],
    ["apiUrl", stack.apiUrl],
    ["mailpitUrl", stack.mailpitUrl],
  ];
  for (const [name, url] of checks) {
    if (!isLoopback(url)) throw new Error(`${name} is not localhost; refusing cleanup`);
  }
}

function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function assertUuids(ids: string[], label: string): void {
  for (const id of ids) {
    if (!isUuid(id)) throw new Error(`${label} contains a non-uuid`);
  }
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function emptyState(dbUrl: string): RunState {
  return {
    pid: process.pid,
    dbUrl,
    pinned: {
      orgIds: [],
      seasonIds: [],
      registrationIds: [],
      adultIds: [],
      feeMarkIds: [],
    },
    created: {
      feeMarkIds: [],
      undoMarkIds: [],
      adultIds: [],
      orgIds: [],
      childIds: [],
      registrationIds: [],
    },
  };
}

function readState(path: string): RunState {
  return JSON.parse(readFileSync(path, "utf8")) as RunState;
}

function writeState(state: RunState): void {
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function addUnique(list: string[], ids: string[]): void {
  for (const id of ids) {
    if (!list.includes(id)) list.push(id);
  }
}

async function requireStack() {
  if (!isLoopback(API_BASE) || !isLoopback(MAILPIT)) {
    test.skip(true, "finance e2e runs only on localhost");
  }
  let stack: StackEnv;
  try {
    stack = localStack();
  } catch {
    test.skip(true, "local API and Mailpit must be running");
    return;
  }
  if (!isLoopback(stack.dbUrl) || !isLoopback(stack.apiUrl) || !isLoopback(stack.mailpitUrl)) {
    test.skip(true, "finance e2e runs only when DB, API and Mailpit are localhost");
  }
  try {
    const health = await fetch(`${API_BASE}/healthz`);
    const mail = await fetch(`${MAILPIT}/api/v1/messages?limit=1`);
    test.skip(!health.ok || !mail.ok, "local API and Mailpit must be running");
  } catch {
    test.skip(true, "local API and Mailpit must be running");
  }
}

async function withHarness<T>(fn: (h: Harness, stack: StackEnv) => Promise<T>): Promise<T> {
  const stack = localStack();
  requireLocalhost(stack);
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    return await fn(harness, stack);
  } finally {
    await harness.close();
  }
}

async function pinExisting(h: Harness, state: RunState): Promise<void> {
  const orgs = await h.sql<{ id: string }>("select id from app.organization");
  const seasons = await h.sql<{ id: string }>("select id from app.season");
  const registrations = await h.sql<{ id: string }>("select id from app.season_registration");
  const adults = await h.sql<{ id: string }>("select id from app.adult");
  const marks = await h.sql<{ id: string }>("select id from app.fee_mark");
  state.pinned.orgIds = orgs.map((row) => row.id);
  state.pinned.seasonIds = seasons.map((row) => row.id);
  state.pinned.registrationIds = registrations.map((row) => row.id);
  state.pinned.adultIds = adults.map((row) => row.id);
  state.pinned.feeMarkIds = marks.map((row) => row.id);
}

async function recordNewMarks(registrationId: string): Promise<string[]> {
  if (!existsSync(STATE_PATH)) throw new Error("finance e2e state file is missing");
  const state = readState(STATE_PATH);
  const created = await withHarness(async (h) => {
    const rows = await h.sql<{ id: string }>(
      "select id from app.fee_mark where registration_id = $1",
      [registrationId],
    );
    return rows
      .map((row) => row.id)
      .filter(
        (id) => !state.pinned.feeMarkIds.includes(id) && !state.created.feeMarkIds.includes(id),
      );
  });
  addUnique(state.created.feeMarkIds, created);
  writeState(state);
  return created;
}

async function recordUndo(markIds: string[]): Promise<void> {
  if (!existsSync(STATE_PATH) || markIds.length === 0) return;
  const state = readState(STATE_PATH);
  addUnique(state.created.undoMarkIds, markIds);
  writeState(state);
}

async function deleteCreated(h: Harness, state: RunState): Promise<void> {
  const markIds = [...state.created.feeMarkIds, ...state.created.undoMarkIds].filter(
    (id, index, all) => all.indexOf(id) === index && !state.pinned.feeMarkIds.includes(id),
  );
  const adultIds = state.created.adultIds.filter((id) => !state.pinned.adultIds.includes(id));
  const orgIds = state.created.orgIds.filter((id) => !state.pinned.orgIds.includes(id));
  const childIds = state.created.childIds;
  const registrationIds = state.created.registrationIds.filter(
    (id) => !state.pinned.registrationIds.includes(id),
  );
  assertUuids(
    [...markIds, ...adultIds, ...orgIds, ...childIds, ...registrationIds],
    "created finance e2e ids",
  );

  if (markIds.length > 0) {
    await h.sql("delete from app.fee_mark where id = any($1::uuid[])", [markIds]);
  }
  if (registrationIds.length > 0) {
    await h.sql("delete from app.card_payment where registration_id = any($1::uuid[])", [
      registrationIds,
    ]);
    await h.sql("delete from app.fee_mark where registration_id = any($1::uuid[])", [
      registrationIds,
    ]);
    await h.sql("delete from app.season_registration where id = any($1::uuid[])", [
      registrationIds,
    ]);
  }
  if (childIds.length > 0) {
    await h.sql("delete from app.guardianship where child_id = any($1::uuid[])", [childIds]);
    await h.sql("delete from app.child where id = any($1::uuid[])", [childIds]);
  }
  if (orgIds.length > 0) {
    await h.sql("delete from app.membership where organization_id = any($1::uuid[])", [orgIds]);
    await h.sql("delete from app.organization where id = any($1::uuid[])", [orgIds]);
  }
  if (adultIds.length > 0) {
    const harnessAdults = await h.sql<{ id: string }>(
      "select id from app.adult where id = any($1::uuid[])",
      [state.pinned.adultIds],
    );
    const pinned = new Set(harnessAdults.map((row) => row.id));
    const deletable = adultIds.filter((id) => !pinned.has(id));
    if (deletable.length > 0) {
      await h.sql("delete from app.adult where id = any($1::uuid[])", [deletable]);
      await h.sql("delete from auth.users where id = any($1::uuid[])", [deletable]);
    }
  }
}

async function cleanupStateFile(path: string): Promise<void> {
  if (!existsSync(path)) return;
  const state = readState(path);
  await withHarness(async (h, stack) => {
    if (state.dbUrl !== stack.dbUrl) {
      throw new Error("state file points at a different database");
    }
    await deleteCreated(h, state);
  });
  unlinkSync(path);
}

async function cleanupStaleStateFiles(stack: StackEnv): Promise<void> {
  requireLocalhost(stack);
  const dir = tmpdir();
  for (const name of readdirSync(dir)) {
    if (!name.startsWith(STATE_PREFIX) || !name.endsWith(".json")) continue;
    const path = join(dir, name);
    let state: RunState;
    try {
      state = readState(path);
    } catch {
      continue;
    }
    if (state.dbUrl !== stack.dbUrl) continue;
    if (state.pid === process.pid) {
      await cleanupStateFile(path);
      continue;
    }
    if (pidAlive(state.pid)) continue;
    await cleanupStateFile(path);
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
  const deadline = Date.now() + 25_000;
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
  const previousId = (await mailFor(email))[0]?.ID ?? null;
  if (!page.url().includes("/sign-in")) {
    await page.goto("/sign-in");
  }
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: /email|code|send/i }).click();
  let code: string;
  try {
    code = await latestCode(email, previousId);
  } catch {
    await new Promise((r) => setTimeout(r, 65_000));
    const retryPrevious = (await mailFor(email))[0]?.ID ?? null;
    await page.getByRole("button", { name: /email|code|send/i }).click();
    code = await latestCode(email, retryPrevious);
  }
  await page.getByLabel(/code/i).fill(code);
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

async function openFinance(page: Page) {
  await page.getByRole("link", { name: "Finances & Payouts" }).click();
  await expect(page.getByRole("heading", { name: /finances/i })).toBeVisible();
}

test.beforeAll(async () => {
  await requireStack();
  const stack = localStack();
  requireLocalhost(stack);
  await cleanupStaleStateFiles(stack);
  const state = emptyState(stack.dbUrl);
  await withHarness(async (h) => {
    await pinExisting(h, state);
  });
  writeState(state);
  if (process.env.FINANCE_E2E_FAIL_SETUP === "1") {
    process.exit(1);
  }
});

test.afterAll(async () => {
  await cleanupStateFile(STATE_PATH);
});

test.beforeEach(async () => {
  await requireStack();
});

test.describe("org admin finance", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async ({ browser }) => {
    mkdirSync(tmpdir(), { recursive: true });
    writeFileSync(ADMIN_STATE, JSON.stringify({ cookies: [], origins: [] }));
    await requireStack();
    const page = await browser.newPage();
    await signIn(page, ADMIN_EMAIL);
    await page.context().storageState({ path: ADMIN_STATE });
    await page.close();
  });

  test.use({ storageState: ADMIN_STATE });

  test("an Org Admin views payments, filters unpaid, and opens a payment", async ({ page }) => {
    await page.goto("/");
    await openFinance(page);
    await expect(page.getByRole("button", { name: "Unpaid" })).toBeVisible();
    await page.getByRole("button", { name: "Unpaid" }).click();
    const row = page.locator(".finance-table tbody tr").first();
    await expect(row).toBeVisible();
    await row.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("heading", { name: /payment history/i })).toBeVisible();
  });

  test("an Org Admin marks an unpaid fee by cash with a note, then undoes the mark", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await openFinance(page);
    const token = await accessToken(page);
    const orgs = (await request
      .get(`${API_BASE}/v1/admin/orgs`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((r) => r.json())) as { orgs: { id: string; permissions: string[] }[] };
    const club = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
    expect(club).toBeTruthy();
    const org = (await request
      .get(`${API_BASE}/v1/admin/orgs/${club?.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((r) => r.json())) as { seasons: { items: { id: string }[] } };
    const seasonId = org.seasons.items[0]?.id;
    expect(seasonId).toBeTruthy();

    await page.getByRole("button", { name: "Unpaid" }).click();
    const row = page.locator(".finance-table tbody tr").first();
    await expect(row).toBeVisible();
    const player = (await row.locator(".finance-name").textContent())?.trim() ?? "";
    const list = (await request
      .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/payments`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((r) => r.json())) as {
      rows: { registrationId: string; child: { firstName: string; lastName: string } }[];
    };
    const marked = list.rows.find(
      (item) => `${item.child.firstName} ${item.child.lastName}` === player,
    );
    expect(marked).toBeTruthy();
    await row.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Mark as paid" }).click();
    await page.getByLabel("Cash").check();
    const note = `Cash at the field ${Date.now()}`;
    await page.getByLabel("Note (optional)").fill(note);
    await page.getByRole("button", { name: "Mark paid" }).click();
    await expect(page.getByRole("button", { name: "Undo mark paid" })).toBeVisible();
    const createdMarks = marked ? await recordNewMarks(marked.registrationId) : [];
    expect(createdMarks.length).toBeGreaterThan(0);
    await expect(page.getByText(note)).toBeVisible();

    await page.getByRole("button", { name: "Undo mark paid" }).click();
    await page.getByRole("button", { name: "Undo mark paid" }).last().click();
    await expect(page.getByRole("button", { name: "Mark as paid" })).toBeVisible();
    await recordUndo(createdMarks);

    if (marked && seasonId && club) {
      const detail = await request.get(
        `${API_BASE}/v1/admin/orgs/${club.id}/seasons/${seasonId}/payments/${marked.registrationId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const body = (await detail.json()) as { status: string | null; can: { undoMark: boolean } };
      if (body.can.undoMark) {
        await request.post(
          `${API_BASE}/v1/admin/orgs/${club.id}/seasons/${seasonId}/payments/${marked.registrationId}/undo-mark`,
          { headers: { Authorization: `Bearer ${token}` }, data: {} },
        );
        await recordUndo(createdMarks);
      }
    }
  });

  test("finance screens show no refund or charge controls", async ({ page }) => {
    await page.goto("/");
    await openFinance(page);
    await expect(
      page.getByRole("button", {
        name: /issue refund|charge|void/i,
      }),
    ).toHaveCount(0);
    const row = page.locator(".finance-table tbody tr").first();
    if (await row.count()) {
      await row.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(
        page.getByRole("button", {
          name: /issue refund|charge|void/i,
        }),
      ).toHaveCount(0);
    }
  });
});

test("a Coach opening finance sees no access and no payment data", async ({
  page,
  browser,
  request,
}) => {
  const paymentCalls: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/payments")) paymentCalls.push(req.url());
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto("/orgs/00000000-0000-4000-8000-000000000001/finance");
  await expect(page).toHaveURL(/\/denied|\/sign-in/);
  await expect(page.getByText(/paid|unpaid|refunded/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /mark as paid|undo mark paid/i })).toHaveCount(0);
  expect(paymentCalls).toEqual([]);

  const coachToken = await accessToken(page);
  const adminPage = await browser.newPage({ storageState: ADMIN_STATE });
  await adminPage.goto("/");
  const adminToken = await accessToken(adminPage);
  const orgs = (await request
    .get(`${API_BASE}/v1/admin/orgs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    .then((r) => r.json())) as { orgs: { id: string; permissions: string[] }[] };
  const club = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  expect(club).toBeTruthy();
  const org = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    .then((r) => r.json())) as { seasons: { items: { id: string }[] } };
  const seasonId = org.seasons.items[0]?.id;
  const payments = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/payments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    .then((r) => r.json())) as { rows: { registrationId: string }[] };
  const registrationId = payments.rows[0]?.registrationId;
  expect(registrationId).toBeTruthy();
  await adminPage.close();

  const mark = await request.post(
    `${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/payments/${registrationId}/mark`,
    {
      headers: { Authorization: `Bearer ${coachToken}` },
      data: { method: "cash", note: null },
    },
  );
  const undo = await request.post(
    `${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/payments/${registrationId}/undo-mark`,
    { headers: { Authorization: `Bearer ${coachToken}` }, data: {} },
  );
  // Missing permission is hidden as 404, not 403 (apps/api/src/db/queries/authz.ts).
  expect(mark.status()).toBe(404);
  expect(undo.status()).toBe(404);
  if (registrationId) await recordNewMarks(registrationId);
});

test("an admin of club A who opens club B finance never loads club B payments", async ({
  browser,
  request,
}) => {
  const leaguePage = await browser.newPage();
  await signIn(leaguePage, LEAGUE_EMAIL);
  const leagueToken = await accessToken(leaguePage);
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
  await leaguePage.close();

  const page = await browser.newPage({ storageState: ADMIN_STATE });
  await page.goto("/");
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

  const clubBCalls: string[] = [];
  page.on("request", (req) => {
    if (clubB && req.url().includes(clubB.id)) clubBCalls.push(req.url());
  });

  await page.goto(`/orgs/${clubB?.id}/finance`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /mark as paid|undo mark paid/i })).toHaveCount(0);
  expect(clubBCalls.filter((url) => url.includes("/payments"))).toEqual([]);

  const targetSeason = "00000000-0000-4000-8000-000000000002";
  const targetReg = "00000000-0000-4000-8000-000000000003";
  const mark = await request.post(
    `${API_BASE}/v1/admin/orgs/${clubB?.id}/seasons/${targetSeason}/payments/${targetReg}/mark`,
    {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { method: "cash", note: null },
    },
  );
  const undo = await request.post(
    `${API_BASE}/v1/admin/orgs/${clubB?.id}/seasons/${targetSeason}/payments/${targetReg}/undo-mark`,
    { headers: { Authorization: `Bearer ${adminToken}` }, data: {} },
  );
  // Missing permission is hidden as 404, not 403 (apps/api/src/db/queries/authz.ts).
  expect(mark.status()).toBe(404);
  expect(undo.status()).toBe(404);
  await page.close();
});
