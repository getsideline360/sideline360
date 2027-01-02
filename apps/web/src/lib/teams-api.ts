import {
  type AddPlayersRequest,
  AddPlayersResponse,
  ClubSignedPapersResponse,
  DivisionRoster,
  RegistrationDetail,
  RegistrationPayment,
  RolesResponse,
  SeasonDetail,
  SeasonRegistrationsResponse,
  type SetTeamRequest,
  SetTeamResponse,
  type TeamCreateRequest,
  TeamSchedule,
  type TeamUpdateRequest,
  VersionRequest,
} from "@sm/contracts";
import { createBrowserApiClient } from "./api";

function seasonPath(orgId: string, seasonId: string): string {
  return `/v1/admin/orgs/${orgId}/seasons/${seasonId}`;
}

export async function fetchSeasonDetail(orgId: string, seasonId: string): Promise<SeasonDetail> {
  return SeasonDetail.parse(await createBrowserApiClient().get(seasonPath(orgId, seasonId)));
}

export async function fetchSeasonRegistrations(
  orgId: string,
  seasonId: string,
): Promise<SeasonRegistrationsResponse> {
  return SeasonRegistrationsResponse.parse(
    await createBrowserApiClient().get(`${seasonPath(orgId, seasonId)}/registrations`),
  );
}

export async function fetchDivisionRoster(
  orgId: string,
  seasonId: string,
  divisionId: string,
): Promise<DivisionRoster> {
  return DivisionRoster.parse(
    await createBrowserApiClient().get(
      `${seasonPath(orgId, seasonId)}/divisions/${divisionId}/roster`,
    ),
  );
}

export async function fetchTeamSchedule(
  orgId: string,
  seasonId: string,
  teamId: string,
): Promise<TeamSchedule> {
  return TeamSchedule.parse(
    await createBrowserApiClient().get(`${seasonPath(orgId, seasonId)}/teams/${teamId}/schedule`),
  );
}

export async function fetchRegistrationDetail(
  orgId: string,
  seasonId: string,
  registrationId: string,
): Promise<RegistrationDetail> {
  return RegistrationDetail.parse(
    await createBrowserApiClient().get(
      `${seasonPath(orgId, seasonId)}/registrations/${registrationId}`,
    ),
  );
}

export async function fetchRegistrationPayment(
  orgId: string,
  seasonId: string,
  registrationId: string,
): Promise<RegistrationPayment> {
  return RegistrationPayment.parse(
    await createBrowserApiClient().get(`${seasonPath(orgId, seasonId)}/payments/${registrationId}`),
  );
}

export async function fetchRegistrationWaivers(
  orgId: string,
  seasonId: string,
  registrationId: string,
): Promise<ClubSignedPapersResponse> {
  return ClubSignedPapersResponse.parse(
    await createBrowserApiClient().get(
      `${seasonPath(orgId, seasonId)}/registrations/${registrationId}/waivers`,
    ),
  );
}

export async function fetchRoles(): Promise<RolesResponse> {
  return RolesResponse.parse(await createBrowserApiClient().get("/v1/roles"));
}

export async function createTeam(
  orgId: string,
  seasonId: string,
  divisionId: string,
  body: TeamCreateRequest,
): Promise<SeasonDetail> {
  return SeasonDetail.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonPath(orgId, seasonId)}/divisions/${divisionId}/teams`,
      { body },
    ),
  );
}

export async function updateTeam(
  orgId: string,
  seasonId: string,
  teamId: string,
  body: TeamUpdateRequest,
): Promise<SeasonDetail> {
  return SeasonDetail.parse(
    await createBrowserApiClient().request(
      "PATCH",
      `${seasonPath(orgId, seasonId)}/teams/${teamId}`,
      {
        body,
      },
    ),
  );
}

export async function archiveTeam(
  orgId: string,
  seasonId: string,
  teamId: string,
  expectedVersion: number,
): Promise<SeasonDetail> {
  return teamAction(orgId, seasonId, teamId, "archive", expectedVersion);
}

export async function restoreTeam(
  orgId: string,
  seasonId: string,
  teamId: string,
  expectedVersion: number,
): Promise<SeasonDetail> {
  return teamAction(orgId, seasonId, teamId, "restore", expectedVersion);
}

export async function deleteTeam(
  orgId: string,
  seasonId: string,
  teamId: string,
  expectedVersion: number,
): Promise<SeasonDetail> {
  return teamAction(orgId, seasonId, teamId, "delete", expectedVersion);
}

async function teamAction(
  orgId: string,
  seasonId: string,
  teamId: string,
  action: "archive" | "restore" | "delete",
  expectedVersion: number,
): Promise<SeasonDetail> {
  const body = VersionRequest.parse({ expectedVersion });
  return SeasonDetail.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonPath(orgId, seasonId)}/teams/${teamId}/${action}`,
      { body },
    ),
  );
}

export async function addPlayersToTeam(
  orgId: string,
  seasonId: string,
  teamId: string,
  body: AddPlayersRequest,
): Promise<AddPlayersResponse> {
  return AddPlayersResponse.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonPath(orgId, seasonId)}/teams/${teamId}/players`,
      { body },
    ),
  );
}

export async function setRegistrationTeam(
  orgId: string,
  seasonId: string,
  registrationId: string,
  body: SetTeamRequest,
): Promise<SetTeamResponse> {
  return SetTeamResponse.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonPath(orgId, seasonId)}/registrations/${registrationId}/team`,
      { body },
    ),
  );
}
