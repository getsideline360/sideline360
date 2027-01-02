/**
 * Screenshot fixture for brief 216. Creates Oakridge Youth / Fall 2027 at runtime,
 * captures the schedules screens, then deletes only the recorded IDs in the pin.
 *
 * Run from the repo root:
 *   pnpm exec tsx apps/web/e2e/schedules-screenshots.ts
 *
 * Cleanup: full localhost guard first (API_BASE, MAILPIT, dbUrl, apiUrl, mailpitUrl),
 * harness guarded connection, FK order, triggers on, no pattern deletes, audit rows kept.
 * Undeletable IDs stay in /tmp/sched216-shot-pin.json for the next run.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import {
  assertLocal,
  cleanupShotPin,
  clearPin,
  createShotFixture,
  localStack,
  MAILPIT,
  openHarness,
  personaCount,
  readPin,
  SHOT_PIN,
  type ShotPin,
} from "./schedules-fixture";

const WEB = process.env.SCHEDULES_WEB ?? "http://127.0.0.1:3010";
const OUT = process.env.SCHEDULES_SHOT_OUT ?? "/tmp/schedules-built";
const FORBIDDEN = /boerne|chargers/i;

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
  await page.goto(`${WEB}/sign-in`);
  await page.getByLabel("Email").fill(email);
  const send = page.getByRole("button", { name: /email|code|send/i });
  const previousId = (await mailFor(email))[0]?.ID ?? null;
  for (let attempt = 0; attempt < 3; attempt++) {
    await send.click();
    try {
      await page.getByLabel(/code/i).waitFor({ state: "visible", timeout: 8_000 });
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

async function signOut(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator(".profbtn").click();
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.waitForURL(/\/sign-in/);
}

async function assertClean(page: Page) {
  const text = (await page.locator("body").textContent()) ?? "";
  if (FORBIDDEN.test(text)) throw new Error("screenshot page contains a forbidden club name");
}

async function shot(page: Page, name: string) {
  await assertClean(page);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
}

async function openSchedules(page: Page, orgId: string) {
  await page.goto(`${WEB}/orgs/${orgId}/schedules`);
  await page.getByRole("heading", { name: /schedules/i }).waitFor();
}

async function setMode(page: Page, mode: "light" | "dark") {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: mode === "dark" ? "Dark" : "Light" }).click();
  await page.waitForLoadState("networkidle");
}

async function waitForEventDrawer(page: Page) {
  await page.getByRole("dialog").waitFor();
  await page.getByRole("heading", { name: "Event Details" }).waitFor();
}

async function closeDrawer(page: Page) {
  const cancel = page.locator(".psd-foot").getByRole("button", { name: "Cancel" });
  if (await cancel.count()) {
    await cancel.click();
    return;
  }
  await page.locator(".psd-foot").getByRole("button", { name: "Close" }).click();
}

async function revealRepeatDays(page: Page) {
  const days = page.locator(".scheddays");
  if (await days.count()) await days.scrollIntoViewIfNeeded();
}

async function captureWidths(page: Page, prefix: string, widths: number[]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    if (prefix.includes("repeat")) await revealRepeatDays(page);
    await shot(page, `${prefix}-${width}-light`);
  }
}

async function captureDark(page: Page, prefix: string) {
  for (const width of [1440, 1024, 768]) {
    await page.setViewportSize({ width, height: 900 });
    if (prefix.includes("repeat")) await revealRepeatDays(page);
    await shot(page, `${prefix}-${width}-dark`);
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const stack = localStack();
  assertLocal(stack);
  const harness = openHarness(stack);
  const browser = await chromium.launch();
  let pin: ShotPin | null = null;
  try {
    const before = await personaCount(harness);
    console.log("personas_before", before);
    const leftover = readPin<ShotPin>(SHOT_PIN);
    if (leftover) {
      assertLocal(stack);
      const cleaned = await cleanupShotPin(harness, leftover);
      if (cleaned) clearPin(SHOT_PIN);
      else throw new Error("previous screenshot pin could not be deleted");
    }

    pin = await createShotFixture(harness);
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await signIn(page, pin.adminEmail);
    await openSchedules(page, pin.orgId);
    await page.locator(".schedrow").first().waitFor();

    await captureWidths(page, "list", [1440, 1024, 768]);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".schedrow").filter({ hasText: "JV Navy · Practice" }).first().click();
    await waitForEventDrawer(page);
    await captureWidths(page, "practice-drawer", [1440, 1024, 768]);
    await closeDrawer(page);

    await page.locator(".schedrow").filter({ hasText: "JV Navy vs. Westlake" }).first().click();
    await waitForEventDrawer(page);
    await captureWidths(page, "game-drawer", [1440, 1024, 768]);
    await page.getByRole("button", { name: /^edit$/i }).click();
    await page.getByRole("dialog", { name: /edit event/i }).waitFor();
    await captureWidths(page, "edit-drawer", [1440, 1024, 768]);
    await closeDrawer(page);
    await closeDrawer(page);

    await page.getByLabel("Team").selectOption(pin.navyTeamId);
    await page.getByRole("button", { name: /add event/i }).click();
    await page.getByRole("dialog", { name: /add event/i }).waitFor();
    await captureWidths(page, "add-drawer", [1440, 1024, 768]);
    await page.getByRole("button", { name: "Game", exact: true }).click();
    await captureWidths(page, "add-drawer-game", [1440, 1024, 768]);
    await page.getByRole("button", { name: "Practice", exact: true }).click();
    await page.getByRole("switch", { name: "Repeat Weekly" }).click();
    await captureWidths(page, "add-drawer-repeat", [1440, 1024, 768]);
    await closeDrawer(page);
    await page.getByLabel("Team").selectOption("");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".schedrow").filter({ hasText: "JV Navy vs. Westlake" }).first().click();
    await waitForEventDrawer(page);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /cancel event/i })
      .click();
    await page.getByRole("dialog", { name: /cancel this event/i }).waitFor();
    await captureWidths(page, "cancel-confirm", [1440, 1024, 768]);
    await page.getByRole("button", { name: "Keep it" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await page.getByRole("dialog", { name: /delete this event/i }).waitFor();
    await captureWidths(page, "delete-confirm", [1440, 1024, 768]);
    await page.getByRole("button", { name: "Keep it" }).click();
    await closeDrawer(page);

    await page.getByLabel("Team").selectOption(pin.emptyTeamId);
    await page.getByRole("heading", { name: /no events match/i }).waitFor();
    await captureWidths(page, "empty", [1440, 1024, 768]);
    await page.getByLabel("Team").selectOption("");

    await page.route("**/v1/**/schedule**", async (route) => {
      await new Promise((r) => setTimeout(r, 8_000));
      try {
        await route.continue();
      } catch {
        // The page may have already moved on.
      }
    });
    await page.goto(`${WEB}/orgs/${pin.orgId}/schedules`);
    await page.getByRole("heading", { name: /loading schedule/i }).waitFor();
    await captureWidths(page, "loading", [1440, 1024, 768]);
    await page.unroute("**/v1/**/schedule**");
    await page.locator(".schedrow").first().waitFor();

    await page.route("**/v1/**/schedule**", (route) => route.abort());
    await page.goto(`${WEB}/orgs/${pin.orgId}/schedules`);
    await page.getByRole("heading", { name: /could not load/i }).waitFor();
    await captureWidths(page, "error", [1440, 1024, 768]);
    await page.unroute("**/v1/**/schedule**");

    await setMode(page, "dark");
    await openSchedules(page, pin.orgId);
    await page.locator(".schedrow").first().waitFor();
    await captureDark(page, "list");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".schedrow").filter({ hasText: "JV Navy · Practice" }).first().click();
    await waitForEventDrawer(page);
    await captureDark(page, "practice-drawer");
    await page.setViewportSize({ width: 1440, height: 900 });
    await closeDrawer(page);
    await page.locator(".schedrow").filter({ hasText: "JV Navy vs. Westlake" }).first().click();
    await waitForEventDrawer(page);
    await captureDark(page, "game-drawer");
    await page.getByRole("button", { name: /^edit$/i }).click();
    await page.getByRole("dialog", { name: /edit event/i }).waitFor();
    await captureDark(page, "edit-drawer");
    await page.setViewportSize({ width: 1440, height: 900 });
    await closeDrawer(page);
    await closeDrawer(page);
    await page.getByLabel("Team").selectOption(pin.navyTeamId);
    await page.getByRole("button", { name: /add event/i }).click();
    await page.getByRole("dialog", { name: /add event/i }).waitFor();
    await captureDark(page, "add-drawer");
    await page.getByRole("button", { name: "Game", exact: true }).click();
    await captureDark(page, "add-drawer-game");
    await page.getByRole("button", { name: "Practice", exact: true }).click();
    await page.getByRole("switch", { name: "Repeat Weekly" }).click();
    await captureDark(page, "add-drawer-repeat");
    await page.setViewportSize({ width: 1440, height: 900 });
    await closeDrawer(page);
    await page.locator(".schedrow").filter({ hasText: "JV Navy vs. Westlake" }).first().click();
    await waitForEventDrawer(page);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /cancel event/i })
      .click();
    await page.getByRole("dialog", { name: /cancel this event/i }).waitFor();
    await captureDark(page, "cancel-confirm");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Keep it" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await page.getByRole("dialog", { name: /delete this event/i }).waitFor();
    await captureDark(page, "delete-confirm");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Keep it" }).click();
    await closeDrawer(page);
    await page.getByLabel("Team").selectOption(pin.emptyTeamId);
    await page.getByRole("heading", { name: /no events match/i }).waitFor();
    await captureDark(page, "empty");
    await page.getByLabel("Team").selectOption("");
    await page.route("**/v1/**/schedule**", (route) => route.abort());
    await page.goto(`${WEB}/orgs/${pin.orgId}/schedules`);
    await page.getByRole("heading", { name: /could not load/i }).waitFor();
    await captureDark(page, "error");
    await page.unroute("**/v1/**/schedule**");

    await setMode(page, "light");
    await signOut(page);
    await signIn(page, pin.coachEmail);
    await page.getByRole("heading", { name: /access|permission/i }).waitFor();
    await captureWidths(page, "denied", [1440, 1024, 768]);
    await setMode(page, "dark");
    await page.goto(`${WEB}/denied`);
    await page.getByRole("heading", { name: /access|permission/i }).waitFor();
    await captureDark(page, "denied");

    const after = await personaCount(harness);
    console.log("personas_after_shots", after);
  } finally {
    await browser.close();
    if (pin) {
      assertLocal(stack);
      const cleaned = await cleanupShotPin(harness, pin);
      if (cleaned) clearPin(SHOT_PIN);
    }
    const after = await personaCount(harness);
    console.log("personas_after_cleanup", after);
    await harness.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
