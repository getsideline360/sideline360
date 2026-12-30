import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

function headerMap(
  routes: Array<{ headers: Array<{ key: string; value: string }> }>,
): Map<string, string> {
  const headers = new Map<string, string>();
  for (const route of routes) {
    for (const header of route.headers) {
      headers.set(header.key.toLowerCase(), header.value);
    }
  }
  return headers;
}

describe("security headers", () => {
  it("sets CSP, framing, content-type, and referrer protections", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const routes = (await nextConfig.headers?.()) ?? [];
    const headers = headerMap(routes);

    const csp = headers.get("content-security-policy");
    expect(csp).toBeTruthy();

    const framedByCsp = Boolean(csp?.toLowerCase().includes("frame-ancestors 'none'"));
    const framedByHeader = headers.has("x-frame-options");
    expect(framedByCsp || framedByHeader).toBe(true);

    expect(headers.has("x-content-type-options")).toBe(true);
    expect(headers.has("referrer-policy")).toBe(true);
  });
});
