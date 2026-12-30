/** Local screenshot session. Never available in production builds. */
export const DEV_SESSION_KEY = "sm-web-dev-session";

export function isDevSessionAllowed(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv !== "production";
}

export function isDevSessionActive(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  if (!isDevSessionAllowed(nodeEnv) || typeof window === "undefined") return false;
  return window.localStorage.getItem(DEV_SESSION_KEY) === "1";
}

export function startDevSession(): void {
  if (!isDevSessionAllowed()) return;
  window.localStorage.setItem(DEV_SESSION_KEY, "1");
}

export function clearDevSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEV_SESSION_KEY);
}
