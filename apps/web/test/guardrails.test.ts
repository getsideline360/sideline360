import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("web guardrails", () => {
  it("keeps the signed-in home page in the browser", () => {
    expect(read("src/app/page.tsx")).toMatch(/["']use client["']/);
    expect(read("src/app/page.tsx")).toMatch(/createBrowserApiClient/);
    expect(read("src/app/page.tsx")).not.toMatch(/createServerApiClient/);
  });

  it("does not use Server Actions or SSR cookie sessions", () => {
    expect(read("src/lib/supabase/browser.ts")).toMatch(/@supabase\/supabase-js/);
    expect(read("src/lib/supabase/browser.ts")).not.toMatch(/@supabase\/ssr/);
    expect(read("src/app/page.tsx")).not.toMatch(/["']use server["']/);
  });

  it("sends authenticated API calls through the shared client", () => {
    expect(read("src/lib/api.ts")).toMatch(/@sm\/api-client/);
    expect(read("src/lib/api.ts")).toMatch(/getBrowserAccessToken/);
  });
});
