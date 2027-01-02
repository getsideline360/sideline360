import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";

const STATE_DIR = "/tmp/sm-web-e2e-sessions";

type StoredState = {
  origins?: { origin: string; localStorage: { name: string; value: string }[] }[];
};

function stateFile(email: string): string {
  const safe = email.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return join(STATE_DIR, `${safe}.json`);
}

/** Reuse a session this run already opened for the same address. */
export async function restoreSignedIn(page: Page, email: string): Promise<boolean> {
  const path = stateFile(email);
  if (!existsSync(path)) return false;
  const state = JSON.parse(readFileSync(path, "utf8")) as StoredState;
  const origin = state.origins?.find((item) => item.localStorage.length > 0);
  if (!origin) return false;
  await page.goto("/sign-in");
  await page.evaluate((entries) => {
    for (const entry of entries) localStorage.setItem(entry.name, entry.value);
  }, origin.localStorage);
  await page.goto("/");
  try {
    await page.waitForFunction(
      () => {
        if (location.pathname.startsWith("/sign-in")) return "sign-in";
        const heading = document.querySelector("h1, h2");
        const text = heading?.textContent ?? "";
        if (!text || text === "Checking access" || text === "Checking sign-in") return "";
        return "ready";
      },
      undefined,
      { timeout: 8_000 },
    );
  } catch {
    return false;
  }
  return !page.url().includes("/sign-in");
}

/** Access token from a session this run already saved. */
export function savedAccessToken(email: string): string | null {
  const path = stateFile(email);
  if (!existsSync(path)) return null;
  const state = JSON.parse(readFileSync(path, "utf8")) as StoredState;
  for (const origin of state.origins ?? []) {
    for (const entry of origin.localStorage) {
      if (!entry.value.includes("access_token")) continue;
      try {
        const parsed = JSON.parse(entry.value) as { access_token?: string };
        if (parsed.access_token) return parsed.access_token;
      } catch {
        // Session storage is not always JSON at the top level.
      }
    }
  }
  return null;
}

export async function saveSignedIn(page: Page, email: string): Promise<void> {
  mkdirSync(STATE_DIR, { recursive: true });
  const state = await page.context().storageState();
  writeFileSync(stateFile(email), `${JSON.stringify(state)}\n`);
}
