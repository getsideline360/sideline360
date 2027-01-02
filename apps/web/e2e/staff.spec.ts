import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const COADMIN_EMAIL = process.env.PORTAL_E2E_COADMIN_EMAIL ?? "marcus.reyes@example.com";
const COACH_EMAIL = process.env.PORTAL_E2E_COACH_EMAIL ?? "ray.dawson@example.com";
const LEAGUE_EMAIL = process.env.PORTAL_E2E_LEAGUE_EMAIL ?? "carla.mendez@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

// Pinned Oakridge Youth screenshot fixture. Look up by these IDs; create only when missing.
// Reset only through the API on these IDs. Do not delete by name or email prefix.
const PINNED_FIXTURE = {
  orgId: "15f42e98-efdd-4b6a-a7b8-78340310bbc0",
  leagueId: "5ee4d56e-50e9-4c61-83e6-d3e88b9cc086",
  seasonId: "02719187-ebd0-4579-a7fa-35d813dffefb",
  teamNavy: "2c80aa6e-47ac-4b09-9b71-c02b94eb8b1d",
  teamWhite: "7d963858-2193-41fd-8c84-be5141a34b50",
  teamFlag: "dc576b96-5ba6-44a7-96ff-d0bc9a955537",
  adminId: "2295686b-7f92-475f-8f60-28de01f773ef",
  jordanId: "78a38eb9-4a14-45b6-a34b-f95cef01c77a",
  caseyId: "19b8a40b-9a10-4a3a-97fb-44a261d7642e",
  morganId: "ae6347b3-98f2-4653-90ac-20a2f08c6551",
  rileyId: "8de912b8-34ce-440e-b59b-8b3cb5145887",
  samId: "54915d17-c547-4c4c-81b6-96c2b4463fe2",
  openInviteId: "21521521-0000-4000-8000-00000000a215",
} as const;

type RecordedCleanup = {
  token: string | null;
  orgId: string | null;
  seasonId: string | null;
  inviteId: string | null;
  adultId: string | null;
  teamId: string | null;
  assignmentId: string | null;
};

const recorded: RecordedCleanup = {
  token: null,
  orgId: null,
  seasonId: null,
  inviteId: null,
  adultId: null,
  teamId: null,
  assignmentId: null,
};

