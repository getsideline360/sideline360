import { ApiError, NetworkError } from "@sm/api-client";
import { describe, expect, it } from "vitest";
import { homeGate } from "../src/lib/home-gate";

describe("home page gate", () => {
  it("waits until the session check finishes", () => {
    expect(homeGate({ ready: false, dev: false, pending: false, error: null })).toBe("loading");
  });

  it("sends a 401 to sign-in and a 403 to permission denied", () => {
    expect(
      homeGate({
        ready: true,
        dev: false,
        pending: false,
        error: new ApiError(401, "unauthenticated"),
      }),
    ).toBe("sign-in");
    expect(
      homeGate({
        ready: true,
        dev: false,
        pending: false,
        error: new ApiError(403, "not_admin"),
      }),
    ).toBe("denied");
  });

  it("shows the error state when the API fails or cannot be reached", () => {
    expect(
      homeGate({
        ready: true,
        dev: false,
        pending: false,
        error: new ApiError(500, "internal"),
      }),
    ).toBe("error");
    expect(homeGate({ ready: true, dev: false, pending: false, error: new NetworkError() })).toBe(
      "error",
    );
  });

  it("shows the shell only after a successful load, or in the local dev session", () => {
    expect(homeGate({ ready: true, dev: false, pending: true, error: null })).toBe("loading");
    expect(homeGate({ ready: true, dev: false, pending: false, error: null })).toBe("shell");
    expect(homeGate({ ready: true, dev: true, pending: false, error: null })).toBe("shell");
  });
});
