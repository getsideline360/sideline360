/** Local screenshot session. Production builds cannot turn this on or read it. */
export const DEV_SESSION_KEY = "sm-web-dev-session";

export function isKitAllowed(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv !== "production";
}

export function isDevSessionAllowed(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  flag: string | undefined = process.env.NEXT_PUBLIC_DEV_SESSION,
): boolean {
  return nodeEnv !== "production" && flag === "1";
}

type SessionStore = {
  getItem(key: string): string | null;
};

/** Reads the local screenshot flag only when the dev gate is open. Production never reads storage. */
export function readDevSession(
  store: SessionStore | null,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  flag: string | undefined = process.env.NEXT_PUBLIC_DEV_SESSION,
): boolean {
  if (!isDevSessionAllowed(nodeEnv, flag) || store === null) return false;
  return store.getItem(DEV_SESSION_KEY) === "1";
}

export function isDevSessionActive(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  flag: string | undefined = process.env.NEXT_PUBLIC_DEV_SESSION,
): boolean {
  if (typeof window === "undefined") return false;
  return readDevSession(window.localStorage, nodeEnv, flag);
}

export function startDevSession(): void {
  if (!isDevSessionAllowed() || typeof window === "undefined") return;
  window.localStorage.setItem(DEV_SESSION_KEY, "1");
}

export function clearDevSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEV_SESSION_KEY);
}
