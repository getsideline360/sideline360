import {
  OrgActivityResponse,
  OrgDetail,
  SeasonDetail,
  SeasonPayments,
  SeasonRegistrationsResponse,
  SeasonSchedule,
  SeasonScheduleSummary,
} from "@sm/contracts";
import { createBrowserApiClient } from "@/lib/api";

export async function fetchOverviewOrg(orgId: string): Promise<OrgDetail> {
  return OrgDetail.parse(await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}`));
}

export async function fetchOverviewSeason(orgId: string, seasonId: string): Promise<SeasonDetail> {
  return SeasonDetail.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/seasons/${seasonId}`),
  );
}

export async function fetchOverviewRegistrations(
  orgId: string,
  seasonId: string,
): Promise<SeasonRegistrationsResponse> {
  return SeasonRegistrationsResponse.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/registrations`),
  );
}

export async function fetchOverviewPayments(
  orgId: string,
  seasonId: string,
): Promise<SeasonPayments> {
  return SeasonPayments.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/payments`),
  );
}

export async function fetchOverviewSchedule(
  orgId: string,
  seasonId: string,
): Promise<SeasonSchedule> {
  return SeasonSchedule.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/schedule`),
  );
}

export async function fetchOverviewScheduleSummary(
  orgId: string,
  seasonId: string,
): Promise<SeasonScheduleSummary> {
  return SeasonScheduleSummary.parse(
    await createBrowserApiClient().get(
      `/v1/admin/orgs/${orgId}/seasons/${seasonId}/schedule/summary`,
    ),
  );
}

export async function fetchOverviewActivity(orgId: string): Promise<OrgActivityResponse> {
  return OrgActivityResponse.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/activity?limit=8`),
  );
}
