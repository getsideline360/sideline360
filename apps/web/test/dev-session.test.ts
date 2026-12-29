import { describe, expect, it } from "vitest";
import { isDevSessionActive, isDevSessionAllowed } from "../src/lib/dev-session";

describe("dev-only session", () => {
  it("is refused in production even if the cookie is present", () => {
    expect(isDevSessionAllowed("production")).toBe(false);
    expect(isDevSessionActive("1", "production")).toBe(false);
  });

  it("is allowed only outside production", () => {
    expect(isDevSessionActive("1", "development")).toBe(true);
    expect(isDevSessionActive(undefined, "development")).toBe(false);
  });
});
