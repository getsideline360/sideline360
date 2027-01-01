import {
  type MeResponse as Me,
  MeResponse,
  type NoticesResponse as Notices,
  NoticesResponse,
  type OrgDetail as Org,
  OrgDetail,
  type OrgsResponse as Orgs,
  OrgsResponse,
} from "@sm/contracts";
import { createBrowserApiClient } from "./api";

export async function fetchMe(): Promise<Me> {
  return MeResponse.parse(await createBrowserApiClient().get("/v1/me"));
}

export async function fetchAdminOrgs(): Promise<Orgs> {
  return OrgsResponse.parse(await createBrowserApiClient().get("/v1/admin/orgs"));
}

export async function fetchAdminOrg(orgId: string): Promise<Org> {
  return OrgDetail.parse(await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}`));
}

export async function fetchNotices(): Promise<Notices> {
  return NoticesResponse.parse(await createBrowserApiClient().get("/v1/notices"));
}

export async function markNoticeRead(noticeId: string): Promise<void> {
  await createBrowserApiClient().request("POST", `/v1/notices/${noticeId}/read`);
}
