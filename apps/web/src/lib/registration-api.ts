import {
  ArchivedSeasonsResponse,
  CopySourcesResponse,
  type DivisionCreateRequest,
  type DivisionUpdateRequest,
  type SeasonCreateRequest,
  SeasonDetail,
  SeasonFees,
  SeasonQuestions,
  type SeasonUpdateRequest,
  SeasonWaivers,
  type SetFeeRequest,
  type SetSeasonQuestionsRequest,
  type SetSeasonWaiverRequest,
  type VersionRequest,
  WaiverFileResponse,
} from "@sm/contracts";
import type { WaiverKind } from "@sm/domain";
import { createBrowserApiClient } from "./api";
import { apiBinary, apiUploadPdf } from "./api-bytes";

const enc = encodeURIComponent;
const org = (orgId: string) => `/v1/admin/orgs/${enc(orgId)}`;
const seasons = (orgId: string) => `${org(orgId)}/seasons`;
const season = (orgId: string, seasonId: string) => `${seasons(orgId)}/${enc(seasonId)}`;

export const registrationApi = {
  archived: async (orgId: string) =>
    ArchivedSeasonsResponse.parse(await createBrowserApiClient().get(`${seasons(orgId)}/archived`)),
  copySources: async (orgId: string) =>
    CopySourcesResponse.parse(await createBrowserApiClient().get(`${seasons(orgId)}/copy-sources`)),
  createSeason: async (orgId: string, body: SeasonCreateRequest) =>
    SeasonDetail.parse(await createBrowserApiClient().request("POST", seasons(orgId), { body })),
  season: async (orgId: string, seasonId: string) =>
    SeasonDetail.parse(await createBrowserApiClient().get(season(orgId, seasonId))),
  updateSeason: async (orgId: string, seasonId: string, body: SeasonUpdateRequest) =>
    SeasonDetail.parse(
      await createBrowserApiClient().request("PATCH", season(orgId, seasonId), { body }),
    ),
  addDivision: async (orgId: string, seasonId: string, body: DivisionCreateRequest) =>
    SeasonDetail.parse(
      await createBrowserApiClient().request("POST", `${season(orgId, seasonId)}/divisions`, {
        body,
      }),
    ),
  updateDivision: async (
    orgId: string,
    seasonId: string,
    divisionId: string,
    body: DivisionUpdateRequest,
  ) =>
    SeasonDetail.parse(
      await createBrowserApiClient().request(
        "PATCH",
        `${season(orgId, seasonId)}/divisions/${enc(divisionId)}`,
        { body },
      ),
    ),
  removeDivision: async (
    orgId: string,
    seasonId: string,
    divisionId: string,
    expectedVersion: number,
  ) =>
    SeasonDetail.parse(
      await createBrowserApiClient().request(
        "POST",
        `${season(orgId, seasonId)}/divisions/${enc(divisionId)}/remove`,
        { body: { expectedVersion } },
      ),
    ),
  fees: async (orgId: string, seasonId: string) =>
    SeasonFees.parse(await createBrowserApiClient().get(`${season(orgId, seasonId)}/fees`)),
  setFee: async (orgId: string, seasonId: string, body: SetFeeRequest) =>
    SeasonFees.parse(
      await createBrowserApiClient().request("POST", `${season(orgId, seasonId)}/fees/amount`, {
        body,
      }),
    ),
  questions: async (orgId: string, seasonId: string) =>
    SeasonQuestions.parse(
      await createBrowserApiClient().get(`${season(orgId, seasonId)}/questions`),
    ),
  setQuestions: async (orgId: string, seasonId: string, body: SetSeasonQuestionsRequest) =>
    SeasonQuestions.parse(
      await createBrowserApiClient().request("PUT", `${season(orgId, seasonId)}/questions`, {
        body,
      }),
    ),
  waivers: async (orgId: string, seasonId: string) =>
    SeasonWaivers.parse(await createBrowserApiClient().get(`${season(orgId, seasonId)}/waivers`)),
  setWaiver: async (
    orgId: string,
    seasonId: string,
    kind: WaiverKind,
    body: SetSeasonWaiverRequest,
  ) =>
    SeasonWaivers.parse(
      await createBrowserApiClient().request(
        "PUT",
        `${season(orgId, seasonId)}/waivers/${enc(kind)}`,
        { body },
      ),
    ),
  removeWaiver: async (
    orgId: string,
    seasonId: string,
    kind: WaiverKind,
    expectedVersion: number,
  ) =>
    SeasonWaivers.parse(
      await createBrowserApiClient().request(
        "DELETE",
        `${season(orgId, seasonId)}/waivers/${enc(kind)}?expectedVersion=${expectedVersion}`,
      ),
    ),
  uploadWaiver: async (orgId: string, fileName: string, bytes: ArrayBuffer) =>
    WaiverFileResponse.parse(await apiUploadPdf(orgId, fileName, bytes)),
  openWaiver: async (orgId: string, fileId: string) =>
    apiBinary(`${org(orgId)}/waiver-files/${enc(fileId)}`),
  archiveSeason: async (orgId: string, seasonId: string, body: VersionRequest) =>
    SeasonDetail.parse(
      await createBrowserApiClient().request("POST", `${season(orgId, seasonId)}/archive`, {
        body,
      }),
    ),
  restoreSeason: async (orgId: string, seasonId: string, body: VersionRequest) =>
    SeasonDetail.parse(
      await createBrowserApiClient().request("POST", `${season(orgId, seasonId)}/restore`, {
        body,
      }),
    ),
  deleteSeason: async (orgId: string, seasonId: string, body: VersionRequest) => {
    await createBrowserApiClient().request("POST", `${season(orgId, seasonId)}/delete`, { body });
  },
};
