import { describe, expect, it } from "vitest";
import {
  portalNavCounts,
  portalProfileName,
  portalProfileRole,
  registrationPageCount,
  registrationPageIsActive,
  registrationPageLabel,
  seasonPickerLabel,
  serviceStatusFromHealth,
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

describe("registration page count", () => {
  it("counts draft and live pages on current and upcoming seasons, including a missing registration", () => {
    expect(registrationPageIsActive(null)).toBe(true);
    expect(registrationPageIsActive({ state: "not_opened" })).toBe(true);
    expect(registrationPageIsActive({ state: "open" })).toBe(true);
    expect(registrationPageIsActive({ state: "closed" })).toBe(false);

    expect(
      registrationPageCount(
        [
          { id: "a", status: "current" },
          { id: "b", status: "upcoming" },
          { id: "c", status: "ended" },
        ],
        [
          { registration: { state: "open" } },
          { registration: null },
          { registration: { state: "open" } },
        ],
      ),
    ).toBe(2);
  });

  it("hides the badge at zero and while season details are still loading", () => {
    expect(
      registrationPageCount(
        [{ id: "a", status: "current" }],
        [{ registration: { state: "closed" } }],
      ),
    ).toBe(0);
    expect(registrationPageCount([{ id: "a", status: "upcoming" }], [undefined])).toBeNull();
    expect(portalNavCounts(0)).toEqual({});
    expect(portalNavCounts(null)).toEqual({});
    expect(portalNavCounts(4)).toEqual({ registrations: 4 });
    expect(registrationPageLabel(1)).toBe("1 registration page");
    expect(registrationPageLabel(4)).toBe("4 registration pages");
  });
});

describe("season picker label", () => {
  it("drops the Season prefix when the name already starts with Season", () => {
    expect(seasonPickerLabel("Season 1")).toBe("Season 1");
    expect(seasonPickerLabel("season 2")).toBe("season 2");
  });

  it("keeps the Season prefix for other names, including empty or whitespace", () => {
    expect(seasonPickerLabel("Fall 2027")).toBe("Season Fall 2027");
    expect(seasonPickerLabel("")).toBe("Season ");
    expect(seasonPickerLabel("   ")).toBe("Season    ");
  });
});

describe("service status", () => {
  it("reports checking, online, and unavailable from the health request", () => {
    expect(serviceStatusFromHealth({ pending: true, fetching: true, reachable: undefined })).toBe(
      "checking",
    );
    expect(serviceStatusFromHealth({ pending: false, fetching: false, reachable: true })).toBe(
      "online",
    );
    expect(serviceStatusFromHealth({ pending: false, fetching: false, reachable: false })).toBe(
      "unavailable",
    );
  });
});
