import { expect, type Page, test } from "@playwright/test";
import { restoreSignedIn, savedAccessToken, saveSignedIn } from "./signed-in";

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
  if (await restoreSignedIn(page, email)) return;
  const previousId = (await mailFor(email))[0]?.ID ?? null;
  if (!page.url().includes("/sign-in")) {
    await page.goto("/sign-in");
  }
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: /send code/i }).click();
  const code = await latestCode(email, previousId);
  await page.getByLabel("Digit 1 of 6").fill(code);
  await page.getByRole("button", { name: /^verify$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
  await saveSignedIn(page, email);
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

test("an Org Admin lands in the portal shell", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Overview" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /overview/i })).toBeVisible();
  await expect(page.locator(".profname")).toHaveText("Dana Whitfield");
  await expect(page.locator(".profrole")).toHaveText("Org Admin");
  await expect(page.locator(".synccard")).toContainText("Online");
  await expect(page.locator(".synccard")).toContainText("Service available");
  await expect(
    page.getByRole("link", { name: /Registrations, \d+ registration pages?/ }),
  ).toBeVisible();
});

test("a Coach is denied and sees no roster data", async ({ page }) => {
  const childCalls: string[] = [];
  const noticeCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/v1/children") || url.includes("/rosters") || url.includes("/teams/")) {
      childCalls.push(url);
    }
    if (url.includes("/v1/notices")) {
      noticeCalls.push(url);
    }
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  expect(childCalls).toEqual([]);
  expect(noticeCalls).toEqual([]);
});

test("a remembered club that is no longer listed is not fetched", async ({ page }) => {
  const missing = "22222222-2222-4222-8222-222222222222";
  const fetched: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes(`/v1/admin/orgs/${missing}`)) fetched.push(req.url());
  });
  await signIn(page, ADMIN_EMAIL);
  await page.evaluate((orgId) => {
    window.localStorage.setItem("sm-web-last-org", orgId);
  }, missing);
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  expect(fetched).toEqual([]);
});

test("an admin of club A who deep-links to club B is denied", async ({
  page,
  request,
  browser,
}) => {
  let leagueToken = savedAccessToken(LEAGUE_EMAIL);
  let leaguesResponse = leagueToken
    ? await request.get(`${API_BASE}/v1/admin/leagues`, {
        headers: { Authorization: `Bearer ${leagueToken}` },
      })
    : null;
  if (!leagueToken || !leaguesResponse?.ok()) {
    const leagueContext = await browser.newContext({ baseURL: "http://127.0.0.1:3010" });
    const leaguePage = await leagueContext.newPage();
    await signIn(leaguePage, LEAGUE_EMAIL);
    leagueToken = await accessToken(leaguePage);
    await leagueContext.close();
    leaguesResponse = await request.get(`${API_BASE}/v1/admin/leagues`, {
      headers: { Authorization: `Bearer ${leagueToken}` },
    });
  }
  const leagues = (await leaguesResponse.json()) as { leagues: { id: string }[] };
  const leagueId = leagues.leagues[0]?.id;
  expect(leagueId).toBeTruthy();
  const detail = (await request
    .get(`${API_BASE}/v1/admin/leagues/${leagueId}`, {
      headers: { Authorization: `Bearer ${leagueToken}` },
    })
    .then((r) => r.json())) as { members: { id: string; name: string }[] };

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

  await page.goto(`/orgs/${clubB?.id}/overview`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  await expect(page.getByText(clubA?.name ?? "missing-club")).toHaveCount(0);
});
