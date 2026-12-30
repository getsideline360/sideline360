import { describe, expect, it } from "vitest";
import { modeFromUserChoice } from "../src/lib/mode";

describe("Light/Dark choice", () => {
  it("lets the user's choice win over a workspace default", () => {
    expect(modeFromUserChoice("light", "dark")).toBe("light");
    expect(modeFromUserChoice("dark", "light")).toBe("dark");
  });

  it("uses the workspace default only when the user has not chosen", () => {
    expect(modeFromUserChoice(undefined, "dark")).toBe("dark");
  });
});
