import { describe, expect, it } from "vitest";
import {
  liveSyncActive,
  portalNavCounts,
  portalProfileName,
  portalProfileRole,
  registrationsNavCount,
} from "../src/lib/portal-shell";

describe("portal profile", () => {
  it("uses the profile name when the API returns one", () => {
    expect(
      portalProfileName({
        email: "alex.rivera@example.com",
        profile: {
          firstName: "Alex",
          lastName: "Rivera",
          phone: "+14155550100",
          ageConfirmedAt: "2026-01-01T00:00:00.000Z",
        },
      }),
    ).toBe("Alex Rivera");
  });

  it("falls back to the email when the profile is missing", () => {
    expect(portalProfileName({ email: "alex.rivera@example.com", profile: null })).toBe(
      "alex.rivera@example.com",
    );
  });

  it("labels an Org Admin from staff.manage and hides the role otherwise", () => {
    expect(portalProfileRole(["staff.manage", "staff.read"])).toBe("Org Admin");
    expect(portalProfileRole(["registrations.read"])).toBeNull();
  });
});

describe("portal nav counts", () => {
  it("shows a registrations count only when season detail includes one", () => {
    expect(registrationsNavCount({ registration: { registeredCount: 12 } })).toBe(12);
    expect(registrationsNavCount({ registration: null })).toBeNull();
    expect(registrationsNavCount(undefined)).toBeNull();
    expect(portalNavCounts(12)).toEqual({ registrations: 12 });
    expect(portalNavCounts(null)).toEqual({});
  });
});

describe("live sync", () => {
  it("is active only when health reports the API reachable", () => {
    expect(liveSyncActive(true)).toBe(true);
    expect(liveSyncActive(false)).toBe(false);
    expect(liveSyncActive(null)).toBe(false);
  });
});
