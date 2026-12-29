/**
 * Local screenshot session. Never available when NODE_ENV is production: Next.js
 * inlines that value, so a production build cannot turn this on.
 */
export const DEV_SESSION_COOKIE = "sm-web-dev-session";

export function isDevSessionAllowed(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv !== "production";
}

export function isDevSessionActive(
  cookieValue: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return isDevSessionAllowed(nodeEnv) && cookieValue === "1";
}
