import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError, NetworkError } from "@sm/api-client";
import type {
  OrgActivityItem,
  OrgDetail,
  SeasonDetail,
  SeasonPayments,
  SeasonRegistrationsResponse,
  SeasonSchedule,
} from "@sm/contracts";
import { describe, expect, it } from "vitest";
import { mapPortalFailure } from "../src/lib/portal-gate";
import { overviewActivityLine } from "../src/overview/overview-activity";
import { portalTabHref } from "../src/overview/overview-links";
import {
  closeDateLabel,
  dateTileParts,
  eventTitle,
  mapOverviewView,
  noTeamDetail,
  overviewFailureKind,
  registrationLabel,
} from "../src/overview/overview-view";

const activity = (overrides: Partial<OrgActivityItem> = {}): OrgActivityItem => ({
  id: "1",
  at: "2027-01-02T12:00:00.000Z",
  actor: { kind: "adult", name: "Alex Rivera", isMe: true },
  action: "registration.created",
  subject: null,
  changes: [],
  method: null,
  season: { name: "Fall 2027" },
  division: null,
  team: null,
  copied: null,
  staff: null,
  registration: {
    childName: "Alex Rivera",
    divisionName: null,
    fromDivisionName: null,
    closeDate: null,
    teamName: null,
    fromTeamName: null,
  },
  ...overrides,
});

describe("overview view mapping", () => {
  it("uses API totals and payment counts as returned", () => {
    const view = mapOverviewView({
      org: {
        staff: {
          seasonId: "11111111-1111-4111-8111-111111111111",
          seasonName: "Fall 2027",
          roleKey: "head_coach",
          count: 3,
          teamsWithout: 1,
          teamCount: 4,
        },
      } as OrgDetail,
      season: {
        registration: {
          state: "open",
          closedReason: null,
          closeDate: "2027-07-15",
          link: null,
          shareLine: null,
          registeredCount: 8,
          needsDivisionCount: 2,
          version: 1,
          updatedAt: null,
          updatedBy: null,
          can: {
            open: false,
            close: true,
            changeCloseDate: true,
            share: true,
            seeRegistrations: true,
          },
        },
      } as SeasonDetail,
      registrations: {
        total: 8,
        noTeamTotal: 3,
        needsDivision: [],
      } as unknown as SeasonRegistrationsResponse,
      payments: {
        summary: {
          paid: { count: 5, totalCents: 75000 },
          unpaid: { count: 2, owedCents: 30000 },
          refunded: { count: 1, totalCents: 15000 },
        },
      } as SeasonPayments,
      schedule: {
        items: [
          {
            id: "22222222-2222-4222-8222-222222222222",
            version: 1,
            kind: "practice",
            date: "2027-08-03",
            startTime: "18:00",
            endTime: "19:30",
            arriveTime: null,
            location: "Oakridge Field 1",
            opponent: null,
            homeAway: null,
            notes: null,
            cancelled: null,
            changed: null,
            ended: false,
            team: { id: "33333333-3333-4333-8333-333333333333", name: "3rd-4th" },
            division: { id: "44444444-4444-4444-8444-444444444444", name: "3rd-4th" },
          },
        ],
      } as unknown as SeasonSchedule,
      scheduleSummary: { toCome: 4, cancelledToCome: 1 },
      activity: [activity()],
    });

    expect(view.kpis).toEqual({
      registeredAthletes: 8,
      needsDivision: 2,
      noTeam: 3,
      paid: 5,
      unpaid: 2,
      refunded: 1,
    });
    expect(view.registration?.state).toBe("open");
    expect(view.events).toHaveLength(1);
    expect(view.activity[0]?.line).not.toContain("Alex Rivera");
    expect(view.staff?.teamsWithout).toBe(1);
  });

  it("names actions without child details", () => {
    const line = overviewActivityLine(activity());
    expect(line).toContain("sign-up");
    expect(line).not.toContain("Alex Rivera");
  });

  it("maps registration labels, date tiles and event titles", () => {
    expect(registrationLabel("not_opened")).toBe("Not opened");
    expect(registrationLabel("open")).toBe("Open");
    expect(registrationLabel("closed")).toBe("Closed");
    expect(dateTileParts("2027-08-03")).toEqual({ month: "AUG", day: "3" });
    expect(closeDateLabel("2027-07-15")).toContain("2027");
    expect(noTeamDetail(1)).not.toBe(noTeamDetail(3));
    expect(
      eventTitle({
        kind: "game",
        opponent: "Westlake",
        homeAway: "home",
        team: { name: "JV Navy" },
      } as SeasonSchedule["items"][number]),
    ).toContain("Westlake");
  });

  it("links Overview to sign-ups and schedules, and hides tabs that are still stubs", () => {
    expect(portalTabHref("org", "overview")).toBe("/orgs/org/overview");
    expect(portalTabHref("org", "registrations")).toBe("/orgs/org/registrations");
    expect(portalTabHref("org", "schedules")).toBe("/orgs/org/schedules");
    expect(portalTabHref("org", "finance")).toBeNull();
  });
});

describe("overview error mapping", () => {
  it("maps 404 and 403 to denied, and network failures to error", () => {
    expect(mapPortalFailure(new ApiError(404, "not_found"))).toBe("denied");
    expect(mapPortalFailure(new ApiError(403, "not_found"))).toBe("denied");
    expect(mapPortalFailure(new NetworkError())).toBe("error");
    expect(overviewFailureKind(new ApiError(404, "not_found"))).toBe("denied");
    expect(overviewFailureKind(new NetworkError())).toBe("error");
  });
});

describe("overview API access", () => {
  it("does not call /v1/ with raw fetch", () => {
    const dir = fileURLToPath(new URL("../src/overview", import.meta.url));
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".ts") && !name.endsWith(".tsx")) continue;
      const text = readFileSync(join(dir, name), "utf8");
      expect(text).not.toMatch(/fetch\([^)]*\/v1\//);
    }
  });
});
