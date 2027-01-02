import type { MeResponse } from "@sm/contracts";
import { PORTAL_PERMISSION } from "./portal-gate";
import type { PortalTabSlug } from "./portal-tabs";

/** Display name from `/v1/me`. Falls back to email when the profile is missing. */
export function portalProfileName(me: Pick<MeResponse, "email" | "profile">): string {
  if (!me.profile) return me.email;
  const name = `${me.profile.firstName} ${me.profile.lastName}`.trim();
  return name.length > 0 ? name : me.email;
}

/**
 * Role line under the profile name. `/v1/me` has no role label, so the portal
 * uses the same `staff.manage` gate that admits an Org Admin.
 */
export function portalProfileRole(permissions: readonly string[]): string | null {
  return permissions.includes(PORTAL_PERMISSION) ? "Org Admin" : null;
}

/** Registrations badge: season detail `registeredCount` when the API sent it. */
export function registrationsNavCount(
  detail: { registration: { registeredCount: number } | null } | null | undefined,
): number | null {
  const count = detail?.registration?.registeredCount;
  return typeof count === "number" ? count : null;
}

export function portalNavCounts(
  registrations: number | null,
): Partial<Record<PortalTabSlug, number>> {
  return registrations === null ? {} : { registrations };
}

/** Live Sync is shown only when `/healthz` reports the API and database are up. */
export function liveSyncActive(reachable: boolean | null | undefined): boolean {
  return reachable === true;
}
