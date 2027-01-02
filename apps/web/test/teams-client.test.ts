import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("teams API client", () => {
  it("does not fetch /v1/ outside the shared client", () => {
    const hits = files(SRC).filter((path) => /fetch\([^)]*\/v1\//.test(readFileSync(path, "utf8")));
    expect(hits).toEqual([]);
  });

  it("keeps teams API helpers on the shared browser client", () => {
    const source = readFileSync(join(SRC, "lib", "teams-api.ts"), "utf8");
    expect(source).toContain("createBrowserApiClient");
    expect(source).not.toMatch(/fetch\(/);
  });
});
