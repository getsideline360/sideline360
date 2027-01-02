import { isApiError, NetworkError } from "@sm/api-client";
import type {
  RoleDefinition,
  SeasonDetail,
  StaffInviteRow,
  StaffPage,
  StaffPerson,
} from "@sm/contracts";

export type RoleChip = {
  id: string;
  label: string;
  roleKey: string | null;
  position: "head" | "assistant" | null;
};

export type TeamOption = {
  id: string;
  name: string;
  divisionId: string;
  divisionName: string;
};

export type StaffFailure = "denied" | "conflict" | "gone" | "taken" | "limit" | "error";

export function staffRoles(roles: readonly RoleDefinition[]): RoleDefinition[] {
  return [...roles]
    .filter((role) => !role.retired && !role.isAdmin)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key));
}

export function invitableRoles(roles: readonly RoleDefinition[]): RoleDefinition[] {
  return staffRoles(roles).filter((role) => role.invitable);
}

export function teamAssignableRoles(roles: readonly RoleDefinition[]): RoleDefinition[] {
  return staffRoles(roles).filter((role) => role.scope === "team");
}

export function roleByKey(
  roles: readonly RoleDefinition[],
  roleKey: string,
): RoleDefinition | undefined {
  return roles.find((role) => role.key === roleKey);
}

const TEAM_MANAGER_KEYS = new Set(["team_manager", "team_mom"]);

export function displayRoleLabel(role: RoleDefinition | undefined, roleKey?: string): string {
  const key = role?.key ?? roleKey ?? "";
  if (TEAM_MANAGER_KEYS.has(key)) return "Team Manager";
  return role?.label ?? "";
}

export function roleChips(
  roles: readonly RoleDefinition[],
  counts: { registrar: number; treasurer: number } = { registrar: 0, treasurer: 0 },
): RoleChip[] {
  const chips: RoleChip[] = [{ id: "all", label: "All Roles", roleKey: null, position: null }];
  const coach = staffRoles(roles).find((role) => role.positions);
  if (coach?.positions) {
    chips.push({
      id: `${coach.key}:head`,
      label: "Head Coach",
      roleKey: coach.key,
      position: "head",
    });
    chips.push({
      id: `${coach.key}:assistant`,
      label: "Assistant Coach",
      roleKey: coach.key,
      position: "assistant",
    });
  }
  if (staffRoles(roles).some((role) => TEAM_MANAGER_KEYS.has(role.key))) {
    chips.push({
      id: "team_manager",
      label: "Team Manager",
      roleKey: "team_manager",
      position: null,
    });
  }
  if (counts.registrar > 0) {
    const registrar = roleByKey(roles, "registrar");
    chips.push({
      id: "registrar",
      label: registrar?.label ?? "Registrar",
      roleKey: "registrar",
      position: null,
    });
  }
  if (counts.treasurer > 0) {
    const treasurer = roleByKey(roles, "treasurer");
    chips.push({
      id: "treasurer",
      label: treasurer?.label ?? "Treasurer",
      roleKey: "treasurer",
      position: null,
    });
  }
  return chips;
}

export function officeRoleCount(
  people: readonly StaffPerson[],
  invites: readonly StaffInviteRow[],
  roleKey: string,
): number {
  return (
    people.filter(
      (person) =>
        person.memberships.some((membership) => membership.roleKey === roleKey) ||
        person.assignments.some((assignment) => assignment.roleKey === roleKey),
    ).length + invites.filter((invite) => invite.roleKey === roleKey).length
  );
}

export function positionLabel(
  role: RoleDefinition | undefined,
  position: "head" | "assistant" | null,
): string {
  if (position && role?.positions) return role.positions[position];
  return displayRoleLabel(role);
}

