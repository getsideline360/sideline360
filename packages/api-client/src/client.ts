import { type ApiErrorCode, ApiErrorSchema, HTTP_STATUS_BY_ERROR_CODE } from "@sm/contracts";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode) {
    super(`API ${status} ${code}`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export class NetworkError extends Error {
  constructor() {
    super("Network request failed");
    this.name = "NetworkError";
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** True when the API refused the call with HTTP 403. */
export const isForbidden = (e: unknown): boolean => isApiError(e) && e.status === 403;

type TokenSource = () => Promise<string | null> | string | null;

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken: TokenSource;
  fetch?: typeof fetch;
}

export interface ApiClient {
  get(path: string, init?: { signal?: AbortSignal }): Promise<unknown>;
}

function codeForStatus(status: number): ApiErrorCode {
  if (status === 401) return "unauthenticated";
  if (status === 403) return "not_admin";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "internal";
  return "bad_request";
}

/**
 * Shared Hono API client. Every call uses `cache: 'no-store'` and, when a token is
 * present, `Authorization: Bearer`. Platform token storage stays in the adapter.
 */
export function createApiClient(opts: ApiClientOptions): ApiClient {
  const doFetch = opts.fetch ?? fetch;
  const base = opts.baseUrl.replace(/\/$/, "");

  return {
    async get(path, init) {
      const token = await opts.getAccessToken();
      const headers: Record<string, string> = { Accept: "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      let res: Response;
      try {
        res = await doFetch(`${base}${path}`, {
          method: "GET",
          headers,
          cache: "no-store",
          ...(init?.signal ? { signal: init.signal } : null),
        });
      } catch (cause) {
        if (init?.signal?.aborted) throw cause;
        throw new NetworkError();
      }
      if (res.ok) {
        if (res.status === 204) return null;
        return (await res.json()) as unknown;
      }
      let code = codeForStatus(res.status);
      try {
        const body: unknown = await res.json();
        const parsed = ApiErrorSchema.safeParse(body);
        if (parsed.success) code = parsed.data.error.code;
      } catch {
        // Body is unused: status is enough, and bodies can hold personal data.
      }
      if (res.status === 403 && HTTP_STATUS_BY_ERROR_CODE[code] !== 403) {
        code = "not_admin";
      }
      throw new ApiError(res.status, code);
    },
  };
}
