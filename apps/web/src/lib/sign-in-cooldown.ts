/** Approved resend wait. The mockup's 0:45 is an example only. */
export const RESEND_COOLDOWN_MS = 60_000;

export function cooldownRemainingMs(startedAt: number, now: number): number {
  return Math.max(0, startedAt + RESEND_COOLDOWN_MS - now);
}

export function isCooldownActive(startedAt: number | null, now: number): boolean {
  if (startedAt === null) return false;
  return cooldownRemainingMs(startedAt, now) > 0;
}

export function cooldownLabel(remainingMs: number): string {
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
