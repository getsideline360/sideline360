import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { StackEnv } from "../../../e2e/runner/harness.ts";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COACH_EMAIL = process.env.PORTAL_E2E_COACH_EMAIL ?? "ray.dawson@example.com";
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

const ADMIN_STATE = join(tmpdir(), "portal-finance-admin.json");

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
    await row.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Mark as paid" }).click();
    await page.getByLabel("Cash").check();
    const note = `Cash at the field ${Date.now()}`;
    await page.getByLabel("Note (optional)").fill(note);
    await page.getByRole("button", { name: "Mark paid" }).click();
    await expect(page.getByText(note)).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo mark paid" })).toBeVisible();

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

    await page.getByRole("button", { name: "Undo mark paid" }).click();
    await page.getByRole("button", { name: "Undo mark paid" }).last().click();
    await expect(page.getByRole("button", { name: "Mark as paid" })).toBeVisible();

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
