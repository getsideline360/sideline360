// Derived from apps/mobile/src/api/client.ts. Mobile still imports its own file.
// Differences: token refresh and sign-out are adapters; every fetch uses cache: "no-store";
// there is no React Native __DEV__ contract check and no typed endpoint table.
import {
  type ApiErrorCode,
  ApiErrorSchema,
  type EditConflict,
  HTTP_STATUS_BY_ERROR_CODE,
} from "@sm/contracts";

export type ApiConflict = Omit<EditConflict, "current"> & {
  current?: EditConflict["current"] | undefined;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fields: Record<string, string> | undefined;
  readonly childId: string | null;
  readonly conflict: ApiConflict | undefined;

  constructor(
    status: number,
    code: ApiErrorCode,
    fields?: Record<string, string>,
    childId: string | null = null,
    conflict?: ApiConflict,
  ) {
    super(`API ${status} ${code}`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.childId = childId;
    this.conflict = conflict;
  }
}

export class NetworkError extends Error {
  constructor() {
    super("Network request failed");
    this.name = "NetworkError";
  }
}

export const isApiError = (e: unknown, code?: ApiErrorCode): e is ApiError =>
  e instanceof ApiError && (code === undefined || e.code === code);

export const isForbidden = (e: unknown): boolean => isApiError(e) && e.status === 403;

type TokenSource = () => Promise<string | null> | string | null;

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken: TokenSource;
  refreshAccessToken?: () => Promise<string | null>;
  onUnauthorized?: () => Promise<void> | void;
  fetch?: typeof fetch;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiClient {
  request(method: Method, path: string, opts?: RequestOptions): Promise<unknown>;
  get(path: string, init?: { signal?: AbortSignal }): Promise<unknown>;
}

const CHILD_PATH = /^\/v1\/children\/([^/?]+)/;

function codeForStatus(status: number): ApiErrorCode {
  if (status === 401) return "unauthenticated";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "internal";
  return "bad_request";
}

export function createApiClient(opts: ApiClientOptions): ApiClient {
  const doFetch = opts.fetch ?? fetch;
  const base = opts.baseUrl.replace(/\/$/, "");

  async function send(method: Method, path: string, token: string | null, req: RequestOptions) {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (req.body !== undefined) headers["Content-Type"] = "application/json";
    Object.assign(headers, req.headers);
    try {
      return await doFetch(`${base}${path}`, {
        method,
        headers,
        cache: "no-store",
        ...(req.body !== undefined ? { body: JSON.stringify(req.body) } : null),
        ...(req.signal ? { signal: req.signal } : null),
      });
    } catch (cause) {
      if (req.signal?.aborted) throw cause;
      throw new NetworkError();
    }
  }

  async function authorised(method: Method, path: string, req: RequestOptions) {
    let res = await send(method, path, await opts.getAccessToken(), req);
    if (res.status === 401 && opts.refreshAccessToken) {
      const token = await opts.refreshAccessToken();
      if (token) res = await send(method, path, token, req);
    }
    if (res.status === 401) {
      await opts.onUnauthorized?.();
      throw new ApiError(401, "unauthenticated");
    }
    if (res.ok) return res;

    let code = codeForStatus(res.status);
    let fields: Record<string, string> | undefined;
    let conflict: ApiConflict | undefined;
    try {
      const parsed = ApiErrorSchema.safeParse(await res.json());
      if (parsed.success) {
        code = parsed.data.error.code;
        fields = parsed.data.error.fields;
        const c = parsed.data.error.conflict;
        conflict = c && { ...c, changedAt: c.changedAt ?? new Date().toISOString() };
      }
    } catch {
      // Status is enough; bodies can hold personal data.
    }
    if (res.status === 403 && HTTP_STATUS_BY_ERROR_CODE[code] !== 403) {
      code = "not_admin";
    }
    const childId = res.status === 404 ? (CHILD_PATH.exec(path)?.[1] ?? null) : null;
    throw new ApiError(res.status, code, fields, childId, conflict);
  }

  return {
    async request(method, path, req = {}) {
      const res = await authorised(method, path, req);
      if (res.status === 204) return null;
      return (await res.json()) as unknown;
    },
    get(path, init) {
      return this.request("GET", path, init?.signal ? { signal: init.signal } : {});
    },
  };
}
