import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COACH_EMAIL = process.env.PORTAL_E2E_COACH_EMAIL ?? "ray.dawson@example.com";
const LEAGUE_EMAIL = process.env.PORTAL_E2E_LEAGUE_EMAIL ?? "carla.mendez@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const TEAM_PREFIX = "oak213-";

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

function localStack(): { dbUrl: string; apiUrl: string; mailpitUrl: string } | null {
  try {
    const raw = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
      encoding: "utf8",
      cwd: "../..",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const status = JSON.parse(raw) as { API_URL: string; DB_URL: string; MAILPIT_URL: string };
    return { dbUrl: status.DB_URL, apiUrl: status.API_URL, mailpitUrl: status.MAILPIT_URL };
  } catch {
    return null;
  }
}

async function requireStack() {
  if (!isLoopback(API_BASE) || !isLoopback(MAILPIT)) {
    test.skip(true, "teams e2e runs only when API and Mailpit are localhost");
  }
  const stack = localStack();
  if (!stack) {
    test.skip(true, "local API and Mailpit must be running");
    return;
  }
  if (!isLoopback(stack.dbUrl) || !isLoopback(stack.apiUrl) || !isLoopback(stack.mailpitUrl)) {
    test.skip(true, "teams e2e runs only when the database, API, and Mailpit are localhost");
  }
  try {
    const health = await fetch(`${API_BASE}/healthz`);
    const mail = await fetch(`${MAILPIT}/api/v1/messages?limit=1`);
    test.skip(!health.ok || !mail.ok, "local API and Mailpit must be running");
  } catch {
    test.skip(true, "local API and Mailpit must be running");
  }
}

async function mailFor(email: string): Promise<{ ID: string; Created?: string }[]> {
  const list = (await fetch(`${MAILPIT}/api/v1/messages?limit=200`).then((r) => r.json())) as {
    messages?: { ID: string; Created?: string; To: { Address: string }[] }[];
  };
  return (list.messages ?? [])
    .filter((m) => m.To.some((t) => t.Address.toLowerCase() === email.toLowerCase()))
    .sort((a, b) => Date.parse(b.Created ?? "") - Date.parse(a.Created ?? ""));
}

async function waitForOtpWindow(email: string) {
  const newest = (await mailFor(email))[0];
  if (!newest?.Created) return;
  const age = Date.now() - new Date(newest.Created).getTime();
  if (age < 61_000) {
    await new Promise((resolve) => setTimeout(resolve, 61_000 - age));
  }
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
  await waitForOtpWindow(email);
  const previousId = (await mailFor(email))[0]?.ID ?? null;
  await page.getByRole("button", { name: /email|code|send/i }).click();
  const sendFailed = page.getByText("Could not send a code. Try again.");
  const codeField = page.getByLabel(/code/i);
  await Promise.race([
    sendFailed.waitFor({ timeout: 10_000 }).catch(() => undefined),
    codeField.waitFor({ timeout: 10_000 }).catch(() => undefined),
  ]);
  if (await sendFailed.isVisible().catch(() => false)) {
    await new Promise((resolve) => setTimeout(resolve, 61_000));
    await page.getByRole("button", { name: /email|code|send/i }).click();
  }
  const code = await latestCode(email, previousId);
  await page.getByLabel(/code/i).fill(code);
  await page.getByRole("button", { name: /sign in|continue|verify/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
}

async function deleteRecordedTeam(
  token: string,
  recorded: { orgId: string; seasonId: string; teamId: string },
) {
  if (!isLoopback(API_BASE) || !isLoopback(MAILPIT)) {
    throw new Error("refusing to delete: API or Mailpit is not localhost");
  }
  const stack = localStack();
  if (
    !stack ||
    !isLoopback(stack.dbUrl) ||
    !isLoopback(stack.apiUrl) ||
    !isLoopback(stack.mailpitUrl)
  ) {
    throw new Error("refusing to delete: database, API, or Mailpit is not localhost");
  }
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const season = (await fetch(
    `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}`,
    { headers },
  ).then((r) => r.json())) as {
    divisions?: {
      teams: { id: string; name: string; version: number; archived: unknown }[];
    }[];
  };
  const team = season.divisions
    ?.flatMap((division) => division.teams)
    .find((item) => item.id === recorded.teamId);
  if (!team) return;
  const regs = (await fetch(
    `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}/registrations`,
    { headers },
  ).then((r) => r.json())) as {
    divisions?: { rows: { id: string; team: { id: string } | null }[] }[];
  };
  for (const row of regs.divisions?.flatMap((group) => group.rows) ?? []) {
    if (row.team?.id !== team.id) continue;
    const detail = (await fetch(
      `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}/registrations/${row.id}`,
      { headers },
    ).then((r) => r.json())) as { version: number };
    await fetch(
      `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}/registrations/${row.id}/team`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ expectedVersion: detail.version, teamId: null }),
      },
    );
  }
  let version = team.version;
  if (team.archived) {
    const restored = (await fetch(
      `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}/teams/${team.id}/restore`,
      { method: "POST", headers, body: JSON.stringify({ expectedVersion: version }) },
    ).then((r) => r.json())) as {
      divisions?: { teams: { id: string; version: number }[] }[];
    };
    version =
      restored.divisions?.flatMap((division) => division.teams).find((item) => item.id === team.id)
        ?.version ?? version;
  }
  await fetch(
    `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}/teams/${team.id}/delete`,
    { method: "POST", headers, body: JSON.stringify({ expectedVersion: version }) },
  );
}

