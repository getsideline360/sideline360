import { ApiError, isApiError } from "@sm/api-client";
import { ApiErrorSchema, HTTP_STATUS_BY_ERROR_CODE } from "@sm/contracts";
import { getPublicConfig } from "./config";
import { isDevSessionActive } from "./dev-session";
import { getBrowserAccessToken, getBrowserAuth } from "./supabase/browser";

/**
 * `@sm/api-client` JSON-encodes every body and parses every success as JSON.
 * Waiver PDFs are raw `application/pdf` bytes, so this helper uses the same bearer
 * token and error envelope for those two routes only.
 */
async function accessToken(): Promise<string | null> {
  if (isDevSessionActive()) return "dev-session";
  return getBrowserAccessToken();
}

async function send(path: string, init: RequestInit, token: string | null): Promise<Response> {
  const { apiBaseUrl } = getPublicConfig();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${apiBaseUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

async function authorised(path: string, init: RequestInit): Promise<Response> {
  let res = await send(path, init, await accessToken());
  if (res.status === 401) {
    const { data } = await getBrowserAuth().refreshSession();
    const token = data.session?.access_token ?? null;
    if (token) res = await send(path, init, token);
  }
  if (res.status === 401) {
    await getBrowserAuth().signOut();
    throw new ApiError(401, "unauthenticated");
  }
  if (res.ok) return res;

  let code: ApiError["code"] =
    res.status === 404 ? "not_found" : res.status === 429 ? "rate_limited" : "bad_request";
  if (res.status >= 500) code = "internal";
  let fields: Record<string, string> | undefined;
  let conflict: ApiError["conflict"];
  try {
    const parsed = ApiErrorSchema.safeParse(await res.json());
    if (parsed.success) {
      code = parsed.data.error.code;
      fields = parsed.data.error.fields;
      const c = parsed.data.error.conflict;
      conflict = c && { ...c, changedAt: c.changedAt ?? new Date().toISOString() };
    }
  } catch {
    // Status is enough.
  }
  if (res.status === 403 && HTTP_STATUS_BY_ERROR_CODE[code] !== 403) {
    code = "not_admin";
  }
  throw new ApiError(res.status, code, fields, null, conflict);
}

export async function apiUploadPdf(
  orgId: string,
  fileName: string,
  bytes: ArrayBuffer,
): Promise<unknown> {
  const path = `/v1/admin/orgs/${encodeURIComponent(orgId)}/waiver-files`;
  const res = await authorised(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/pdf",
      "x-file-name": encodeURIComponent(fileName),
    },
    body: bytes,
  });
  return res.json() as Promise<unknown>;
}

export async function apiBinary(path: string): Promise<Blob> {
  const res = await authorised(path, { method: "GET", headers: { Accept: "application/pdf" } });
  return res.blob();
}

export async function apiBinaryPost(path: string): Promise<Blob> {
  const res = await authorised(path, { method: "POST", headers: { Accept: "application/pdf" } });
  return res.blob();
}

export { isApiError };
