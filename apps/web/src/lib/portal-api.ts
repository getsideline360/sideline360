import {
  HealthResponse,
  type MeResponse as Me,
  MeResponse,
  type NoticeItem as Notice,
  NoticeItem,
  type NoticesResponse as Notices,
  NoticesResponse,
  type OrgDetail as Org,
  OrgDetail,
  type OrgsResponse as Orgs,
  OrgsResponse,
  type ProfileResponse as ProfileBody,
  ProfileResponse,
  type SeasonDetail as Season,
  SeasonDetail,
  type UpdateMeRequest,
} from "@sm/contracts";
import { createBrowserApiClient } from "./api";
import { getPublicConfig } from "./config";

export async function fetchMe(): Promise<Me> {
  return MeResponse.parse(await createBrowserApiClient().get("/v1/me"));
}

export async function fetchAdminOrgs(): Promise<Orgs> {
  return OrgsResponse.parse(await createBrowserApiClient().get("/v1/admin/orgs"));
}

export async function fetchAdminOrg(orgId: string): Promise<Org> {
  return OrgDetail.parse(await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}`));
}

export async function fetchSeasonDetail(orgId: string, seasonId: string): Promise<Season> {
  return SeasonDetail.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/seasons/${seasonId}`),
  );
}

const HEALTH_TIMEOUT_MS = 8_000;

/** Unauthenticated `/healthz`. True only when the API reports ok. */
export async function fetchApiReachable(): Promise<boolean> {
  const { apiBaseUrl } = getPublicConfig();
  try {
    const response = await fetch(`${apiBaseUrl}/healthz`, {
      cache: "no-store",
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!response.ok) return false;
    return HealthResponse.safeParse(await response.json()).success;
  } catch {
    return false;
  }
}

export async function fetchNotices(cursor?: string | null): Promise<Notices> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return NoticesResponse.parse(await createBrowserApiClient().get(`/v1/notices${query}`));
}

export async function fetchNotice(noticeId: string): Promise<Notice> {
  return NoticeItem.parse(await createBrowserApiClient().get(`/v1/notices/${noticeId}`));
}

export async function markNoticeRead(noticeId: string): Promise<void> {
  await createBrowserApiClient().request("POST", `/v1/notices/${noticeId}/read`);
}

export async function updateMe(body: UpdateMeRequest): Promise<ProfileBody> {
  return ProfileResponse.parse(await createBrowserApiClient().request("PATCH", "/v1/me", { body }));
}
