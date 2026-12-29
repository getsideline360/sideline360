import { describe, expect, it, vi } from "vitest";
import { createApiClient, isForbidden } from "../src/index";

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
});
