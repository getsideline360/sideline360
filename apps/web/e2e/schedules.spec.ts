import { expect, type Page, test } from "@playwright/test";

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

async function requireStack() {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
  const dbUrl =
    process.env.PORTAL_E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  if (![API_BASE, MAILPIT, supabase, dbUrl].every(isLoopback)) {
    test.skip(true, "schedules e2e runs only on localhost");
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
  const previousId = (await mailFor(email))[0]?.ID ?? null;
  for (let attempt = 0; attempt < 3; attempt++) {
    await send.click();
    const codeField = page.getByLabel(/code/i);
    try {
      await codeField.waitFor({ state: "visible", timeout: 8_000 });
      break;
    } catch {
      if (attempt === 2) throw new Error("could not send a sign-in code");
      await page.waitForTimeout(65_000);
    }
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

test("an Org Admin can filter, add, edit, and cancel a practice", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Schedules & Venues" }).click();
  await expect(page.getByRole("heading", { name: /schedules/i })).toBeVisible();
  await expect(
    page
      .locator(".schedrow")
      .first()
      .or(page.getByRole("heading", { name: /nothing on the schedule|no events match/i })),
  ).toBeVisible();

  while (
    (await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).count()) > 0
  ) {
    await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await page
      .getByRole("dialog", { name: /delete this event/i })
      .getByRole("button", { name: /^delete$/i })
      .click();
    await expect(page.getByText(/event deleted/i)).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
  }

  const team = page.getByLabel("Team");
  await expect(team.locator("option").nth(1)).toBeAttached();
  const value = await team.locator("option").nth(1).getAttribute("value");
  if (value) await team.selectOption(value);
  await expect(team).toHaveValue(value ?? "");

  await page.getByRole("button", { name: /add event/i }).click();
  const addDrawer = page.getByRole("dialog", { name: /add event/i });
  await expect(addDrawer).toBeVisible();
  await addDrawer.getByRole("button", { name: "Practice", exact: true }).click();
  const location = addDrawer.getByLabel(/location/i);
  await location.fill("Oakridge Practice Field");
  await addDrawer.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/event saved/i)).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();

  await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).first().click();
  const eventDrawer = page.getByRole("dialog").filter({ hasText: /practice/i });
  await expect(eventDrawer).toBeVisible();
  await eventDrawer.getByRole("button", { name: /^edit$/i }).click();
  const editDrawer = page.getByRole("dialog", { name: /edit event/i });
  await editDrawer.getByLabel(/start time/i).fill("18:15");
  await editDrawer.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/schedule saved/i)).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).first().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /cancel event/i })
    .click();
  await page
    .getByRole("dialog", { name: /cancel this event/i })
    .getByRole("button", { name: /^cancel event$/i })
    .click();
  await expect(page.getByText(/event cancelled/i)).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).first(),
  ).toBeVisible();

  await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).first().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  await page
    .getByRole("dialog", { name: /delete this event/i })
    .getByRole("button", { name: /^delete$/i })
    .click();
  await expect(page.getByText(/event deleted/i)).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();

  while (
    (await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).count()) > 0
  ) {
    await page.locator(".schedrow").filter({ hasText: "Oakridge Practice Field" }).first().click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await page
      .getByRole("dialog", { name: /delete this event/i })
      .getByRole("button", { name: /^delete$/i })
      .click();
    await expect(page.getByText(/event deleted/i)).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
  }
});

test("a Coach opening Schedules sees no access and no roster data", async ({ page }) => {
  const leaked: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (
      url.includes("/v1/") &&
      (url.includes("/schedule") || url.includes("/rosters") || url.includes("/children"))
    ) {
      leaked.push(url);
    }
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto("/orgs/11111111-1111-4111-8111-111111111111/schedules");
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  expect(leaked).toEqual([]);
});

test("an admin of club A cannot load club B schedules", async ({ page, request }) => {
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
  await signIn(page, ADMIN_EMAIL);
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
    if (clubB?.id && req.url().includes("/v1/") && req.url().includes(clubB.id)) {
      clubBCalls.push(req.url());
    }
  });

  await page.goto(`/orgs/${clubB?.id}/schedules`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  expect(clubBCalls).toEqual([]);
});
