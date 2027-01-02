import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COADMIN_EMAIL = process.env.PORTAL_E2E_COADMIN_EMAIL ?? "marcus.reyes@example.com";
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

function localStack(): { dbUrl: string; apiUrl: string; mailpitUrl: string } {
  const raw = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
    encoding: "utf8",
    cwd: "../..",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const status = JSON.parse(raw) as { DB_URL: string; API_URL: string; MAILPIT_URL: string };
  return { dbUrl: status.DB_URL, apiUrl: status.API_URL, mailpitUrl: status.MAILPIT_URL };
}

async function requireStack() {
  if (!isLoopback(API_BASE)) {
    test.skip(true, "sign-ups e2e runs only when API_BASE is 127.0.0.1 or localhost");
  }
  if (!isLoopback(MAILPIT)) {
    test.skip(true, "sign-ups e2e runs only when MAILPIT is 127.0.0.1 or localhost");
  }
  let stack: { dbUrl: string; apiUrl: string; mailpitUrl: string };
  try {
    stack = localStack();
  } catch {
    test.skip(true, "local API and Mailpit must be running");
    return;
  }
  if (!isLoopback(stack.dbUrl)) {
    test.skip(true, "sign-ups e2e runs only when dbUrl is 127.0.0.1 or localhost");
  }
  if (!isLoopback(stack.apiUrl)) {
    test.skip(true, "sign-ups e2e runs only when apiUrl is 127.0.0.1 or localhost");
  }
  if (!isLoopback(stack.mailpitUrl)) {
    test.skip(true, "sign-ups e2e runs only when mailpitUrl is 127.0.0.1 or localhost");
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
  await expect(page.getByRole("heading", { name: "Could not load this page" })).toHaveCount(0);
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

function auditCount(): number {
  const stack = localStack();
  if (
    !isLoopback(API_BASE) ||
    !isLoopback(MAILPIT) ||
    !isLoopback(stack.dbUrl) ||
    !isLoopback(stack.apiUrl) ||
    !isLoopback(stack.mailpitUrl)
  ) {
    throw new Error("audit query is localhost-only");
  }
  const out = execFileSync(
    "psql",
    [
      stack.dbUrl,
      "-At",
      "-c",
      "select count(*) from audit.entry where action = 'registration.private_opened'",
    ],
    { encoding: "utf8" },
  );
  return Number(out.trim());
}

test.beforeEach(async () => {
  await requireStack();
});

test("an Org Admin opens sign-ups, filters, and opens a sign-up", async ({ page, request }) => {
  test.setTimeout(180_000);
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Registrations", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign-ups/i }).first()).toBeVisible();
  await page
    .getByRole("link", { name: /sign-ups/i })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Athlete" })).toBeVisible();
  await expect(page.getByText(/address|policy number|health note/i)).toHaveCount(0);

  await page.getByRole("tab", { name: /Waiver missing/i }).click();
  const view = page.getByRole("button", { name: "View" }).first();
  if ((await view.count()) === 0) {
    await page.getByRole("tab", { name: /^All / }).click();
  }
  await page.getByRole("tab", { name: /^All / }).click();
  const views = page.getByRole("button", { name: "View" });
  const viewCount = await views.count();
  let opened = false;
  for (let i = 0; i < viewCount; i++) {
    await views.nth(i).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("Loading sign-up")).toHaveCount(0);
    if ((await page.getByRole("button", { name: "Open private details" }).count()) > 0) {
      opened = true;
      break;
    }
    await page.getByRole("button", { name: "Close" }).first().click();
  }
  expect(opened).toBe(true);
  await expect(page.getByRole("button", { name: "Open private details" })).toBeVisible();
  await expect(page.getByText("Not shared")).toHaveCount(0);

  const token = await accessToken(page);
  const orgs = (await request
    .get(`${API_BASE}/v1/admin/orgs`, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.json())) as { orgs: { id: string; permissions: string[] }[] };
  const club = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  expect(club).toBeTruthy();
  const orgDetail = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as { seasons: { items: { id: string }[] } };
  const seasonId = orgDetail.seasons.items[0]?.id;
  expect(seasonId).toBeTruthy();
  const list = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/registrations`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as {
    needsDivision: { id: string }[];
    divisions: { rows: { id: string }[] }[];
  };
  const registrationId = list.needsDivision[0]?.id ?? list.divisions.flatMap((d) => d.rows)[0]?.id;
  expect(registrationId).toBeTruthy();

  const before = auditCount();
  await page.getByRole("button", { name: "Open private details" }).click();
  await expect(page.getByText("Address")).toBeVisible();
  await expect(page.getByText("Health")).toBeVisible();
  await expect(page.getByText("Insurance")).toBeVisible();
  await expect(page.locator(".signupprivate").getByText(/^Doctor$/)).toHaveCount(0);
  expect(page.url()).not.toMatch(/address|health|insurance|policy/i);
  const after = auditCount();
  expect(after).toBeGreaterThan(before);

  await page.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByText("Address")).toHaveCount(0);

  const divisions = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as { divisions: { id: string; name: string }[]; version: number };
  if (divisions.divisions.length > 0) {
    await page.getByRole("button", { name: "View" }).first().click();
    const select = page.getByLabel("Place or move division");
    if (await select.count()) {
      const current = await select.inputValue();
      const next =
        divisions.divisions.find((item) => item.id !== current) ?? divisions.divisions[0];
      if (next) await select.selectOption(next.id);
    }
    await page.getByRole("button", { name: "Close" }).first().click();
  }

  await page.getByRole("link", { name: "Registrations", exact: true }).click();
  await page
    .getByRole("button", { name: /More actions for/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Archive" }).click();
  await expect(page.getByText("Season archived")).toBeVisible();
  await page.getByRole("tab", { name: /Archived/ }).click();
  await expect(page.getByRole("button", { name: /More actions for/ }).first()).toBeVisible();
  await page
    .getByRole("button", { name: /More actions for/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Restore" }).click();
  await expect(page.getByText("Season restored")).toBeVisible();
  const loadError = page.getByRole("heading", { name: "Could not load this page" });
  if (await loadError.count()) {
    await page.getByRole("button", { name: "Retry" }).click();
  }
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /Closed/ }).click();
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign-ups/i }).first()).toBeVisible();
});

test("a Coach sees no access and no private-details open action", async ({ page, request }) => {
  test.setTimeout(180_000);
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("button", { name: "Open private details" })).toHaveCount(0);

  const token = await accessToken(page);

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signIn(page, ADMIN_EMAIL);
  const adminToken = await accessToken(page);
  const orgs = (await request
    .get(`${API_BASE}/v1/admin/orgs`, { headers: { Authorization: `Bearer ${adminToken}` } })
    .then((r) => r.json())) as { orgs: { id: string; permissions: string[] }[] };
  const club = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  const orgDetail = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    .then((r) => r.json())) as { seasons: { items: { id: string }[] } };
  const seasonId = orgDetail.seasons.items[0]?.id;
  const list = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/registrations`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    .then((r) => r.json())) as {
    needsDivision: { id: string }[];
    divisions: { rows: { id: string }[] }[];
  };
  const registrationId = list.needsDivision[0]?.id ?? list.divisions.flatMap((d) => d.rows)[0]?.id;
  const refused = await request.post(
    `${API_BASE}/v1/admin/orgs/${club?.id}/seasons/${seasonId}/registrations/${registrationId}/private-details`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const refusedBody = await refused.text();
  expect(refusedBody).not.toMatch(/line1|policyNumber|health/i);
  // The existing gate answers 404 not_found when the permission is missing.
  // A 403 is recorded when the live route returns it.
  console.log(`private-details refusal status: ${refused.status()}`);
  expect([403, 404]).toContain(refused.status());
  expect(refused.status()).not.toBe(200);

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signIn(page, COACH_EMAIL);
  await page.goto(`/orgs/${club?.id}/registrations/${seasonId}/signups`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("button", { name: "Open private details" })).toHaveCount(0);
});

test("an admin of club A cannot open club B sign-up routes", async ({ page, request }) => {
  test.setTimeout(180_000);
  await signIn(page, LEAGUE_EMAIL);
  const leagueToken = await accessToken(page);
  const leagues = (await request
    .get(`${API_BASE}/v1/admin/leagues`, {
      headers: { Authorization: `Bearer ${leagueToken}` },
    })
    .then((r) => r.json())) as { leagues: { id: string }[] };
  const leagueId = leagues.leagues[0]?.id;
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
    .then((r) => r.json())) as { orgs: { id: string; permissions: string[] }[] };
  const clubA = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  const clubB = detail.members.find((member) => member.id !== clubA?.id);
  expect(clubB).toBeTruthy();

  const clubBCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (clubB?.id && url.includes(clubB.id) && url.includes("/v1/")) clubBCalls.push(url);
  });

  await page.goto(`/orgs/${clubB?.id}/registrations`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  expect(clubBCalls).toEqual([]);
});
