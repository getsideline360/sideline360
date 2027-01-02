import { ApiError, NetworkError } from "@sm/api-client";
import type { SeasonDetail, SeasonRegistrationsResponse, TeamStaffEntry } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  divisionLine,
  filterTeamRows,
  filterUnassigned,
  mapTeamsFailure,
  teamMomName,
  teamRows,
  unassignedRows,
} from "../src/lib/teams-view";

const orgId = "11111111-1111-4111-8111-111111111111";
const seasonId = "22222222-2222-4222-8222-222222222222";
const divisionA = "33333333-3333-4333-8333-333333333333";
const divisionB = "44444444-4444-4444-8444-444444444444";
const teamA = "55555555-5555-4555-8555-555555555555";
const teamB = "66666666-6666-4666-8666-666666666666";
const regA = "77777777-7777-4777-8777-777777777777";
const regB = "88888888-8888-4888-8888-888888888888";

function team(id: string, name: string, divisionId: string, archived = false) {
  return {
    id,
    name,
    divisionId,
    archived: archived ? { at: "2027-01-01T00:00:00.000Z", by: null } : null,
    version: 1,
    updatedAt: "2027-01-01T00:00:00.000Z",
    updatedBy: null,
    can: {
      edit: !archived,
      archive: !archived,
      delete: archived,
      restore: archived,
      addStaff: !archived,
    },
    playerCount: 2,
    staff: [] as TeamStaffEntry[],
  };
}

function season(): SeasonDetail {
  return {
    id: seasonId,
    organizationId: orgId,
    name: "Fall 2027",
    sport: "tackle_football",
    startDate: "2027-08-01",
    endDate: "2027-11-01",
    ageAsOf: "2027-07-31",
    status: "upcoming",
    today: "2027-01-02",
    archived: null,
    copiedFrom: null,
    version: 1,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
    updatedBy: null,
    registration: null,
    waitlist: { on: true, afterClose: false, offerDays: 3, version: 0 },
    divisions: [
      {
        id: divisionA,
        name: "3rd-4th",
        basis: "grade",
        rangeFrom: 3,
        rangeTo: 4,
        weightLimitLb: null,
        registeredCount: 2,
        noTeamCount: 1,
        placeLimit: null,
        placesHeld: 2,
        waitingCount: 0,
        version: 1,
        updatedAt: "2027-01-01T00:00:00.000Z",
        updatedBy: null,
        teams: [team(teamA, "Navy", divisionA), team(teamB, "Blue", divisionA, true)],
        teamCount: 1,
        archivedTeamCount: 1,
        can: { addTeam: true, edit: true, remove: false },
      },
      {
        id: divisionB,
        name: "5th",
        basis: "grade",
        rangeFrom: 5,
        rangeTo: 5,
        weightLimitLb: null,
        registeredCount: 0,
        noTeamCount: 0,
        placeLimit: null,
        placesHeld: 0,
        waitingCount: 0,
        version: 1,
        updatedAt: "2027-01-01T00:00:00.000Z",
        updatedBy: null,
        teams: [],
        teamCount: 0,
        archivedTeamCount: 0,
        can: { addTeam: true, edit: true, remove: true },
      },
    ],
    teamCount: 1,
    limits: { maxDivisions: 30, maxTeamsPerDivision: 20, maxStaffPerTeam: 6 },
    can: { edit: true, addDivision: true, archive: true, restore: false, delete: false },
  };
}

function registrations(): SeasonRegistrationsResponse {
  return {
    season: { id: seasonId, name: "Fall 2027", ageAsOf: "2027-07-31" },
    orgName: "Oakridge Youth",
    needsDivision: [],
    divisions: [
      {
        division: {
          id: divisionA,
          name: "3rd-4th",
          basis: "grade",
          rangeFrom: 3,
          rangeTo: 4,
          weightLimitLb: null,
        },
        rows: [
          {
            id: regA,
            child: { firstName: "Alex", lastName: "Rivera" },
            grade: "3",
            guardianNames: ["Pat Rivera"],
            registeredAt: "2027-01-01T00:00:00.000Z",
            outsideRange: false,
            team: { id: teamA, name: "Navy" },
          },
          {
            id: regB,
            child: { firstName: "Jordan", lastName: "Hale" },
            grade: "4",
            guardianNames: ["Sam Hale"],
            registeredAt: "2027-01-01T00:00:00.000Z",
            outsideRange: false,
            team: null,
          },
        ],
        noTeamCount: 1,
      },
    ],
    total: 2,
    noTeamTotal: 1,
  };
}

describe("mapTeamsFailure", () => {
  it("maps conflict, missing, and network errors", () => {
    expect(mapTeamsFailure(new ApiError(409, "edit_conflict"))).toBe("conflict");
    expect(mapTeamsFailure(new ApiError(404, "not_found"))).toBe("denied");
    expect(mapTeamsFailure(new ApiError(401, "unauthenticated"))).toBe("sign-in");
    expect(mapTeamsFailure(new NetworkError())).toBe("error");
  });
});

