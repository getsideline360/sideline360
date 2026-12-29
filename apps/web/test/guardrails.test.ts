import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("web guardrails", () => {
  it("marks the root and signed-in pages as force-dynamic", () => {
    expect(read("src/app/layout.tsx")).toMatch(/export const dynamic = ["']force-dynamic["']/);
    expect(read("src/app/page.tsx")).toMatch(/export const dynamic = ["']force-dynamic["']/);
    expect(read("src/app/denied/page.tsx")).toMatch(/export const dynamic = ["']force-dynamic["']/);
  });

  it("does not use Server Actions", () => {
    const files = [
      "src/app/page.tsx",
      "src/app/layout.tsx",
      "src/components/SignInForm.tsx",
      "src/components/ModeToggle.tsx",
    ];
    for (const file of files) {
      expect(read(file)).not.toMatch(/["']use server["']/);
    }
  });

  it("sends authenticated API calls through the shared client", () => {
    expect(read("src/lib/api.ts")).toMatch(/@sm\/api-client/);
    expect(read("src/app/page.tsx")).toMatch(/createServerApiClient/);
    expect(read("src/app/page.tsx")).not.toMatch(/\bfetch\(/);
  });
});
