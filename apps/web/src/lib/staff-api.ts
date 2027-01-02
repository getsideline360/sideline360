import {
  type AdminInviteCreateRequest,
  AdminInviteCreateResponse,
  AdminReshareResponse,
  type RemoveFromStaffRequest,
  type RemovePersonFromStaffRequest,
  RolesResponse,
  SeasonDetail,
  type StaffAssignRequest,
  StaffMember,
  StaffPage,
  type StaffPositionRequest,
} from "@sm/contracts";
import { createBrowserApiClient } from "./api";

const enc = encodeURIComponent;
const orgPath = (orgId: string) => `/v1/admin/orgs/${enc(orgId)}`;
const teamPath = (orgId: string, seasonId: string, teamId: string) =>
  `${orgPath(orgId)}/seasons/${enc(seasonId)}/teams/${enc(teamId)}`;

export async function fetchRoles() {
  return RolesResponse.parse(await createBrowserApiClient().get("/v1/roles"));
}

export async function fetchStaffPage(orgId: string, seasonId: string | null) {
  const query = seasonId ? `?seasonId=${enc(seasonId)}` : "";
  return StaffPage.parse(await createBrowserApiClient().get(`${orgPath(orgId)}/staff${query}`));
}

export async function fetchStaffPerson(orgId: string, adultId: string) {
  return StaffMember.parse(
    await createBrowserApiClient().get(`${orgPath(orgId)}/people/${enc(adultId)}`),
  );
}

export async function fetchSeasonDetail(orgId: string, seasonId: string) {
  return SeasonDetail.parse(
    await createBrowserApiClient().get(`${orgPath(orgId)}/seasons/${enc(seasonId)}`),
  );
}

export async function createStaffInvite(orgId: string, body: AdminInviteCreateRequest) {
  return AdminInviteCreateResponse.parse(
    await createBrowserApiClient().request("POST", `${orgPath(orgId)}/invites`, { body }),
  );
}

export async function reshareStaffInvite(inviteId: string) {
  return AdminReshareResponse.parse(
    await createBrowserApiClient().request("POST", `/v1/admin/invites/${enc(inviteId)}/reshare`),
  );
}

export async function revokeStaffInvite(inviteId: string) {
  await createBrowserApiClient().request("POST", `/v1/admin/invites/${enc(inviteId)}/revoke`);
}

export async function assignStaffMember(
  orgId: string,
  seasonId: string,
  teamId: string,
  body: StaffAssignRequest,
) {
  return SeasonDetail.parse(
    await createBrowserApiClient().request("POST", `${teamPath(orgId, seasonId, teamId)}/staff`, {
      body,
    }),
  );
}

export async function setStaffAssignmentPosition(
  orgId: string,
  seasonId: string,
  teamId: string,
  assignmentId: string,
  body: StaffPositionRequest,
) {
  return SeasonDetail.parse(
    await createBrowserApiClient().request(
      "POST",
      `${teamPath(orgId, seasonId, teamId)}/staff/${enc(assignmentId)}/position`,
      { body },
    ),
  );
}

export async function removeStaffAssignment(
  orgId: string,
  seasonId: string,
  teamId: string,
  assignmentId: string,
  expectedVersion: number,
) {
  return SeasonDetail.parse(
    await createBrowserApiClient().request(
      "POST",
      `${teamPath(orgId, seasonId, teamId)}/staff/${enc(assignmentId)}/remove`,
      { body: { expectedVersion } },
    ),
  );
}

export async function removeStaffRole(
  orgId: string,
  membershipId: string,
  expectedAssignmentIds: string[],
) {
  const body: RemoveFromStaffRequest = { expectedAssignmentIds };
  await createBrowserApiClient().request(
    "POST",
    `${orgPath(orgId)}/memberships/${enc(membershipId)}/remove-from-staff`,
    { body },
  );
}

export async function removePersonFromStaff(
  orgId: string,
  adultId: string,
  body: RemovePersonFromStaffRequest,
) {
  await createBrowserApiClient().request(
    "POST",
    `${orgPath(orgId)}/people/${enc(adultId)}/remove-from-staff`,
    { body },
  );
}
