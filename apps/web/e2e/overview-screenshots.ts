/**
 * Capture Oakridge Youth Overview screenshots. Uses overview-fixture.ts, which
 * deletes only recorded IDs after the localhost guard.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { Harness } from "../../../e2e/runner/harness.ts";
import {
  API_BASE,
  assertLocalOnly,
  createOverviewFixture,
  deleteRecordedIds,
  loadRecordedIds,
  localStack,
  MAILPIT,
  type OverviewFixture,
  personaCounts,
} from "./overview-fixture.ts";

const BASE = "http://127.0.0.1:3010";
const OUT = "/tmp/overview-built";
mkdirSync(OUT, { recursive: true });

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
  throw new Error(`sign-in code did not arrive for ${email}`);
}

const lastSignIn = new Map<string, number>();

async function signIn(page: Page, email: string) {
  const waitUntil = (lastSignIn.get(email) ?? 0) + 65_000;
  const waitMs = waitUntil - Date.now();
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
  await page.goto(`${BASE}/sign-in`);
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
  const code = await latestCode(email, previousId);
  await codeField.fill(code);
  await page.getByRole("button", { name: /sign in|continue|verify/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
  lastSignIn.set(email, Date.now());
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
}

async function setDark(page: Page, ready: (page: Page) => Promise<unknown>) {
  await page.context().addCookies([{ name: "sm-web-mode", value: "dark", url: BASE }]);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await ready(page);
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

async function checkHappyPathNumbers(page: Page, fixture: OverviewFixture) {
  const token = await accessToken(page);
  const headers = { Authorization: `Bearer ${token}` };
  const registrations = (await fetch(
    `${API_BASE}/v1/admin/orgs/${fixture.orgId}/seasons/${fixture.seasonId}/registrations`,
    { headers },
  ).then((r) => r.json())) as { total: number; noTeamTotal: number };
  const season = (await fetch(
    `${API_BASE}/v1/admin/orgs/${fixture.orgId}/seasons/${fixture.seasonId}`,
    { headers },
  ).then((r) => r.json())) as {
    registration: { needsDivisionCount: number; registeredCount: number } | null;
  };
  const payments = (await fetch(
    `${API_BASE}/v1/admin/orgs/${fixture.orgId}/seasons/${fixture.seasonId}/payments`,
    { headers },
  ).then((r) => r.json())) as { summary: { paid: { count: number } } };

  const shown = {
    registered: await page
      .locator(".overviewkpi")
      .filter({ hasText: "Registered Athletes" })
      .locator(".overviewkpivalue")
      .textContent(),
    needsDivision: await page
      .locator(".overviewkpi")
      .filter({ hasText: "Needs a division" })
      .locator(".overviewkpivalue")
      .textContent(),
    paid: await page
      .locator(".overviewkpi")
      .filter({ hasText: "Payments" })
      .locator(".overviewkpivalue")
      .textContent(),
    noTeam: await page
      .locator(".overviewkpi")
      .filter({ hasText: "No team" })
      .locator(".overviewkpivalue")
      .textContent(),
    hub: await page.locator(".overviewhubcount").textContent(),
  };
  const expected = {
    registered: String(registrations.total),
    needsDivision: String(season.registration?.needsDivisionCount ?? 0),
    paid: String(payments.summary.paid.count),
    noTeam: String(registrations.noTeamTotal),
    hub: String(season.registration?.registeredCount ?? 0),
  };
  console.log("api numbers", expected);
  console.log("shown numbers", shown);
  for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
    if (shown[key] !== expected[key]) {
      throw new Error(`happy path ${key} showed ${shown[key]}, API returned ${expected[key]}`);
    }
  }
  if (registrations.total < 1 || (season.registration?.needsDivisionCount ?? 0) < 1) {
    throw new Error("screenshot fixture KPIs are still empty");
  }
}

async function main() {
  const stack = localStack();
  assertLocalOnly(stack);
  const harness = new Harness(stack, API_BASE, stack.dbUrl);
  let fixture: OverviewFixture | null = null;
  const before = await personaCounts(harness);
  console.log("persona counts before", before);

  try {
    const leftover = loadRecordedIds();
    await deleteRecordedIds(harness, stack, leftover);
    fixture = await createOverviewFixture(harness);
    const browser = await chromium.launch();

    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
      const page = await context.newPage();
      await signIn(page, fixture.adminEmail);
      await page.getByText("Registered Athletes").waitFor();
      await checkHappyPathNumbers(page, fixture);
      await shot(page, "overview-1440");
      await page.setViewportSize({ width: 1024, height: 1100 });
      await shot(page, "overview-1024");
      await page.setViewportSize({ width: 768, height: 1100 });
      await shot(page, "overview-768");
      await page.setViewportSize({ width: 1440, height: 1100 });
      await setDark(page, (p) => p.getByText("Registered Athletes").waitFor());
      await shot(page, "overview-dark-1440");
      await page.setViewportSize({ width: 1024, height: 1100 });
      await shot(page, "overview-dark-1024");
      await page.setViewportSize({ width: 768, height: 1100 });
      await shot(page, "overview-dark-768");
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
      const page = await context.newPage();
      await page.route("**/v1/admin/orgs/**/seasons/**", async (route) => {
        await new Promise((r) => setTimeout(r, 10000));
        await route.continue();
      });
      await signIn(page, fixture.adminEmail);
      await page.getByLabel("Loading overview").waitFor({ timeout: 15000 });
      await shot(page, "overview-loading-1440");
      await page.setViewportSize({ width: 1024, height: 1100 });
      await shot(page, "overview-loading-1024");
      await page.setViewportSize({ width: 768, height: 1100 });
      await shot(page, "overview-loading-768");
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
      await context.addCookies([{ name: "sm-web-mode", value: "dark", url: BASE }]);
      const page = await context.newPage();
      await page.route("**/v1/admin/orgs/**/seasons/**", async (route) => {
        await new Promise((r) => setTimeout(r, 10000));
        await route.continue();
      });
      await signIn(page, fixture.adminEmail);
      await page.getByLabel("Loading overview").waitFor({ timeout: 15000 });
      await shot(page, "overview-loading-dark-1440");
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
      const page = await context.newPage();
      await signIn(page, fixture.emptyEmail);
      await page.getByRole("heading", { name: "No season yet" }).waitFor({ timeout: 15000 });
      await shot(page, "overview-empty-1440");
      await page.setViewportSize({ width: 1024, height: 1100 });
      await shot(page, "overview-empty-1024");
      await page.setViewportSize({ width: 768, height: 1100 });
      await shot(page, "overview-empty-768");
      await page.setViewportSize({ width: 1440, height: 1100 });
      await setDark(page, (p) => p.getByRole("heading", { name: "No season yet" }).waitFor());
      await shot(page, "overview-empty-dark-1440");
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
      const page = await context.newPage();
      await page.route("**/v1/admin/orgs/**/activity**", (route) => route.abort());
      await page.route("**/v1/admin/orgs/**/seasons/**", (route) => route.abort());
      await signIn(page, fixture.adminEmail);
      await page
        .getByRole("heading", { name: "Could not load Overview" })
        .waitFor({ timeout: 15000 });
      await shot(page, "overview-error-1440");
      await page.setViewportSize({ width: 1024, height: 1100 });
      await shot(page, "overview-error-1024");
      await page.setViewportSize({ width: 768, height: 1100 });
      await shot(page, "overview-error-768");
      await page.setViewportSize({ width: 1440, height: 1100 });
      await setDark(page, (p) =>
        p.getByRole("heading", { name: "Could not load Overview" }).waitFor(),
      );
      await shot(page, "overview-error-dark-1440");
      await context.close();
    }

    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
      const page = await context.newPage();
      await signIn(page, fixture.coachEmail);
      await page.waitForURL(/\/denied/);
      await shot(page, "overview-denied-1440");
      await page.setViewportSize({ width: 1024, height: 1100 });
      await shot(page, "overview-denied-1024");
      await page.setViewportSize({ width: 768, height: 1100 });
      await shot(page, "overview-denied-768");
      await page.setViewportSize({ width: 1440, height: 1100 });
      await setDark(page, (p) => p.getByRole("heading", { name: /access|permission/i }).waitFor());
      await shot(page, "overview-denied-dark-1440");
      await context.close();
    }

    await browser.close();
    console.log("captured oakridge");
  } finally {
    try {
      const recorded = fixture
        ? {
            orgIds: fixture.orgIds,
            adultIds: fixture.adultIds,
            childIds: fixture.childIds,
          }
        : loadRecordedIds();
      await deleteRecordedIds(harness, stack, recorded);
    } catch (error) {
      console.error("cleanup failed", error);
    }
    const after = await personaCounts(harness);
    console.log("persona counts after", after);
    await harness.close();
  }
}

void main();
