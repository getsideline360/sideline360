import { describe, expect, it } from "vitest";
import { light } from "../src/index";
import { pilotTheme, resolvePreferredMode, SAMPLE_CLUB } from "../src/pilot";
import { buildOrgTheme, getTheme } from "../src/theme";

describe("pilot theme (134)", () => {
  it("keeps the existing light look for the rest of the app", () => {
    expect(light.name).toBe("light");
    expect(light.color.background).toBe("#F3F1EC");
  });

  it("lets the user's Light/Dark choice win over a club default", () => {
    expect(resolvePreferredMode("dark", "light")).toBe("dark");
    expect(resolvePreferredMode("light", "dark")).toBe("light");
    expect(resolvePreferredMode(null, "dark")).toBe("dark");
  });

  it("maps light and dark tokens onto the Theme shape screens already use", () => {
    const lightPilot = pilotTheme("light");
    const darkPilot = pilotTheme("dark");
    expect(lightPilot.color.background).toBe(getTheme("light").colors.bg);
    expect(darkPilot.color.background).toBe(getTheme("dark").colors.bg);
    expect(lightPilot.color.accent).toBe("#0069FD");
    expect(darkPilot.press?.accent).toBe(getTheme("dark").colors["button-primary-pressed"]);
    expect(lightPilot.press?.disabled).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("applies club colours as accents and leaves page surfaces on the base theme", () => {
    const branded = pilotTheme("light", SAMPLE_CLUB);
    const base = getTheme("light");
    const org = buildOrgTheme(SAMPLE_CLUB.primary, SAMPLE_CLUB.secondary, "light");
    expect(branded.color.background).toBe(base.colors.bg);
    expect(branded.color.surface).toBe(base.colors.surface);
    expect(branded.color.accent).toBe(org.colors.primary);
    expect(branded.brandSurface).toBe(org.colors["brand-surface"]);
    expect(branded.color.focusRing).toBe("#0084FF");
  });

  it("returns the same object for the same mode and club, so styles can cache", () => {
    expect(pilotTheme("dark")).toBe(pilotTheme("dark"));
  });
});
