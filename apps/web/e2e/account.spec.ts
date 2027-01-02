import { expect, type Page, test } from "@playwright/test";
import { restoreSignedIn, savedAccessToken, saveSignedIn } from "./signed-in";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COADMIN_EMAIL = process.env.PORTAL_E2E_COADMIN_EMAIL ?? "marcus.reyes@example.com";
const COACH_EMAIL = process.env.PORTAL_E2E_COACH_EMAIL ?? "ray.dawson@example.com";
const LEAGUE_EMAIL = process.env.PORTAL_E2E_LEAGUE_EMAIL ?? "carla.mendez@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const SUPPORT = "mailto:support@getsideline360.com";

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

test("an Org Admin opens profile, notifications and help", async ({ page, request }) => {
  await signIn(page, ADMIN_EMAIL);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.locator(".sidefootlink")).toHaveAttribute("href", SUPPORT);

  await page.locator(".profbtn").click();
  await page.getByRole("menuitem", { name: "My Profile" }).click();
  await expect(page.getByRole("heading", { name: "My Profile" })).toBeVisible();
  await expect(page.getByText("Email", { exact: true })).toBeVisible();

  const token = await accessToken(page);
  const me = (await request
    .get(`${API_BASE}/v1/me`, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.json())) as { profile: { phone: string; firstName: string; lastName: string } };
  const original = me.profile.phone;
  const nextPhone = original === "+15125550199" ? "+15125550198" : "+15125550199";

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Mobile Phone").fill(nextPhone);
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();

  await request.patch(`${API_BASE}/v1/me`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    data: { phone: original },
  });

  await page.getByRole("button", { name: "Notifications" }).click();
  await page.getByRole("link", { name: "View all notifications" }).click();
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  const unread = page.locator(".acct-row.unread").first();
  if (await unread.count()) {
    await unread.click();
  }

  await page.locator(".profbtn").click();
  await page.getByRole("menuitem", { name: "Help & Support" }).click();
  await expect(page.getByRole("heading", { name: "Help & Support" })).toBeVisible();
  await expect(page.getByRole("link", { name: "support@getsideline360.com" })).toHaveAttribute(
    "href",
    SUPPORT,
  );
  await expect(page.locator("[data-help-copy='waiting']")).toBeVisible();
  await page.locator("[data-help-copy='waiting'] summary").click();
  await expect(
    page.getByText("Questions and answers will appear here once they are approved."),
  ).toBeVisible();
});

test("a Coach opening account routes sees no access and no child data", async ({ page }) => {
  const childCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/v1/children") || url.includes("/rosters") || url.includes("/teams/")) {
      childCalls.push(url);
    }
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto("/orgs/00000000-0000-4000-8000-000000000001/profile");
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  expect(childCalls).toEqual([]);
});

test("an admin of club A opening club B account routes never loads club B", async ({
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

  const clubBCalls: string[] = [];
  page.on("request", (req) => {
    if (clubB?.id && req.url().startsWith(API_BASE) && req.url().includes(clubB.id)) {
      clubBCalls.push(req.url());
    }
  });

  await page.goto(`/orgs/${clubB?.id}/profile`);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto(`/orgs/${clubB?.id}/notifications`);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto(`/orgs/${clubB?.id}/help`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  expect(clubBCalls).toEqual([]);
});
