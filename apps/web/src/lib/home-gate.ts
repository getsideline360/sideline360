import { isApiError, isForbidden } from "@sm/api-client";

export type HomeGate = "loading" | "sign-in" | "denied" | "error" | "shell";

/** What the signed-in home page should show after the session and `/v1/me` checks. */
export function homeGate(input: {
  ready: boolean;
  dev: boolean;
  pending: boolean;
  error: unknown;
}): HomeGate {
  if (!input.ready) return "loading";
  if (input.dev) return "shell";
  if (input.pending) return "loading";
  if (input.error) {
    if (isApiError(input.error, "unauthenticated")) return "sign-in";
    if (isForbidden(input.error)) return "denied";
    return "error";
  }
  return "shell";
}
