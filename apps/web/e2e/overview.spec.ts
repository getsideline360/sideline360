import { expect, type Page, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COADMIN_EMAIL = process.env.PORTAL_E2E_COADMIN_EMAIL ?? "marcus.reyes@example.com";
const COACH_EMAIL = process.env.PORTAL_E2E_COACH_EMAIL ?? "ray.dawson@example.com";
const LEAGUE_EMAIL = process.env.PORTAL_E2E_LEAGUE_EMAIL ?? "carla.mendez@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

async function requireStack() {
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
  const previousId = (await mailFor(email))[0]?.ID ?? null;
  if (!page.url().includes("/sign-in")) {
    await page.goto("/sign-in");
  }
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: /email|code|send/i }).click();
  const sendFailed = page.getByText("Could not send a code");
  if (await sendFailed.isVisible().catch(() => false)) {
    await page.getByRole("button", { name: /email|code|send/i }).click();
  }
  const code = await latestCode(email, previousId);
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

test.beforeEach(async () => {
  await requireStack();
});

test("an Org Admin sees Overview counts from the API", async ({ page, request }) => {
  await signIn(page, ADMIN_EMAIL);
  await expect(page.getByRole("heading", { name: /overview/i })).toBeVisible();
  await expect(page.getByText("Registered Athletes")).toBeVisible();
  await expect(page.getByText("Needs a division")).toBeVisible();
  await expect(page.getByText("Payments")).toBeVisible();
  await expect(page.getByText("No team", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Active Registrations Hub" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Upcoming Org Schedule" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "View calendar →" })).toHaveCount(0);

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
  const registrations = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/registrations`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as { total: number; noTeamTotal: number };
  const season = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as { registration: { needsDivisionCount: number } | null };
  const payments = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/payments`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as { summary: { paid: { count: number } } };

  await expect(
    page
      .locator(".overviewkpi")
      .filter({ hasText: "Registered Athletes" })
      .locator(".overviewkpivalue"),
  ).toHaveText(String(registrations.total));
  await expect(
    page
      .locator(".overviewkpi")
      .filter({ hasText: "Needs a division" })
      .locator(".overviewkpivalue"),
  ).toHaveText(String(season.registration?.needsDivisionCount ?? 0));
  await expect(
    page.locator(".overviewkpi").filter({ hasText: "Payments" }).locator(".overviewkpivalue"),
  ).toHaveText(String(payments.summary.paid.count));
  await expect(
    page.locator(".overviewkpi").filter({ hasText: "No team" }).locator(".overviewkpivalue"),
  ).toHaveText(String(registrations.noTeamTotal));
});

test("a Coach opening Overview sees no access and no child data", async ({ page }) => {
  const childCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (
      url.includes("/v1/children") ||
      url.includes("/registrations") ||
      url.includes("/payments") ||
      url.includes("/rosters")
    ) {
      childCalls.push(url);
    }
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  expect(childCalls).toEqual([]);
});

test("an admin of club A opening a club B Overview never loads club B", async ({
  page,
  request,
}) => {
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

  const clubBCalls: string[] = [];
  page.on("request", (req) => {
    if (clubB?.id && req.url().includes(clubB.id)) clubBCalls.push(req.url());
  });

  await page.goto(`/orgs/${clubB?.id}/overview`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  expect(clubBCalls.filter((url) => url.includes("/v1/"))).toEqual([]);
});
