/** Client lock length used when Supabase rate-limits code entry. */
export const LOCK_MS = 10 * 60_000;

/** In-memory only. The email never goes to sessionStorage or localStorage. */
const locks = new Map<string, number>();

export function lockRemainingMs(startedAt: number, now: number): number {
  return Math.max(0, startedAt + LOCK_MS - now);
}

export function isLockActive(startedAt: number | null, now: number): boolean {
  if (startedAt === null) return false;
  return lockRemainingMs(startedAt, now) > 0;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function readLockStarted(email: string): number | null {
  const started = locks.get(normalizeEmail(email));
  return typeof started === "number" ? started : null;
}

export function writeLockStarted(email: string, startedAt: number): void {
  locks.set(normalizeEmail(email), startedAt);
}

export function clearLock(email: string): void {
  locks.delete(normalizeEmail(email));
}

export function resetLocksForTests(): void {
  locks.clear();
}
