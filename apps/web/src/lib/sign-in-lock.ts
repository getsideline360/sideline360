/** Mockup lock length. Supabase does not return a remaining wait, so the screen uses this timer. */
export const LOCK_MS = 10 * 60_000;

const LOCK_KEY = "sm-signin-lock";

export type LockStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function lockRemainingMs(startedAt: number, now: number): number {
  return Math.max(0, startedAt + LOCK_MS - now);
}

export function isLockActive(startedAt: number | null, now: number): boolean {
  if (startedAt === null) return false;
  return lockRemainingMs(startedAt, now) > 0;
}

function readMap(store: LockStore): Record<string, number> {
  const raw = store.getItem(LOCK_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const next: Record<string, number> = {};
    for (const [email, started] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof started === "number") next[email] = started;
    }
    return next;
  } catch {
    return {};
  }
}

function writeMap(store: LockStore, map: Record<string, number>): void {
  store.setItem(LOCK_KEY, JSON.stringify(map));
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function readLockStarted(email: string, store: LockStore): number | null {
  const started = readMap(store)[normalizeEmail(email)];
  return typeof started === "number" ? started : null;
}

export function writeLockStarted(email: string, startedAt: number, store: LockStore): void {
  const map = readMap(store);
  map[normalizeEmail(email)] = startedAt;
  writeMap(store, map);
}

export function clearLock(email: string, store: LockStore): void {
  const map = readMap(store);
  delete map[normalizeEmail(email)];
  if (Object.keys(map).length === 0) store.removeItem(LOCK_KEY);
  else writeMap(store, map);
}

export function browserLockStore(): LockStore | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage;
}