async function sweepPrefixTeams(page: Page) {
  const token = await accessToken(page);
  const orgs = (await fetch(`${API_BASE}/v1/admin/orgs`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json())) as {
    orgs: { id: string; permissions: string[] }[];
  };
  const club = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  if (!club) return;
  const detail = (await fetch(`${API_BASE}/v1/admin/orgs/${club.id}`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json())) as {
    seasons?: { items?: { id: string }[] } | { id: string }[];
  };
  const seasons = Array.isArray(detail.seasons) ? detail.seasons : (detail.seasons?.items ?? []);
  for (const season of seasons) {
    const view = (await fetch(`${API_BASE}/v1/admin/orgs/${club.id}/seasons/${season.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json())) as {
      divisions?: { teams: { id: string; name: string }[] }[];
    };
    const recorded = (view.divisions ?? [])
      .flatMap((division) => division.teams)
      .filter((team) => team.name.startsWith(TEAM_PREFIX))
      .map((team) => team.id);
    for (const teamId of recorded) {
      await deleteRecordedTeam(token, { orgId: club.id, seasonId: season.id, teamId });
    }
  }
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

test.describe.configure({ mode: "serial" });

let createdTeam: { orgId: string; seasonId: string; teamId: string } | null = null;

test.beforeEach(async () => {
  test.setTimeout(240_000);
  await requireStack();
});

test.afterEach(async ({ page }) => {
  if (!createdTeam) return;
  const recorded = createdTeam;
  createdTeam = null;
  const token = await accessToken(page).catch(() => null);
  if (!token) return;
  await deleteRecordedTeam(token, recorded);
});

test("an Org Admin can open Teams and Rosters", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Teams & Rosters" }).click();
  await expect(page.getByRole("heading", { name: "Teams & Rosters" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Create Team/ })).toBeVisible();
});

test("an Org Admin creates a team, places a sign-up, and moves the player", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL);
  await sweepPrefixTeams(page);
  await page.getByRole("link", { name: "Teams & Rosters" }).click();
  await expect(page.getByRole("heading", { name: "Teams & Rosters" })).toBeVisible();

  await page.getByRole("tab", { name: /Sign-Ups/ }).click();
  const firstSignup = page.locator(".teams-signup").first();
  test.skip((await firstSignup.count()) === 0, "seed needs an unassigned sign-up");
  const playerName = ((await firstSignup.locator("strong").textContent()) ?? "").trim();
  await firstSignup.click();
  const placeSelect = page.getByLabel("Place on team");
  await expect(placeSelect).toBeVisible();
  const divisionName =
    ((await page.locator(".psd-meta").textContent()) ?? "").split("·").at(-1)?.trim() ?? "";
  await page.locator(".psd-foot").getByRole("button", { name: "Close", exact: true }).click();

  const teamName = `${TEAM_PREFIX}${Date.now()}`;
  await page.getByRole("tab", { name: /Teams/ }).click();
  await page.getByRole("button", { name: /Create Team/ }).click();
  await page.getByLabel("Team name").fill(teamName);
  if (divisionName) {
    await page.locator("#team-division").selectOption({ label: divisionName });
  }
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" && response.url().includes("/teams") && response.ok(),
  );
  await page.getByRole("button", { name: "Save" }).click();
  const createdBody = (await (await created).json()) as {
    organizationId?: string;
    id?: string;
    divisions?: { teams: { id: string; name: string }[] }[];
  };
  const teamId = createdBody.divisions
    ?.flatMap((division) => division.teams)
    .find((team) => team.name === teamName)?.id;
  const orgMatch = page.url().match(/\/orgs\/([0-9a-f-]{36})\//);
  if (teamId && createdBody.id && orgMatch?.[1]) {
    createdTeam = { orgId: orgMatch[1], seasonId: createdBody.id, teamId };
  }
  await expect(page.getByText(teamName)).toBeVisible();

  await page.getByRole("tab", { name: /Sign-Ups/ }).click();
  await page.locator(".teams-signup").filter({ hasText: playerName }).click();
  const teamValue = await page
    .getByLabel("Place on team")
    .locator("option")
    .filter({ hasText: teamName })
    .getAttribute("value");
  expect(teamValue).toBeTruthy();
  await page.getByLabel("Place on team").selectOption(teamValue as string);
  await page.getByRole("button", { name: "Assign to Team" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }

  await page.getByRole("tab", { name: /Teams/ }).click();
  await page
    .locator(".teams-row")
    .filter({ hasText: teamName })
    .getByRole("button", { name: "View Roster" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const player = page.locator(".teams-player").first();
  await expect(player).toBeVisible();
  await player.click();
  const teamSelect = page.locator("#player-team");
  const options = teamSelect.locator("option");
  const count = await options.count();
  let movedTo: string | null = null;
  for (let i = 0; i < count; i++) {
    const label = ((await options.nth(i).textContent()) ?? "").trim();
    const value = await options.nth(i).getAttribute("value");
    if (value && !label.includes(teamName) && label !== "No team") {
      movedTo = value;
      break;
    }
  }
  expect(movedTo).toBeTruthy();
  await teamSelect.selectOption(movedTo as string);
  await page.getByRole("button", { name: "Save team" }).click();
  await expect(page.locator("#player-team")).toHaveCount(0);
  await page.locator(".psd-foot").getByRole("button", { name: "Close", exact: true }).click();

  await page.getByPlaceholder("Search teams, coaches, athletes…").fill(playerName);
  await page.getByRole("button", { name: "View Roster" }).first().click();
  await page.locator(".teams-player").filter({ hasText: playerName }).click();
  await expect(page.locator("#player-team")).toBeVisible();
  await page.locator("#player-team").selectOption("");
  await page.getByRole("button", { name: "Save team" }).click();
  await expect(page.locator("#player-team")).toHaveCount(0);
  await page.getByPlaceholder("Search teams, coaches, athletes…").fill("");
  await page.locator(".psd-foot").getByRole("button", { name: "Close", exact: true }).click();

  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }
  const teamRow = page.locator(".teams-row").filter({ hasText: teamName });
  await teamRow.scrollIntoViewIfNeeded();
  await teamRow.getByRole("button", { name: `Team actions for ${teamName}` }).click();
  await page.getByRole("button", { name: "Archive team…" }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(teamRow).toContainText("Archived");
  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }
  await teamRow.scrollIntoViewIfNeeded();
  await teamRow.getByRole("button", { name: `Team actions for ${teamName}` }).click();
  await teamRow.getByRole("button", { name: "Restore team" }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(teamRow).not.toContainText("Archived");
  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }
  await teamRow.scrollIntoViewIfNeeded();
  await teamRow.getByRole("button", { name: `Team actions for ${teamName}` }).click();
  await teamRow.getByRole("button", { name: "Delete team…" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(teamName)).toHaveCount(0);
});

test("a Coach opening Teams and Rosters sees no access and no roster data", async ({ page }) => {
  const childCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/registrations") || url.includes("/roster") || url.includes("/teams/")) {
      childCalls.push(url);
    }
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto("/orgs/00000000-0000-4000-8000-000000000000/teams");
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  expect(childCalls).toEqual([]);
});

test("an admin of club A opening club B teams never loads club B", async ({ page, request }) => {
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
    if (clubB && req.url().includes(clubB.id)) clubBCalls.push(req.url());
  });
  await page.goto(`/orgs/${clubB?.id}/teams`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  expect(clubBCalls.filter((url) => url.includes("/v1/"))).toEqual([]);
});
