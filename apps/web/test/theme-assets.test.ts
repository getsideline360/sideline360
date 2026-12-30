import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function tracked(path: string): string[] {
  return execFileSync("git", ["ls-files", "--", path], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
}

describe("theme assets", () => {
  it("does not keep committed web copies of tokens or logos", () => {
    expect(tracked("apps/web/src/app/tokens.css")).toEqual([]);
    expect(tracked("apps/web/public/logos")).toEqual([]);
  });

  it("keeps tokens and logos in packages/theme/tokens-1.5", () => {
    expect(existsSync(join(repoRoot, "packages/theme/tokens-1.5/tokens.css"))).toBe(true);
    expect(existsSync(join(repoRoot, "packages/theme/tokens-1.5/logos"))).toBe(true);
  });
});
