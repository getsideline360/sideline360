import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ApiError, NetworkError } from "@sm/api-client";
import type { MeResponse, NoticeItem } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  draftFromView,
  fieldErrorsFromApi,
  filterNotices,
  formatPhoneForDisplay,
  MARK_ALL_PARTIAL_FAILURE,
  mapAccountFailure,
  markNoticesReadLimited,
  normalizePhoneInput,
  noticeHref,
  noticeRows,
  profileViewFromMe,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
  unreadFilterLabel,
  validateProfileDraft,
} from "../src/lib/account";

const me: MeResponse = {
  authUserId: "11111111-1111-4111-8111-111111111111",
  email: "dana.whitfield@example.com",
  profile: {
    firstName: "Dana",
    lastName: "Whitfield",
    phone: "+15125550100",
    ageConfirmedAt: "2026-01-01T00:00:00.000Z",
  },
  admin: { orgCount: 1, leagueCount: 0, receivesUpdates: true },
  teams: { count: 0, memberOrgCount: 0 },
};

const notice = (overrides: Partial<NoticeItem> = {}): NoticeItem => ({
  id: "22222222-2222-4222-8222-222222222222",
  kind: "admin_joined",
  audience: "admin",
  createdAt: "2026-06-01T12:00:00.000Z",
  readAt: null,
  childId: null,
  inviteId: null,
  organizationId: "33333333-3333-4333-8333-333333333333",
  adminInviteId: null,
  params: { subjectName: "Marcus Reyes", orgName: "Oakridge Youth" },
  target: { type: "admin_org", organizationId: "33333333-3333-4333-8333-333333333333" },
  ...overrides,
});

describe("profile mapping", () => {
  it("maps the signed-in admin name, email and phone", () => {
    expect(profileViewFromMe(me, "Org Admin")).toMatchObject({
      fullName: "Dana Whitfield",
      email: "dana.whitfield@example.com",
      phoneDisplay: "(512) 555-0100",
      roleLabel: "Org Admin",
    });
  });

  it("returns null when the account has no profile yet", () => {
    expect(profileViewFromMe({ ...me, profile: null })).toBeNull();
  });

  it("accepts a typed US phone and rejects a blank name", () => {
    const view = profileViewFromMe(me);
    expect(view).not.toBeNull();
    if (!view) return;
    const draft = draftFromView(view);
    expect(validateProfileDraft({ ...draft, phone: "(512) 555-0199" })).toEqual({
      ok: true,
      body: { firstName: "Dana", lastName: "Whitfield", phone: "+15125550199" },
    });
    expect(validateProfileDraft({ ...draft, firstName: "  " }).ok).toBe(false);
  });
});

describe("phone helpers", () => {
  it("formats and normalises US numbers", () => {
    expect(formatPhoneForDisplay("+15125550100")).toBe("(512) 555-0100");
    expect(normalizePhoneInput("5125550100")).toBe("+15125550100");
    expect(normalizePhoneInput("not a phone")).toBeNull();
  });
});

describe("notice mapping", () => {
  it("filters unread rows and never opens a child target", () => {
    const rows = noticeRows(
      [
        notice(),
        notice({
          id: "44444444-4444-4444-8444-444444444444",
          readAt: "2026-06-01T13:00:00.000Z",
          target: { type: "child", childId: "55555555-5555-4555-8555-555555555555" },
        }),
      ],
      "33333333-3333-4333-8333-333333333333",
      () => "A notice",
      Date.parse("2026-06-01T12:10:00.000Z"),
    );
    expect(filterNotices(rows, "unread")).toHaveLength(1);
    expect(rows[1]?.href).toBeNull();
    expect(
      noticeHref({ type: "child", childId: "55555555-5555-4555-8555-555555555555" }, "x"),
    ).toBe(null);
    expect(
      noticeHref(
        { type: "admin_org", organizationId: "33333333-3333-4333-8333-333333333333" },
        "33333333-3333-4333-8333-333333333333",
      ),
    ).toBe("/orgs/33333333-3333-4333-8333-333333333333/overview");
  });
});

describe("account error mapping", () => {
  it("maps conflict, missing, invalid and network failures", () => {
    expect(mapAccountFailure(new ApiError(409, "edit_conflict"))).toBe("conflict");
    expect(mapAccountFailure(new ApiError(404, "not_found"))).toBe("denied");
    expect(mapAccountFailure(new ApiError(400, "bad_request"))).toBe("invalid");
    expect(mapAccountFailure(new NetworkError())).toBe("error");
    expect(mapAccountFailure(new ApiError(401, "unauthenticated"))).toBe("sign-in");
  });

  it("reads field errors from the API envelope", () => {
    expect(
      fieldErrorsFromApi(new ApiError(400, "bad_request", { phone: "Enter a valid phone." })),
    ).toEqual({ phone: "Enter a valid phone." });
  });
});

describe("mark all read", () => {
  it("keeps at most five reads in flight", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const ids = Array.from({ length: 12 }, (_, index) => `notice-${index}`);
    const result = await markNoticesReadLimited(ids, async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 20));
      inFlight -= 1;
    });
    expect(result).toEqual({ succeeded: 12, failed: 0 });
    expect(maxInFlight).toBeLessThanOrEqual(5);
    expect(maxInFlight).toBeGreaterThan(1);
  });

  it("reports a partial failure and still finishes the other reads", async () => {
    const marked: string[] = [];
    const result = await markNoticesReadLimited(["a", "b", "c"], async (id) => {
      if (id === "b") throw new Error("read failed");
      marked.push(id);
    });
    expect(result).toEqual({ succeeded: 2, failed: 1 });
    expect(marked).toEqual(["a", "c"]);
    expect(MARK_ALL_PARTIAL_FAILURE).toBe("Some notifications couldn't be marked read. Try again.");
  });
});

describe("unread filter label", () => {
  it("says the count is loaded while later pages remain", () => {
    expect(unreadFilterLabel(3, false)).toBe("3 unread loaded");
    expect(unreadFilterLabel(3, true)).toBe("Unread · 3");
  });
});

describe("support contact", () => {
  it("uses the Sideline360 support address", () => {
    expect(SUPPORT_EMAIL).toBe("support@getsideline360.com");
    expect(SUPPORT_MAILTO).toBe("mailto:support@getsideline360.com");
  });
});

describe("no raw API fetch", () => {
  it("keeps /v1 calls inside the shared client", () => {
    const root = join(import.meta.dirname, "../src");
    const files = walk(root).filter((file) => /\.(ts|tsx)$/.test(file));
    const offenders = files.filter((file) => {
      if (file.endsWith("/lib/api.ts") || file.endsWith("/lib/portal-api.ts")) return false;
      const text = readFileSync(file, "utf8");
      return /fetch\(\s*[`'"]\/v1\//.test(text) || /fetch\(\s*[`'"].*\/v1\//.test(text);
    });
    expect(offenders).toEqual([]);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
