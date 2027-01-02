import { isApiError, NetworkError } from "@sm/api-client";
import type {
  Division,
  RegistrationRow,
  RoleDefinition,
  SeasonDetail,
  SeasonRegistrationsResponse,
  Team,
  TeamStaffEntry,
} from "@sm/contracts";
import { gradeLabel, schoolGradeLabel } from "@sm/domain";

export type TeamsFailure = "sign-in" | "denied" | "conflict" | "error";

export type StaffName = { name: string; roleKey: string; position: "head" | "assistant" | null };

export type TeamRow = {
  id: string;
  name: string;
  divisionId: string;
  divisionName: string;
  archived: boolean;
  version: number;
  playerCount: number | null;
  staff: TeamStaffEntry[] | null;
  can: Team["can"];
};

export type DivisionChip = { id: string; name: string; teamCount: number };

export function mapTeamsFailure(error: unknown): TeamsFailure {
  if (error instanceof NetworkError) return "error";
  if (isApiError(error, "unauthenticated") || (isApiError(error) && error.status === 401)) {
    return "sign-in";
  }
  if (isApiError(error, "edit_conflict") || (isApiError(error) && error.status === 409)) {
    return "conflict";
  }
  if (isApiError(error) && (error.status === 403 || error.status === 404)) {
    return "denied";
  }
  return "error";
}

export function divisionLine(division: Division): string {
  switch (division.basis) {
    case "grade": {
      const from = gradeLabel(division.rangeFrom);
      const to = gradeLabel(division.rangeTo);
      const range = division.rangeFrom === division.rangeTo ? from : `${from}–${to}`;
      return `${division.name} · ${range}`;
    }
    case "age": {
      const range =
        division.rangeFrom === division.rangeTo
          ? `Age ${division.rangeFrom}`
          : `Ages ${division.rangeFrom}–${division.rangeTo}`;
      return `${division.name} · ${range}`;
    }
    default: {
      const exhaustive: never = division.basis;
      return exhaustive;
    }
  }
}

export function teamRows(season: SeasonDetail): TeamRow[] {
  return season.divisions.flatMap((division) =>
    division.teams.map((team) => ({
      id: team.id,
      name: team.name,
      divisionId: division.id,
      divisionName: divisionLine(division),
      archived: team.archived !== null,
      version: team.version,
      playerCount: team.playerCount,
      staff: team.staff,
      can: team.can,
    })),
  );
}

export function divisionChips(season: SeasonDetail): DivisionChip[] {
  return season.divisions.map((division) => ({
    id: division.id,
    name: division.name,
    teamCount: division.teamCount,
  }));
}

export function activeTeamCount(season: SeasonDetail): number {
  return season.teamCount;
}

export function staffNames(staff: TeamStaffEntry[] | null): StaffName[] {
  if (!staff) return [];
  return staff
    .filter(
      (entry): entry is Extract<TeamStaffEntry, { kind: "member" }> => entry.kind === "member",
    )
    .map((entry) => ({
      name: `${entry.firstName} ${entry.lastName}`.trim(),
      roleKey: entry.roleKey,
      position: entry.position,
    }));
}

export function headCoachName(staff: TeamStaffEntry[] | null): string | null {
  return staffNames(staff).find((person) => person.position === "head")?.name ?? null;
}

export function teamMomName(
  staff: TeamStaffEntry[] | null,
  roles: readonly RoleDefinition[],
): string | null {
  const names = staffNames(staff);
  const mom = names.find((person) => {
    const role = roles.find((item) => item.key === person.roleKey);
    return Boolean(role && role.positions === null && role.scope === "team");
  });
  return mom?.name ?? null;
}

export function coachingStaffLabel(
  staff: TeamStaffEntry[] | null,
  roles: readonly RoleDefinition[],
): string {
  const coaches = staffNames(staff).filter((person) => {
    const role = roles.find((item) => item.key === person.roleKey);
    return person.position !== null || Boolean(role?.positions);
  });
  if (coaches.length === 0) return "—";
  const head = coaches.find((person) => person.position === "head");
  const rest = coaches.filter((person) => person !== head);
  const parts = [head?.name, ...rest.map((person) => person.name)].filter(
    (value): value is string => Boolean(value),
  );
  return parts.join(" · ");
}

export function registrationRows(list: SeasonRegistrationsResponse): RegistrationRow[] {
  return [...list.needsDivision, ...list.divisions.flatMap((group) => group.rows)];
}

export function unassignedRows(list: SeasonRegistrationsResponse): RegistrationRow[] {
  return registrationRows(list).filter((row) => row.team === null);
}

export function matchesQuery(haystack: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return haystack.toLowerCase().includes(needle);
}

export function filterTeamRows(input: {
  rows: TeamRow[];
  query: string;
  divisionId: string | "all" | "unassigned";
  registrations: SeasonRegistrationsResponse | null;
  showArchived: boolean;
}): TeamRow[] {
  const athleteTeamIds = new Set<string>();
  if (input.registrations && input.query.trim()) {
    for (const row of registrationRows(input.registrations)) {
      const name = `${row.child.firstName} ${row.child.lastName}`;
      if (row.team && matchesQuery(name, input.query)) athleteTeamIds.add(row.team.id);
    }
  }
  return input.rows.filter((row) => {
    if (!input.showArchived && row.archived) return false;
    if (input.divisionId === "unassigned") return false;
    if (input.divisionId !== "all" && row.divisionId !== input.divisionId) return false;
    if (!input.query.trim()) return true;
    const staffText = staffNames(row.staff)
      .map((person) => person.name)
      .join(" ");
    return (
      matchesQuery(row.name, input.query) ||
      matchesQuery(row.divisionName, input.query) ||
      matchesQuery(staffText, input.query) ||
      athleteTeamIds.has(row.id)
    );
  });
}

export function filterUnassigned(input: {
  rows: RegistrationRow[];
  query: string;
  divisionId: string | "all" | "unassigned";
  divisions: SeasonRegistrationsResponse["divisions"];
}): RegistrationRow[] {
  return input.rows.filter((row) => {
    if (input.divisionId !== "all" && input.divisionId !== "unassigned") {
      const group = input.divisions.find((item) => item.division.id === input.divisionId);
      if (!group?.rows.some((item) => item.id === row.id)) return false;
    }
    const name = `${row.child.firstName} ${row.child.lastName}`;
    return (
      matchesQuery(name, input.query) || matchesQuery(schoolGradeLabel(row.grade), input.query)
    );
  });
}

export function findTeam(
  season: SeasonDetail,
  teamId: string,
): { team: Team; division: Division } | null {
  for (const division of season.divisions) {
    const team = division.teams.find((item) => item.id === teamId);
    if (team) return { team, division };
  }
  return null;
}

export function teamInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? "";
  return `${first}${second}`.toUpperCase();
}

export function formatPhone(e164: string): string {
  const match = e164.match(/^\+1(\d{3})(\d{3})(\d{4})$/);
  if (!match) return e164;
  return `(${match[1]}) ${match[2]}-${match[3]}`;
}

export function waiverSummary(papers: { answer: "signed" | "declined" }[]): string {
  if (papers.length === 0) return "Not signed";
  if (papers.every((paper) => paper.answer === "signed" || paper.answer === "declined")) {
    return papers.some((paper) => paper.answer === "declined") ? "Signed with a decline" : "Signed";
  }
  return "In progress";
}

export function paymentLabel(status: "unpaid" | "paid" | "refunded" | null): string {
  if (status === "paid") return "Paid";
  if (status === "refunded") return "Refunded";
  if (status === "unpaid") return "Unpaid";
  return "No fee";
}
