import { ApiError, NetworkError } from "@sm/api-client";
import type { OrgSummary } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  clubIdToLoad,
  mapPortalFailure,
  PORTAL_PERMISSION,
  portalAccess,
  portalOrgs,
} from "../src/lib/portal-gate";

const clubA: OrgSummary = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Club A",
  league: null,
  permissions: ["staff.read", "staff.manage"],
};

const clubB: OrgSummary = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Club B",
  league: null,
  permissions: ["staff.read", "staff.manage"],
};

const officeOnly: OrgSummary = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Office club",
  league: null,
  permissions: ["registrations.manage", "registrations.read"],
};

describe("portal orgs", () => {
  it("keeps only clubs whose permissions include staff.manage", () => {
    expect(PORTAL_PERMISSION).toBe("staff.manage");
    expect(portalOrgs([clubA, officeOnly, clubB]).map((org) => org.id)).toEqual([
      clubA.id,
      clubB.id,
    ]);
  });

  it("does not treat a client role field as access", () => {
    const flagged = { ...officeOnly, role: "org_admin" } as OrgSummary & { role: string };
    expect(portalOrgs([flagged])).toEqual([]);
  });
});

describe("portal access", () => {
  it("denies when no club grants staff.manage", () => {
    expect(portalAccess({ orgs: [officeOnly] })).toEqual({ kind: "denied" });
    expect(portalAccess({ orgs: [] })).toEqual({ kind: "denied" });
  });

  it("opens the club chooser when more than one club grants staff.manage", () => {
    expect(portalAccess({ orgs: [clubA, officeOnly, clubB] })).toEqual({
      kind: "chooser",
      orgs: [clubA, clubB],
    });
  });

  it("opens the only staff.manage club", () => {
    expect(portalAccess({ orgs: [clubA, officeOnly] })).toEqual({
      kind: "portal",
      org: clubA,
      orgs: [clubA],
    });
  });

  it("loads a deep-linked club only when it is in the staff.manage list", () => {
    expect(portalAccess({ orgs: [clubA, clubB], orgId: clubA.id })).toEqual({
      kind: "portal",
      org: clubA,
      orgs: [clubA, clubB],
    });
    expect(portalAccess({ orgs: [clubA], orgId: clubB.id })).toEqual({ kind: "denied" });
    expect(portalAccess({ orgs: [clubA], orgId: "not-a-listed-club" })).toEqual({ kind: "denied" });
  });

  it("opens the remembered club when it is still in the staff.manage list", () => {
    expect(portalAccess({ orgs: [clubA, clubB], rememberedOrgId: clubB.id })).toEqual({
      kind: "portal",
      org: clubB,
      orgs: [clubA, clubB],
    });
  });

  it("falls back to the chooser when the remembered club is no longer accessible", () => {
    expect(
      portalAccess({
        orgs: [clubA, officeOnly],
        rememberedOrgId: clubB.id,
      }),
    ).toEqual({
      kind: "portal",
      org: clubA,
      orgs: [clubA],
    });
    const clubC: OrgSummary = {
      id: "44444444-4444-4444-8444-444444444444",
      name: "Club C",
      league: null,
      permissions: ["staff.manage"],
    };
    expect(
      portalAccess({
        orgs: [clubA, clubC],
        rememberedOrgId: clubB.id,
      }),
    ).toEqual({
      kind: "chooser",
      orgs: [clubA, clubC],
    });
  });

  it("never treats a remembered club B id as a club to load", () => {
    const access = portalAccess({ orgs: [clubA], rememberedOrgId: clubB.id });
    expect(access).toEqual({ kind: "portal", org: clubA, orgs: [clubA] });
    expect(access.kind === "portal" ? access.org.id : null).not.toBe(clubB.id);
    expect(portalAccess({ orgs: [clubA], orgId: clubB.id })).toEqual({ kind: "denied" });
  });

  it("loads no club id when a remembered club B is gone and two other clubs remain", () => {
    const clubC: OrgSummary = {
      id: "44444444-4444-4444-8444-444444444444",
      name: "Club C",
      league: null,
      permissions: ["staff.manage"],
    };
    const access = portalAccess({
      orgs: [clubA, clubC],
      rememberedOrgId: clubB.id,
    });
    expect(access.kind).toBe("chooser");
    expect(clubIdToLoad(access)).toBeNull();
  });
});

describe("portal error mapping", () => {
  it("maps 401 to sign-in", () => {
    expect(mapPortalFailure(new ApiError(401, "unauthenticated"))).toBe("sign-in");
  });

  it("maps 403 and 404 to denied", () => {
    expect(mapPortalFailure(new ApiError(403, "not_admin"))).toBe("denied");
    expect(mapPortalFailure(new ApiError(403, "not_admin"))).toBe("denied");
    expect(mapPortalFailure(new ApiError(404, "not_found"))).toBe("denied");
  });

  it("maps other failures to error", () => {
    expect(mapPortalFailure(new ApiError(500, "internal"))).toBe("error");
    expect(mapPortalFailure(new NetworkError())).toBe("error");
  });
});
