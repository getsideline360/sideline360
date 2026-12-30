import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, isApiError, isForbidden, NetworkError } from "../src/index";

describe("createApiClient", () => {
  it("sends the access token as Authorization Bearer and never stores the response", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const client = createApiClient({
      baseUrl: "http://api.test",
      getAccessToken: () => "access-token",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await client.get("/v1/me");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call?.[0]).toBe("http://api.test/v1/me");
    const init = call?.[1];
    expect(init?.cache).toBe("no-store");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer access-token" });
  });

  it("turns HTTP 403 into a forbidden ApiError", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
      return new Response(JSON.stringify({ error: { code: "not_admin", message: "no" } }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    });
    const client = createApiClient({
      baseUrl: "http://api.test",
      getAccessToken: () => "access-token",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await expect(client.get("/v1/me")).rejects.toSatisfy(isForbidden);
  });

  it("retries with the refreshed token after a 401", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (auth === "Bearer stale-token") {
        return new Response(
          JSON.stringify({ error: { code: "unauthenticated", message: "expired" } }),
          {
            status: 401,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const refreshAccessToken = vi.fn(async () => "fresh-token");
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseUrl: "http://api.test",
      getAccessToken: () => "stale-token",
      refreshAccessToken,
      onUnauthorized,
      fetch: fetchMock as unknown as typeof fetch,
    });

    await expect(client.get("/v1/me")).resolves.toEqual({ ok: true });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer stale-token",
    });
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer fresh-token",
    });
  });

  it("calls onUnauthorized and throws unauthenticated when refresh returns null", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
      return new Response(
        JSON.stringify({ error: { code: "unauthenticated", message: "expired" } }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      );
    });
    const refreshAccessToken = vi.fn(async () => null);
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseUrl: "http://api.test",
      getAccessToken: () => "stale-token",
      refreshAccessToken,
      onUnauthorized,
      fetch: fetchMock as unknown as typeof fetch,
    });

    await expect(client.get("/v1/me")).rejects.toSatisfy((error: unknown) => {
      return (
        isApiError(error, "unauthenticated") && error instanceof ApiError && error.status === 401
      );
    });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("turns a network failure into NetworkError", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const client = createApiClient({
      baseUrl: "http://api.test",
      getAccessToken: () => "access-token",
      fetch: fetchMock as unknown as typeof fetch,
    });

    await expect(client.get("/v1/me")).rejects.toBeInstanceOf(NetworkError);
  });

  it("passes an aborted request through without wrapping it as NetworkError", async () => {
    const controller = new AbortController();
    controller.abort();
    const abortError = new DOMException("The operation was aborted.", "AbortError");
    const fetchMock = vi.fn(async () => {
      throw abortError;
    });
    const client = createApiClient({
      baseUrl: "http://api.test",
      getAccessToken: () => "access-token",
      fetch: fetchMock as unknown as typeof fetch,
    });

    try {
      await client.get("/v1/me", { signal: controller.signal });
      expect.unreachable("aborted request should reject");
    } catch (error) {
      expect(error).toBe(abortError);
      expect(error).not.toBeInstanceOf(NetworkError);
    }
  });
});
