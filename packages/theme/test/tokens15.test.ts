import { describe, expect, it } from "vitest";
import { light } from "../src/index";
import { buildOrgTheme, getTokenTheme, resolvePreferredMode } from "../src/tokens15";

describe("tokens 1.5.0 beside the current light theme", () => {
  it("keeps the existing light export", () => {
    expect(light.name).toBe("light");
    expect(light.color.background).toBe("#F3F1EC");
  });

  it("lets the user's Light/Dark choice win", () => {
    expect(resolvePreferredMode("light", "dark")).toBe("light");
    expect(resolvePreferredMode("dark", "light")).toBe("dark");
  });

  it("keeps club colours off the page background", () => {
    const themed = buildOrgTheme("#0F2A56", "#C0C0C0", "light");
    expect(themed.colors.bg).toBe(getTokenTheme("light").colors.bg);
    expect(themed.requestedMode).toBe("light");
  });
});
