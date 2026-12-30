import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isKitAllowed } from "../src/lib/dev-session";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("dev kit and primitives", () => {
  it("hides the kit page in production", () => {
    expect(isKitAllowed("production")).toBe(false);
    expect(readFileSync(join(root, "src/app/dev/kit/page.tsx"), "utf8")).toMatch(/notFound/);
    expect(readFileSync(join(root, "src/app/dev/kit/page.tsx"), "utf8")).toMatch(/isKitAllowed/);
  });

  it("maps button hover to the token hover colour", () => {
    const css = readFileSync(join(root, "src/app/primitives.css"), "utf8");
    expect(css).toMatch(/--color-primary-hover/);
    expect(css).toMatch(/--size-touch-target-min/);
    expect(css).not.toMatch(/#0084ff/i);
    expect(css).not.toMatch(/#3b82f6/i);
  });

  it("gives the date tile month a token text colour", () => {
    const css = readFileSync(join(root, "src/app/primitives.css"), "utf8");
    expect(css).toMatch(/\.dt \.m[\s\S]*--color-on-brand-surface/);
  });
});
