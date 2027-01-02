import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { demoPdf } from "../../../e2e/runner/demo-pdf.ts";
import { Harness, type Persona, type StackEnv } from "../../../e2e/runner/harness.ts";
import { dobForAge, registerAs } from "../../../e2e/runner/plans-009.ts";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const SHOTS = "/opt/cursor/artifacts/212/built";
const AGE_AS_OF = "2027-08-01";
const WAIVERS = [
  { kind: "concussion", title: "Concussion information", childSigns: true, amountCents: null },
  { kind: "liability", title: "Participation agreement", childSigns: true, amountCents: null },
  { kind: "photo", title: "Photo release", childSigns: false, amountCents: null },
  { kind: "equipment", title: "Equipment return", childSigns: false, amountCents: 25000 },
] as const;

type Fixture = {
  orgId: string;
  seasonId: string;
  adminEmail: string;
  coachEmail: string;
};

let fixture: Fixture | null = null;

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
  if (!isLoopback(API_BASE)) {
    test.skip(true, "sign-up screenshots run only when API_BASE is 127.0.0.1 or localhost");
  }
  let stack: StackEnv;
  try {
    stack = localStack();
  } catch {
    test.skip(true, "local API and Mailpit must be running");
    return;
  }
  if (!isLoopback(stack.dbUrl)) {
    test.skip(true, "sign-up screenshots run only when the DB host is 127.0.0.1 or localhost");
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

async function shot(page: Page, name: string) {
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

async function saveFamily(parent: Persona, childId: string, questionsVersion: number) {
  const items = {
    address: {
      version: null,
      value: {
        line1: "18 Example Ridge Road",
        line2: null,
        city: "Oakridge",
        state: "TX",
        zip: "78000",
      },
    },
    contact_1: {
      version: null,
      value: { name: "Riley Hale", relationship: "Aunt", phone: "+14155550141" },
    },
    health: {
      version: null,
      value: { nothing: false, note: "Peanut allergy. Carries medicine in the bag." },
    },
    insurance: {
      version: null,
      value: { company: "Example Health", policyNumber: "POL-1001" },
    },
    school: {
      version: null,
      value: { school: "Oakridge Elementary", district: "Oakridge ISD" },
    },
  };
  const saved = await parent.call<{ items: Record<string, { version: number } | null> }>(
    "PUT",
    `/v1/children/${childId}/details`,
    { items },
  );
  check(saved.status === 200, `save details answered ${saved.status}`);
  const seen = Object.fromEntries(
    ["address", "contact_1", "health", "insurance", "school"].map((key) => [
      key,
      saved.body.items[key]?.version ?? null,
    ]),
  );
  if (!seen.address || !seen.contact_1 || !seen.health || !seen.insurance || !seen.school) {
    throw new Error("saved details are missing a version");
  }
  return {
    questionsVersion,
    seen,
    addressWithheld: false,
    answers: { jersey: "ym" },
  };
}

async function addWaivers(admin: Persona, orgId: string, seasonId: string) {
  const base = `/v1/admin/orgs/${orgId}`;
  for (const waiver of WAIVERS) {
    const pdf = demoPdf(waiver.title, [
      "DEMO ONLY. This is not a real waiver and has no legal effect.",
      "Oakridge Youth, Fall 2027.",
    ]);
    const res = await fetch(`${API_BASE}${base}/waiver-files`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${admin.token}`,
        "Content-Type": "application/pdf",
        "X-File-Name": encodeURIComponent(`${waiver.title}.pdf`),
      },
      body: pdf as Uint8Array<ArrayBuffer>,
    });
    check(res.status === 201, `waiver upload answered ${res.status}`);
    const { fileId } = (await res.json()) as { fileId: string };
    const set = await admin.call("PUT", `${base}/seasons/${seasonId}/waivers/${waiver.kind}`, {
      expectedVersion: 0,
      fileId,
      childSigns: waiver.childSigns,
      amountCents: waiver.amountCents,
    });
    check(set.status === 200, `set waiver answered ${set.status}`);
  }
}

async function signWaivers(parent: Persona, code: string, typedName: string) {
  type Paper = { kind: string; fileId: string; childSigns: boolean; amountCents: number | null };
  const page = await parent.post<{ waivers: Paper[] }>("/v1/registration-links/lookup", { code });
  check(page.status === 200, `link lookup answered ${page.status}`);
  const papers = [];
  for (const { kind, fileId, childSigns, amountCents } of page.body.waivers) {
    const opened = await parent.post("/v1/registration-links/waiver", { code, fileId });
    check(opened.status === 200, `opening a waiver answered ${opened.status}`);
    const signed = kind !== "photo";
    papers.push({
      kind,
      fileId,
      childAsked: childSigns,
      amountCents,
      answer: signed ? "signed" : "declined",
      typedName: signed ? typedName : null,
      childTypedName: null,
      childTooYoung: signed && childSigns,
    });
  }
  return { wordingVersion: "waiver.sign.v1", papers };
}

async function createFixture(): Promise<Fixture> {
  const stack = localStack();
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    const orgId = await harness.createOrg(null, "Oakridge Youth");
    const adminEmail = `oakridge-admin-${randomUUID()}@example.test`;
    const admin = await harness.firstAdmin(orgId, adminEmail, { first: "Jordan", last: "Hale" });
    const season = await harness.createSeason(admin, orgId, {
      name: "Fall 2027",
      sport: "tackle_football",
      startDate: "2027-08-03",
      endDate: "2027-11-14",
      ageAsOf: AGE_AS_OF,
    });
    fixture = { orgId, seasonId: season.id, adminEmail, coachEmail: "" };
    const k2 = await harness.addDivision(admin, orgId, season.id, {
      name: "K–2nd",
      rangeFrom: 0,
      rangeTo: 2,
    });
    const mid = await harness.addDivision(admin, orgId, season.id, {
      name: "3rd–4th",
      rangeFrom: 3,
      rangeTo: 4,
    });
    const fifth = await harness.addDivision(admin, orgId, season.id, {
      name: "5th",
      rangeFrom: 5,
      rangeTo: 5,
    });
    const hawks = await harness.addTeam(admin, orgId, season.id, mid.id, "Oakridge Hawks");
    await harness.addTeam(admin, orgId, season.id, k2.id, "Oakridge Kites");
    await harness.addTeam(admin, orgId, season.id, fifth.id, "Oakridge Falcons");

    const base = `/v1/admin/orgs/${orgId}`;
    const fee = await admin.post(`${base}/seasons/${season.id}/fees/amount`, {
      expectedVersion: null,
      amountCents: 15000,
    });
    check(fee.status === 200, `set fee answered ${fee.status}`);
    const asked = await admin.call("PUT", `${base}/seasons/${season.id}/questions`, {
      expectedVersion: 0,
      items: ["school", "insurance", "jersey"],
    });
    check(asked.status === 200, `set questions answered ${asked.status}`);
    const questions = await admin.get<{ version: number }>(
      `${base}/seasons/${season.id}/questions`,
    );
    check(questions.status === 200, `questions read answered ${questions.status}`);

    const opened = await admin.post<{ registration: { link: string } }>(
      `${base}/seasons/${season.id}/registration/open`,
      { expectedVersion: null, closeDate: "2027-11-01" },
    );
    check(opened.status === 200, `open registration answered ${opened.status}`);
    const code = /r#c=([A-Za-z0-9_-]{22})$/.exec(opened.body.registration.link)?.[1];
    check(Boolean(code), "the registration link carries a code");

    const enrol = async (input: {
      parentFirst: string;
      parentLast: string;
      childFirst: string;
      childLast: string;
      age: number;
      grade: string;
      divisionId: string | null;
      teamId?: string;
      paid?: boolean;
      details?: boolean;
      signs?: boolean;
    }) => {
      const parent = await harness.adult(
        `oakridge-${input.childFirst.toLowerCase()}-${randomUUID()}@example.test`,
        { first: input.parentFirst, last: input.parentLast },
      );
      const child = await harness.createChild(
        parent,
        { first: input.childFirst, last: input.childLast },
        dobForAge(AGE_AS_OF, input.age),
      );
      const details = input.details
        ? await saveFamily(parent, child.id, questions.body.version)
        : undefined;
      const signatures = input.signs
        ? await signWaivers(parent, code as string, `${input.parentFirst} ${input.parentLast}`)
        : undefined;
      const registrationId = await registerAs(
        parent,
        code as string,
        child.id,
        input.grade,
        input.divisionId,
        details,
        signatures,
      );
      if (input.teamId) {
        const detail = await admin.get<{ version: number }>(
          `${base}/seasons/${season.id}/registrations/${registrationId}`,
        );
        check(detail.status === 200, `registration read answered ${detail.status}`);
        const placed = await admin.post(
          `${base}/seasons/${season.id}/registrations/${registrationId}/team`,
          { expectedVersion: detail.body.version, teamId: input.teamId },
        );
        check(placed.status === 200, `put on team answered ${placed.status}`);
      }
      if (input.paid) {
        const marked = await admin.post(
          `${base}/seasons/${season.id}/payments/${registrationId}/mark`,
          { method: "cash", note: null },
        );
        check(marked.status === 200, `mark paid answered ${marked.status}`);
      }
      return registrationId;
    };

    await enrol({
      parentFirst: "Morgan",
      parentLast: "Ellis",
      childFirst: "Morgan",
      childLast: "Ellis",
      age: 8,
      grade: "3",
      divisionId: mid.id,
      details: true,
    });
    await enrol({
      parentFirst: "Casey",
      parentLast: "Nguyen",
      childFirst: "Casey",
      childLast: "Nguyen",
      age: 9,
      grade: "4",
      divisionId: mid.id,
      paid: true,
    });
    await enrol({
      parentFirst: "Taylor",
      parentLast: "Kim",
      childFirst: "Taylor",
      childLast: "Kim",
      age: 8,
      grade: "3",
      divisionId: null,
    });

    await addWaivers(admin, orgId, season.id);

    await enrol({
      parentFirst: "Sam",
      parentLast: "Rivera",
      childFirst: "Alex",
      childLast: "Rivera",
      age: 8,
      grade: "3",
      divisionId: mid.id,
      teamId: hawks.id,
      paid: true,
      details: true,
      signs: true,
    });
    await enrol({
      parentFirst: "Riley",
      parentLast: "Patel",
      childFirst: "Riley",
      childLast: "Patel",
      age: 8,
      grade: "3",
      divisionId: mid.id,
      signs: true,
    });
    await enrol({
      parentFirst: "Quinn",
      parentLast: "Brooks",
      childFirst: "Quinn",
      childLast: "Brooks",
      age: 6,
      grade: "1",
      divisionId: k2.id,
      paid: true,
      signs: true,
    });
    await enrol({
      parentFirst: "Avery",
      parentLast: "Shah",
      childFirst: "Avery",
      childLast: "Shah",
      age: 10,
      grade: "5",
      divisionId: fifth.id,
      paid: true,
      signs: true,
    });
    await enrol({
      parentFirst: "Jamie",
      parentLast: "Cole",
      childFirst: "Jamie",
      childLast: "Cole",
      age: 9,
      grade: "4",
      divisionId: mid.id,
      paid: true,
      signs: true,
    });

    const coachEmail = `oakridge-coach-${randomUUID()}@example.test`;
    const coach = await harness.adult(coachEmail, { first: "Pat", last: "Nguyen" });
    await harness.addCoach(orgId, admin, coach, { teamId: hawks.id });

    fixture = { orgId, seasonId: season.id, adminEmail, coachEmail };
    return fixture;
  } finally {
    await harness.close();
  }
}

async function cleanupFixture() {
  if (!fixture) return;
  const stack = localStack();
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    const admin = await harness.existing(fixture.adminEmail, { first: "Jordan", last: "Hale" });
    const base = `/v1/admin/orgs/${fixture.orgId}/seasons/${fixture.seasonId}`;
    const list = await admin.get<{
      needsDivision: { id: string }[];
      divisions: { rows: { id: string }[] }[];
    }>(`${base}/registrations`);
    if (list.status === 200) {
      const ids = [
        ...list.body.needsDivision.map((row) => row.id),
        ...list.body.divisions.flatMap((group) => group.rows.map((row) => row.id)),
      ];
      for (const id of ids) {
        const detail = await admin.get<{ version: number }>(`${base}/registrations/${id}`);
        if (detail.status !== 200) continue;
        await admin.post(`${base}/registrations/${id}/remove`, {
          expectedVersion: detail.body.version,
        });
      }
    }
    const season = await admin.get<{
      version: number;
      divisions: { id: string; version: number; teams: { id: string; version: number }[] }[];
    }>(`${base}`);
    if (season.status === 200) {
      for (const division of season.body.divisions) {
        for (const team of division.teams) {
          await admin.post(`${base}/teams/${team.id}/delete`, { expectedVersion: team.version });
        }
        await admin.post(`${base}/divisions/${division.id}/remove`, {
          expectedVersion: division.version,
        });
      }
      const latest = await admin.get<{ version: number }>(`${base}`);
      if (latest.status === 200) {
        const deleted = await admin.post(`${base}/delete`, {
          expectedVersion: latest.body.version,
        });
        if (deleted.status !== 200 && deleted.status !== 204) {
          await harness.seasonCommandAs(admin, fixture.orgId, fixture.seasonId, "archive");
        }
      }
    }
  } finally {
    fixture = null;
    await harness.close();
  }
}

test.beforeEach(async () => {
  await requireStack();
});

test.afterAll(async () => {
  await cleanupFixture();
});

test("Oakridge Youth screenshots for the sign-ups screens", async ({ page }) => {
  test.setTimeout(240_000);
  const club = await createFixture();
  await signIn(page, club.adminEmail);
  await expect(page.getByText("Oakridge Youth").first()).toBeVisible();
  await page.getByRole("link", { name: "Registrations", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign-ups/i }).first()).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "hub-1440");
  await page
    .getByRole("button", { name: /More actions for/ })
    .first()
    .click();
  await expect(page.getByRole("menuitem", { name: "View sign-ups" })).toBeVisible();
  await shot(page, "hub-menu-1440");
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  await expect(page.getByRole("heading", { name: /Delete / })).toBeVisible();
  await shot(page, "hub-delete-1440");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.setViewportSize({ width: 1024, height: 900 });
  await shot(page, "hub-1024");
  await page.setViewportSize({ width: 768, height: 900 });
  await shot(page, "hub-768");
  await page.setViewportSize({ width: 1440, height: 900 });

  await page
    .getByRole("link", { name: /sign-ups/i })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Athlete" })).toBeVisible();
  await expect(page.getByText("Alex Rivera")).toBeVisible();
  await shot(page, "signups-1440");
  await page.setViewportSize({ width: 1024, height: 900 });
  await shot(page, "signups-1024");
  await page.setViewportSize({ width: 768, height: 900 });
  await shot(page, "signups-768");
  await page.setViewportSize({ width: 1440, height: 900 });

  await page
    .context()
    .addCookies([{ name: "sm-web-mode", value: "dark", url: "http://127.0.0.1:3010" }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Athlete" })).toBeVisible();
  await shot(page, "signups-dark-1440");
  await page.getByRole("button", { name: "View" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Loading sign-up")).toHaveCount(0);
  await shot(page, "drawer-dark-1440");
  await page.getByRole("button", { name: "Close" }).first().click();
  await page.getByRole("link", { name: "Registrations", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Registrations", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign-ups/i }).first()).toBeVisible();
  await shot(page, "hub-dark-1440");
  await page
    .context()
    .addCookies([{ name: "sm-web-mode", value: "light", url: "http://127.0.0.1:3010" }]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.goto(`/orgs/${club.orgId}/registrations/${club.seasonId}/signups`);
  await expect(page.getByRole("heading", { name: "Sign-ups" })).toBeVisible();
  await page.getByRole("button", { name: "Alex Rivera" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Loading sign-up")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open private details" })).toBeVisible();
  await shot(page, "drawer-1440");
  await page.setViewportSize({ width: 1024, height: 900 });
  await shot(page, "drawer-1024");
  await page.setViewportSize({ width: 768, height: 900 });
  await shot(page, "drawer-768");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Open private details" }).click();
  await expect(page.getByText("Address")).toBeVisible();
  await expect(page.getByText("Health")).toBeVisible();
  await expect(page.getByText("Insurance")).toBeVisible();
  await shot(page, "private-open-1440");
  await page.getByRole("button", { name: "Close" }).first().click();

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signIn(page, club.coachEmail);
  await expect(page).toHaveURL(/\/denied/);
  await shot(page, "denied-1440");
});