describe("team list mapping", () => {
  it("flattens teams and can hide archived rows", () => {
    const rows = teamRows(season());
    expect(rows.map((row) => row.name)).toEqual(["Navy", "Blue"]);
    const visible = filterTeamRows({
      rows,
      query: "",
      divisionId: "all",
      registrations: registrations(),
      showArchived: false,
    });
    expect(visible.map((row) => row.id)).toEqual([teamA]);
  });

  it("matches a team by athlete name from registrations", () => {
    const visible = filterTeamRows({
      rows: teamRows(season()),
      query: "Rivera",
      divisionId: "all",
      registrations: registrations(),
      showArchived: true,
    });
    expect(visible.map((row) => row.id)).toEqual([teamA]);
  });

  it("filters by division and returns no teams for the unassigned chip", () => {
    const rows = teamRows(season());
    expect(
      filterTeamRows({
        rows,
        query: "",
        divisionId: divisionB,
        registrations: null,
        showArchived: true,
      }),
    ).toEqual([]);
    expect(
      filterTeamRows({
        rows,
        query: "",
        divisionId: "unassigned",
        registrations: registrations(),
        showArchived: true,
      }),
    ).toEqual([]);
  });
});

describe("sign-ups", () => {
  it("lists registrations with no team and filters by search", () => {
    const list = registrations();
    expect(unassignedRows(list).map((row) => row.id)).toEqual([regB]);
    expect(
      filterUnassigned({
        rows: unassignedRows(list),
        query: "Hale",
        divisionId: "all",
        divisions: list.divisions,
      }).map((row) => row.id),
    ).toEqual([regB]);
    expect(
      filterUnassigned({
        rows: unassignedRows(list),
        query: "Rivera",
        divisionId: "all",
        divisions: list.divisions,
      }),
    ).toEqual([]);
  });
});

describe("division line", () => {
  it("adds the grade or age range to the division name", () => {
    expect(
      divisionLine({
        id: divisionA,
        name: "JV Football",
        basis: "grade",
        rangeFrom: 3,
        rangeTo: 4,
        weightLimitLb: null,
        registeredCount: 0,
        noTeamCount: 0,
        placeLimit: null,
        placesHeld: 0,
        waitingCount: 0,
        version: 1,
        updatedAt: "2027-01-01T00:00:00.000Z",
        updatedBy: null,
        teams: [],
        teamCount: 0,
        archivedTeamCount: 0,
        can: { addTeam: true, edit: true, remove: true },
      }),
    ).toContain("JV Football");
    expect(
      divisionLine({
        id: divisionB,
        name: "Minis",
        basis: "age",
        rangeFrom: 7,
        rangeTo: 8,
        weightLimitLb: null,
        registeredCount: 0,
        noTeamCount: 0,
        placeLimit: null,
        placesHeld: 0,
        waitingCount: 0,
        version: 1,
        updatedAt: "2027-01-01T00:00:00.000Z",
        updatedBy: null,
        teams: [],
        teamCount: 0,
        archivedTeamCount: 0,
        can: { addTeam: true, edit: true, remove: true },
      }),
    ).toContain("Minis");
  });
});

describe("staff labels", () => {
  it("picks the team-scoped role with no positions as Team Mom", () => {
    const staff: TeamStaffEntry[] = [
      {
        kind: "member",
        assignmentId: "99999999-9999-4999-8999-999999999999",
        adultId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        firstName: "Riley",
        lastName: "Chen",
        roleKey: "role-a",
        position: "head",
        version: 1,
        updatedAt: "2027-01-01T00:00:00.000Z",
        updatedBy: null,
        isMe: false,
      },
      {
        kind: "member",
        assignmentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        adultId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        firstName: "Morgan",
        lastName: "Lee",
        roleKey: "role-b",
        position: null,
        version: 1,
        updatedAt: "2027-01-01T00:00:00.000Z",
        updatedBy: null,
        isMe: false,
      },
    ];
    expect(
      teamMomName(staff, [
        {
          key: "role-a",
          label: "Coach",
          pluralLabel: "Coaches",
          description: "",
          scope: "team",
          invitable: true,
          isAdmin: false,
          positions: { head: "Head coach", assistant: "Assistant coach" },
          sortOrder: 1,
          retired: false,
          permissions: [],
        },
        {
          key: "role-b",
          label: "Team helper",
          pluralLabel: "Team helpers",
          description: "",
          scope: "team",
          invitable: true,
          isAdmin: false,
          positions: null,
          sortOrder: 2,
          retired: false,
          permissions: [],
        },
      ]),
    ).toBe("Morgan Lee");
  });
});