function resetRecorded() {
  recorded.token = null;
  recorded.orgId = null;
  recorded.seasonId = null;
  recorded.inviteId = null;
  recorded.adultId = null;
  recorded.teamId = null;
  recorded.assignmentId = null;
}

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
  if (!isLoopback(API_BASE) || !isLoopback(MAILPIT)) {
    test.skip(true, "staff e2e runs only when API and Mailpit are 127.0.0.1 or localhost");
  }
  try {
    const raw = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
      encoding: "utf8",
      cwd: "../..",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const status = JSON.parse(raw) as {
      API_URL: string;
      DB_URL: string;
      MAILPIT_URL: string;
    };
    if (
      !isLoopback(status.DB_URL) ||
      !isLoopback(status.API_URL) ||
      !isLoopback(status.MAILPIT_URL)
    ) {
      test.skip(true, "staff e2e runs only when the local stack URLs are loopback");
    }
  } catch {
    test.skip(true, "local API and Mailpit must be running");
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
  let previousId = (await mailFor(email))[0]?.ID ?? null;
  await page.getByRole("button", { name: /email|code|send/i }).click();
  const codeField = page.getByLabel(/code/i);
  const sendFailed = page.getByText("Could not send a code. Try again.");
  await Promise.race([
    codeField.waitFor({ state: "visible", timeout: 8_000 }),
    sendFailed.waitFor({ state: "visible", timeout: 8_000 }),
  ]).catch(() => undefined);
  if (await sendFailed.isVisible().catch(() => false)) {
    await new Promise((r) => setTimeout(r, 61_000));
    previousId = (await mailFor(email))[0]?.ID ?? null;
    await page.getByRole("button", { name: /email|code|send/i }).click();
    await codeField.waitFor({ state: "visible", timeout: 8_000 });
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

async function adminClub(page: Page, request: { get: typeof fetch }) {
  const token = await accessToken(page);
  const orgs = (await request
    .get(`${API_BASE}/v1/admin/orgs`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as { orgs: { id: string; name: string; permissions: string[] }[] };
  const club = orgs.orgs.find((org) => org.permissions.includes("staff.manage"));
  if (!club) throw new Error("no staff.manage club");
  return { token, club };
}

test.beforeEach(async () => {
  test.setTimeout(120_000);
  resetRecorded();
  expect(PINNED_FIXTURE.orgId).toHaveLength(36);
  await requireStack();
});

test.afterEach(async ({ request }) => {
  if (!recorded.token) return;
  const headers = { Authorization: `Bearer ${recorded.token}` };
  if (recorded.inviteId) {
    await request.post(`${API_BASE}/v1/admin/invites/${recorded.inviteId}/revoke`, { headers });
  }
  if (
    recorded.orgId &&
    recorded.seasonId &&
    recorded.teamId &&
    recorded.assignmentId &&
    recorded.adultId
  ) {
    const person = (await request
      .get(`${API_BASE}/v1/admin/orgs/${recorded.orgId}/people/${recorded.adultId}`, { headers })
      .then((r) => r.json())) as {
      seasons?: { assignments: { assignmentId: string; version: number }[] }[];
    };
    const current = person.seasons
      ?.flatMap((season) => season.assignments)
      .find((assignment) => assignment.assignmentId === recorded.assignmentId);
    if (current) {
      await request.post(
        `${API_BASE}/v1/admin/orgs/${recorded.orgId}/seasons/${recorded.seasonId}/teams/${recorded.teamId}/staff/${recorded.assignmentId}/remove`,
        { headers, data: { expectedVersion: current.version } },
      );
    }
  }
  resetRecorded();
});

test("an Org Admin manages staff invites and team assignment", async ({ page, request }) => {
  test.setTimeout(120_000);
  await signIn(page, ADMIN_EMAIL);
  const { token, club } = await adminClub(page, request);
  await page.goto(`/orgs/${club.id}/coaches`);
  await expect(page.getByRole("heading", { name: /coaches/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /invite coach/i })).toBeVisible();
  await expect(page.getByText(/staff and open invites/)).toBeVisible();

  recorded.token = token;
  recorded.orgId = club.id;
  const inviteEmail = `oak215-staff-${Date.now()}@example.com`;
  await page.getByRole("button", { name: /invite coach/i }).click();
  await page.getByLabel("Name").fill("Jordan Hale");
  await page.getByLabel("Email").fill(inviteEmail);
  await page.getByLabel("Position").selectOption("assistant");
  await page.getByRole("button", { name: "Send Invite", exact: true }).click();
  const inviteLink = page.getByRole("textbox", { name: "Invite link" });
  await expect(inviteLink).toBeVisible();
  const inviteUrl = await inviteLink.inputValue();
  expect(inviteUrl.length).toBeGreaterThan(8);
  await page.getByRole("button", { name: /^done$/i }).click();
  await expect(page.locator(".staffrow.invite", { hasText: "Jordan Hale" })).toHaveCount(1);

  const staff = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club.id}/staff`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as {
    invites: { inviteId: string; inviteeName: string }[];
    people: {
      adultId: string;
      firstName: string;
      lastName: string;
      assignments: { teamId: string; position: "head" | "assistant" | null }[];
    }[];
    seasonId: string | null;
  };
  const created = staff.invites.find((invite) => invite.inviteeName === "Jordan Hale");
  expect(created).toBeTruthy();
  recorded.inviteId = created?.inviteId ?? null;
  recorded.seasonId = staff.seasonId;

  const season = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club.id}/seasons/${staff.seasonId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as {
    divisions: { teams: { id: string; name: string; archived: unknown }[] }[];
  };
  const teams = season.divisions.flatMap((division) =>
    division.teams.filter((team) => !team.archived),
  );
  const person =
    staff.people.find((row) =>
      row.assignments.some(
        (assignment) => assignment.position === "assistant" || assignment.position === "head",
      ),
    ) ??
    staff.people.find((row) => row.assignments.length > 0) ??
    staff.people[0];
  expect(person).toBeTruthy();
  const targetTeam =
    teams.find(
      (team) => !person?.assignments.some((assignment) => assignment.teamId === team.id),
    ) ?? teams[0];
  expect(targetTeam).toBeTruthy();

  await page.getByText(`${person?.firstName} ${person?.lastName}`).first().click();
  await expect(
    page.getByRole("heading", { name: `${person?.firstName} ${person?.lastName}` }),
  ).toBeVisible();
  const drawer = page.getByRole("dialog", { name: `${person?.firstName} ${person?.lastName}` });
  await drawer.locator("#staff-add-team").selectOption(targetTeam?.id ?? "");
  await drawer.locator("#staff-add-role").selectOption({ label: "Coach" });
  const addPosition = drawer.locator("#staff-add-position");
  if (await addPosition.count()) {
    await addPosition.selectOption("assistant");
  }
  recorded.adultId = person?.adultId ?? null;
  recorded.teamId = targetTeam?.id ?? null;
  await drawer.getByRole("button", { name: /^add team$/i }).click();
  const afterAdd = (await request
    .get(`${API_BASE}/v1/admin/orgs/${club.id}/people/${person?.adultId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    .then((r) => r.json())) as {
    seasons: { assignments: { assignmentId: string; teamId: string }[] }[];
  };
  recorded.assignmentId =
    afterAdd.seasons
      .flatMap((season) => season.assignments)
      .find((assignment) => assignment.teamId === targetTeam?.id)?.assignmentId ?? null;
  const added = drawer.locator(".staffassignrow", { hasText: targetTeam?.name ?? "missing-team" });
  await expect(added).toBeVisible();
  await added.getByRole("button", { name: /actions for/i }).click();
  await added.getByRole("button", { name: /remove from team/i }).click();
  await page
    .getByRole("dialog", { name: "Remove from team" })
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(added).toHaveCount(0);
  recorded.assignmentId = null;

  await drawer.getByRole("button", { name: "Close", exact: true }).last().click();
  if (created) {
    const row = page.locator(".staffrow.invite", { hasText: "Jordan Hale" });
    if ((await row.count()) > 0) {
      await row.getByRole("button", { name: /revoke/i }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Revoke", exact: true }).click();
    }
    await request.post(`${API_BASE}/v1/admin/invites/${created.inviteId}/revoke`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    recorded.inviteId = null;
  }
  await expect(page.getByText("Jordan Hale")).toHaveCount(0);
});

test("a Coach cannot reach staff management", async ({ page }) => {
  const staffCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/staff") || url.includes("/people/") || url.includes("/invites")) {
      staffCalls.push(url);
    }
  });
  await signIn(page, COACH_EMAIL);
  await expect(page).toHaveURL(/\/denied/);
  await page.goto("/orgs/00000000-0000-4000-8000-000000000099/coaches");
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByRole("heading", { name: /access|permission/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /invite coach/i })).toHaveCount(0);
  expect(staffCalls).toEqual([]);
});

test("an admin of club A opening club B coaches never loads club B staff", async ({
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
  const { club: clubA } = await adminClub(page, request);
  const clubB = detail.members.find((member) => member.id !== clubA.id);
  expect(clubB).toBeTruthy();

  const clubBCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (clubB && url.startsWith(API_BASE) && url.includes(clubB.id)) clubBCalls.push(url);
  });
  await page.goto(`/orgs/${clubB?.id}/coaches`);
  await expect(page).toHaveURL(/\/denied/);
  await expect(page.getByText(clubB?.name ?? "missing-club")).toHaveCount(0);
  expect(clubBCalls).toEqual([]);
});
