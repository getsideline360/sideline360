import { describe, expect, it } from "vitest";
import { isKitAllowed } from "../src/lib/dev-session";

describe("dev kit", () => {
  it("hides the kit page in production", () => {
    expect(isKitAllowed("production")).toBe(false);
    expect(isKitAllowed("development")).toBe(true);
  });
});
