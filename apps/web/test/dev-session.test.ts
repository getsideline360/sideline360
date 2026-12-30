import { describe, expect, it } from "vitest";
import { isDevSessionAllowed, isKitAllowed, readDevSession } from "../src/lib/dev-session";

describe("dev-only session", () => {
  it("refuses production even when the dev flag is set", () => {
    expect(isDevSessionAllowed("production", "1")).toBe(false);
    expect(isKitAllowed("production")).toBe(false);
  });

  it("requires the dev flag outside production", () => {
    expect(isDevSessionAllowed("development", undefined)).toBe(false);
    expect(isDevSessionAllowed("development", "1")).toBe(true);
  });

  it("does not read localStorage in a production build", () => {
    const store = {
      getItem() {
        throw new Error("production must not read the dev session");
      },
    };
    expect(readDevSession(store, "production", "1")).toBe(false);
  });
});
