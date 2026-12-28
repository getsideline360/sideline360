/**
 * 059: what a provider sign-in tells profile setup. Apple's name is kept in memory only, with the address it came with (as
 * 055's `accountDraft`), so another sign-in starts empty; profile setup forgets it once the profile is saved.
 */
let held: { email: string; first: string; last: string } | null = null;

export function setProviderName(
  email: string | null,
  name: { first?: string; last?: string },
): void {
  held = email ? { email, first: name.first ?? "", last: name.last ?? "" } : null;
}

export function providerNameFor(
  email: string | null,
): { firstName: string; lastName: string } | null {
  if (!held || !email || held.email.toLowerCase() !== email.toLowerCase()) return null;
  return { firstName: held.first, lastName: held.last };
}

export function clearProviderName(): void {
  held = null;
}

/** Apple's "Hide My Email" address: a new account that matches no existing one and no invite. */
export function isRelayAddress(email: string | null): boolean {
  return !!email && email.trim().toLowerCase().endsWith("@privaterelay.appleid.com");
}