export function personName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`.trim();
}

export function initials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? "";
  return `${first}${second}`.toUpperCase();
}

export function personRoleLine(
  person: Pick<StaffPerson, "memberships" | "assignments">,
  roles: readonly RoleDefinition[],
): string {
  const labels: string[] = [];
  for (const assignment of person.assignments) {
    const label = positionLabel(roleByKey(roles, assignment.roleKey), assignment.position);
    if (label && !labels.includes(label)) labels.push(label);
  }
  if (labels.length > 0) return labels.join(" · ");
  return person.memberships
    .map((membership) => displayRoleLabel(roleByKey(roles, membership.roleKey), membership.roleKey))
    .filter((label) => label.length > 0)
    .join(" · ");
}

export function personTeamLine(
  person: Pick<StaffPerson, "assignments">,
  teams: readonly TeamOption[],
): { team: string; division: string } {
  const first = person.assignments[0];
  if (!first) return { team: "No team this season", division: "" };
  const extra = person.assignments.length > 1 ? ` +${person.assignments.length - 1}` : "";
  const division =
    teams.find((team) => team.id === first.teamId)?.divisionName ??
    teams.find((team) => team.divisionId === first.divisionId)?.divisionName ??
    "";
  return { team: `${first.teamName}${extra}`, division };
}

export function teamsFromSeason(season: SeasonDetail | null): TeamOption[] {
  if (!season) return [];
  const teams: TeamOption[] = [];
  for (const division of season.divisions) {
    for (const team of division.teams) {
      if (team.archived) continue;
      teams.push({
        id: team.id,
        name: team.name,
        divisionId: division.id,
        divisionName: division.name,
      });
    }
  }
  return teams;
}

export function teamsFromStaff(page: StaffPage): TeamOption[] {
  const seen = new Map<string, TeamOption>();
  for (const person of page.people) {
    for (const assignment of person.assignments) {
      if (seen.has(assignment.teamId)) continue;
      seen.set(assignment.teamId, {
        id: assignment.teamId,
        name: assignment.teamName,
        divisionId: assignment.divisionId,
        divisionName: "",
      });
    }
  }
  for (const invite of page.invites) {
    if (!invite.team || seen.has(invite.team.id)) continue;
    seen.set(invite.team.id, {
      id: invite.team.id,
      name: invite.team.name,
      divisionId: "",
      divisionName: "",
    });
  }
  return [...seen.values()];
}

function matchesQuery(haystack: string, query: string): boolean {
  if (!query) return true;
  return haystack.toLowerCase().includes(query.trim().toLowerCase());
}

export function personMatchesChip(
  person: StaffPerson,
  chip: RoleChip,
  roles: readonly RoleDefinition[],
): boolean {
  if (chip.id === "all" || !chip.roleKey) return true;
  if (chip.position) {
    return person.assignments.some(
      (assignment) => assignment.roleKey === chip.roleKey && assignment.position === chip.position,
    );
  }
  if (chip.roleKey === "team_manager") {
    return (
      person.memberships.some((membership) => TEAM_MANAGER_KEYS.has(membership.roleKey)) ||
      person.assignments.some((assignment) => TEAM_MANAGER_KEYS.has(assignment.roleKey))
    );
  }
  return (
    person.memberships.some((membership) => membership.roleKey === chip.roleKey) ||
    person.assignments.some((assignment) => assignment.roleKey === chip.roleKey)
  );
}

export function inviteMatchesChip(invite: StaffInviteRow, chip: RoleChip): boolean {
  if (chip.id === "all" || !chip.roleKey) return true;
  if (chip.roleKey === "team_manager") return TEAM_MANAGER_KEYS.has(invite.roleKey);
  if (invite.roleKey !== chip.roleKey) return false;
  if (chip.position) return invite.position === chip.position;
  return true;
}

export function personMatchesTeam(person: StaffPerson, teamId: string | null): boolean {
  if (!teamId) return true;
  return person.assignments.some((assignment) => assignment.teamId === teamId);
}

export function inviteMatchesTeam(invite: StaffInviteRow, teamId: string | null): boolean {
  if (!teamId) return true;
  return invite.team?.id === teamId;
}

export function inviteInSeason(invite: StaffInviteRow, seasonId: string | null): boolean {
  if (!seasonId) return true;
  if (!invite.team) return true;
  return invite.team.seasonId === seasonId;
}

export function filterPeople(
  people: readonly StaffPerson[],
  input: {
    chip: RoleChip;
    teamId: string | null;
    query: string;
    roles: readonly RoleDefinition[];
    teams: readonly TeamOption[];
  },
): StaffPerson[] {
  return people.filter((person) => {
    if (!personMatchesChip(person, input.chip, input.roles)) return false;
    if (!personMatchesTeam(person, input.teamId)) return false;
    const role = personRoleLine(person, input.roles);
    const team = personTeamLine(person, input.teams);
    return matchesQuery(`${personName(person)} ${role} ${team.team} ${team.division}`, input.query);
  });
}

export function filterInvites(
  invites: readonly StaffInviteRow[],
  input: {
    chip: RoleChip;
    teamId: string | null;
    query: string;
    seasonId: string | null;
    roles: readonly RoleDefinition[];
  },
): StaffInviteRow[] {
  return invites.filter((invite) => {
    if (!inviteInSeason(invite, input.seasonId)) return false;
    if (!inviteMatchesChip(invite, input.chip)) return false;
    if (!inviteMatchesTeam(invite, input.teamId)) return false;
    const role = positionLabel(roleByKey(input.roles, invite.roleKey), invite.position);
    return matchesQuery(`${invite.inviteeName} ${role} ${invite.team?.name ?? ""}`, input.query);
  });
}

export function mapStaffFailure(error: unknown): StaffFailure {
  if (isApiError(error, "position_taken")) return "taken";
  if (isApiError(error, "team_staff_limit")) return "limit";
  if (isApiError(error, "edit_conflict") || (isApiError(error) && error.status === 409)) {
    return "conflict";
  }
  if (isApiError(error) && (error.status === 404 || error.status === 403)) return "denied";
  if (isApiError(error, "gone") || (isApiError(error) && error.status === 410)) return "gone";
  return "error";
}

export function staffFailureMessage(kind: StaffFailure): string {
  switch (kind) {
    case "denied":
      return "You don’t have access to Coaches & Compliance.";
    case "conflict":
      return "Someone else changed this staff record. Reload and try again.";
    case "gone":
      return "That staff record is no longer available.";
    case "taken":
      return "That team already has a head coach. Choose Assistant or another team.";
    case "limit":
      return "That team already has the most staff it can take.";
    case "error":
      return "Check your connection and try again.";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function teamHasHead(
  people: readonly StaffPerson[],
  invites: readonly StaffInviteRow[],
  teamId: string,
  roleKey: string,
): boolean {
  return (
    people.some((person) =>
      person.assignments.some(
        (assignment) =>
          assignment.teamId === teamId &&
          assignment.roleKey === roleKey &&
          assignment.position === "head",
      ),
    ) ||
    invites.some(
      (invite) =>
        invite.team?.id === teamId && invite.roleKey === roleKey && invite.position === "head",
    )
  );
}

export function isNetworkFailure(error: unknown): boolean {
  return error instanceof NetworkError;
}

export function limitsLine(page: StaffPage): string {
  return `${page.limits.used} of ${page.limits.maxStaffAndInvites} staff and open invites`;
}

export function assignmentIdsForMembership(
  person: { seasons: { assignments: { assignmentId: string; roleKey: string }[] }[] },
  roleKey: string,
): string[] {
  return person.seasons.flatMap((season) =>
    season.assignments
      .filter((assignment) => assignment.roleKey === roleKey)
      .map((assignment) => assignment.assignmentId),
  );
}

export function allAssignmentIds(person: {
  seasons: { assignments: { assignmentId: string }[] }[];
}): string[] {
  return person.seasons.flatMap((season) =>
    season.assignments.map((assignment) => assignment.assignmentId),
  );
}

export function nonAdminMembershipIds(
  person: { memberships: { membershipId: string; roleKey: string }[] },
  roles: readonly RoleDefinition[],
): string[] {
  return person.memberships
    .filter((membership) => !roleByKey(roles, membership.roleKey)?.isAdmin)
    .map((membership) => membership.membershipId);
}
