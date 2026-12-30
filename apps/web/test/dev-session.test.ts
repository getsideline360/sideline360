import { describe, expect, it } from "vitest";
import { isDevSessionActive, isDevSessionAllowed } from "../src/lib/dev-session";

describe("dev-only session", () => {
  it("is refused in production", () => {
    expect(isDevSessionAllowed("production")).toBe(false);
    expect(isDevSessionActive("production")).toBe(false);
  });

  it("is allowed only outside production", () => {
    expect(isDevSessionAllowed("development")).toBe(true);
  });
});
