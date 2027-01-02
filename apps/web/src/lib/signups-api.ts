import {
  ClubSignedPapersResponse,
  type PlaceRegistrationRequest,
  PrivateDetails,
  RegistrationDetail,
  RegistrationPayment,
  SeasonPayments,
  SeasonRegistrationsResponse,
  SeasonSignaturesResponse,
  type SetTeamRequest,
  SetTeamResponse,
  type VersionRequest,
} from "@sm/contracts";
import type { WaiverKind } from "@sm/domain";
import { createBrowserApiClient } from "./api";
import { apiBinaryPost } from "./api-bytes";

const enc = encodeURIComponent;
const season = (orgId: string, seasonId: string) =>
  `/v1/admin/orgs/${enc(orgId)}/seasons/${enc(seasonId)}`;
const registration = (orgId: string, seasonId: string, registrationId: string) =>
  `${season(orgId, seasonId)}/registrations/${enc(registrationId)}`;

export const signupsApi = {
  list: async (orgId: string, seasonId: string) =>
    SeasonRegistrationsResponse.parse(
      await createBrowserApiClient().get(`${season(orgId, seasonId)}/registrations`),
    ),
  detail: async (orgId: string, seasonId: string, registrationId: string) =>
    RegistrationDetail.parse(
      await createBrowserApiClient().get(registration(orgId, seasonId, registrationId)),
    ),
  payments: async (orgId: string, seasonId: string) =>
    SeasonPayments.parse(await createBrowserApiClient().get(`${season(orgId, seasonId)}/payments`)),
  payment: async (orgId: string, seasonId: string, registrationId: string) =>
    RegistrationPayment.parse(
      await createBrowserApiClient().get(
        `${season(orgId, seasonId)}/payments/${enc(registrationId)}`,
      ),
    ),
  signatures: async (orgId: string, seasonId: string) =>
    SeasonSignaturesResponse.parse(
      await createBrowserApiClient().get(`${season(orgId, seasonId)}/waivers/signatures`),
    ),
  papers: async (orgId: string, seasonId: string, registrationId: string) =>
    ClubSignedPapersResponse.parse(
      await createBrowserApiClient().get(
        `${registration(orgId, seasonId, registrationId)}/waivers`,
      ),
    ),
  openSignedPaper: async (
    orgId: string,
    seasonId: string,
    registrationId: string,
    kind: WaiverKind,
  ) => apiBinaryPost(`${registration(orgId, seasonId, registrationId)}/waivers/${enc(kind)}/open`),
  placeDivision: async (
    orgId: string,
    seasonId: string,
    registrationId: string,
    body: PlaceRegistrationRequest,
  ) =>
    RegistrationDetail.parse(
      await createBrowserApiClient().request(
        "POST",
        `${registration(orgId, seasonId, registrationId)}/division`,
        { body },
      ),
    ),
  setTeam: async (orgId: string, seasonId: string, registrationId: string, body: SetTeamRequest) =>
    SetTeamResponse.parse(
      await createBrowserApiClient().request(
        "POST",
        `${registration(orgId, seasonId, registrationId)}/team`,
        { body },
      ),
    ),
  remove: async (orgId: string, seasonId: string, registrationId: string, body: VersionRequest) => {
    await createBrowserApiClient().request(
      "POST",
      `${registration(orgId, seasonId, registrationId)}/remove`,
      { body },
    );
  },
  /** Audited open. Call only from the drawer's explicit action; never cache the result. */
  openPrivate: async (orgId: string, seasonId: string, registrationId: string) =>
    PrivateDetails.parse(
      await createBrowserApiClient().request(
        "POST",
        `${registration(orgId, seasonId, registrationId)}/private-details`,
      ),
    ),
};
