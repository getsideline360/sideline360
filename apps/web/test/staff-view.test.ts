import { readFileSync } from "node:fs";
import { ApiError, NetworkError } from "@sm/api-client";
import type { RoleDefinition, StaffInviteRow, StaffPage, StaffPerson } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  filterInvites,
  filterPeople,
  inviteInSeason,
  mapStaffFailure,
  officeRoleCount,
  personMatchesChip,
  personRoleLine,
  roleChips,
  staffFailureMessage,
  teamAssignableRoles,
  teamsFromStaff,
} from "../src/lib/staff-view";

const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const coach: RoleDefinition = {
  key: "coach",
  label: "Coach",
  pluralLabel: "Coaches",
  description: "Coaches a team",
  scope: "team",
  invitable: true,
  isAdmin: false,
  positions: { head: "Head coach", assistant: "Assistant" },
  sortOrder: 20,
  retired: false,
  permissions: ["own_teams.read"],
};

const mom: RoleDefinition = {
  key: "team_mom",
  label: "Team Mom",
  pluralLabel: "Team Moms",
  description: "Helps a team",
  scope: "team",
  invitable: true,
  isAdmin: false,
  positions: null,
  sortOrder: 30,
  retired: false,
  permissions: ["team_chats.read"],
};

const admin: RoleDefinition = {
  key: "org_admin",
  label: "Org Admin",
  pluralLabel: "Org Admins",
  description: "Runs the club",
  scope: "org",
  invitable: false,
  isAdmin: true,
  positions: null,
  sortOrder: 10,
  retired: false,
  permissions: ["staff.manage"],
};

const manager: RoleDefinition = {
  key: "team_manager",
  label: "Team Manager",
  pluralLabel: "Team Managers",
  description: "Manages a team",
  scope: "team",
  invitable: false,
  isAdmin: false,
  positions: null,
  sortOrder: 25,
  retired: false,
  permissions: ["own_teams.read"],
};

const registrar: RoleDefinition = {
  key: "registrar",
  label: "Registrar",
  pluralLabel: "Registrars",
  description: "Office role",
  scope: "org",
  invitable: true,
  isAdmin: false,
  positions: null,
  sortOrder: 15,
  retired: false,
  permissions: ["registrations.manage"],
};

const roles = [admin, coach, mom, manager, registrar];

const head: StaffPerson = {
  adultId: u(1),
  firstName: "Alex",
  lastName: "Rivera",
  isMe: false,
  memberships: [{ membershipId: u(11), roleKey: "coach" }],
  assignments: [
    {
      assignmentId: u(21),
      teamId: u(31),
      teamName: "Navy",
      divisionId: u(41),
      roleKey: "coach",
      position: "head",
      version: 1,
    },
  ],
};

const assistant: StaffPerson = {
  adultId: u(2),
  firstName: "Blair",
  lastName: "Chen",
  isMe: false,
  memberships: [{ membershipId: u(12), roleKey: "coach" }],
  assignments: [
    {
      assignmentId: u(22),
      teamId: u(32),
      teamName: "Silver",
      divisionId: u(41),
      roleKey: "coach",
      position: "assistant",
      version: 1,
    },
  ],
};

const teamMom: StaffPerson = {
  adultId: u(3),
  firstName: "Casey",
  lastName: "Ng",
  isMe: false,
  memberships: [{ membershipId: u(13), roleKey: "team_mom" }],
  assignments: [
    {
      assignmentId: u(23),
      teamId: u(31),
      teamName: "Navy",
      divisionId: u(41),
      roleKey: "team_mom",
      position: null,
      version: 1,
    },
  ],
};

const invite: StaffInviteRow = {
  inviteId: u(51),
  inviteeName: "Drew Patel",
  status: "pending",
  expiresAt: "2027-08-01T00:00:00.000Z",
  inviterName: "Admin",
  roleKey: "coach",
  team: { id: u(31), name: "Navy", seasonId: u(61) },
  position: "assistant",
};

describe("staff view mapping", () => {
  it("builds role chips from role data, including positions", () => {
    const chips = roleChips(roles);
    expect(chips[0]?.id).toBe("all");
    expect(chips.some((chip) => chip.position === "head" && chip.roleKey === "coach")).toBe(true);
    expect(chips.some((chip) => chip.id === "team_manager" && chip.label === "Team Manager")).toBe(
      true,
    );
    expect(chips.some((chip) => chip.roleKey === "team_mom")).toBe(false);
    expect(chips.some((chip) => chip.roleKey === "registrar")).toBe(false);
    expect(
      roleChips(roles, { registrar: 1, treasurer: 0 }).some((chip) => chip.roleKey === "registrar"),
    ).toBe(true);
    expect(chips.some((chip) => chip.roleKey === "org_admin")).toBe(false);
    expect(teamAssignableRoles(roles).map((role) => role.key)).toEqual([
      "coach",
      "team_manager",
      "team_mom",
    ]);
  });

  it("filters people by role chip, team and search", () => {
    const chips = roleChips(roles);
    const headChip = chips.find((chip) => chip.position === "head");
    const managerChip = chips.find((chip) => chip.id === "team_manager");
    expect(headChip).toBeTruthy();
    expect(managerChip).toBeTruthy();
    if (!headChip || !managerChip) return;
    expect(personMatchesChip(head, headChip, roles)).toBe(true);
    expect(personMatchesChip(assistant, headChip, roles)).toBe(false);
    expect(personMatchesChip(teamMom, managerChip, roles)).toBe(true);
    expect(officeRoleCount([head, assistant, teamMom], [invite], "registrar")).toBe(0);
    const teams = teamsFromStaff({
      seasons: [],
      seasonId: u(61),
      people: [head, assistant, teamMom],
      invites: [invite],
      limits: { maxStaffAndInvites: 100, used: 4, maxPerTeam: 6 },
      can: { invite: true },
    } satisfies StaffPage);
    expect(
      filterPeople([head, assistant, teamMom], {
        chip: managerChip,
        teamId: u(31),
        query: "casey",
        roles,
        teams,
      }).map((person) => person.adultId),
    ).toEqual([teamMom.adultId]);
    expect(personRoleLine(head, roles)).toContain("Head coach");
    expect(personRoleLine(teamMom, roles)).toBe("Team Manager");
  });

  it("keeps invites for the chosen season and role chip", () => {
    const chips = roleChips(roles);
    const assistantChip = chips.find((chip) => chip.position === "assistant");
    expect(assistantChip).toBeTruthy();
    if (!assistantChip) return;
    expect(inviteInSeason(invite, u(61))).toBe(true);
    expect(inviteInSeason(invite, u(99))).toBe(false);
    expect(
      filterInvites([invite], {
        chip: assistantChip,
        teamId: u(31),
        query: "drew",
        seasonId: u(61),
        roles,
      }),
    ).toHaveLength(1);
  });
});

describe("staff error mapping", () => {
  it("maps conflict, missing records and network failures", () => {
    expect(mapStaffFailure(new ApiError(409, "edit_conflict"))).toBe("conflict");
    expect(mapStaffFailure(new ApiError(409, "position_taken"))).toBe("taken");
    expect(mapStaffFailure(new ApiError(409, "team_staff_limit"))).toBe("limit");
    expect(mapStaffFailure(new ApiError(404, "not_found"))).toBe("denied");
    expect(mapStaffFailure(new ApiError(410, "gone"))).toBe("gone");
    expect(mapStaffFailure(new NetworkError())).toBe("error");
    expect(staffFailureMessage("conflict").length).toBeGreaterThan(0);
  });

  it("sends staff traffic through the shared API client", () => {
    const source = readFileSync(new URL("../src/lib/staff-api.ts", import.meta.url), "utf8");
    expect(source).toContain("createBrowserApiClient");
    expect(source).not.toMatch(/fetch\([^)]*\/v1\//);
  });
});
