import type { MeResponse, SeasonCard, SeasonDetail } from "@sm/contracts";
import { PORTAL_PERMISSION } from "./portal-gate";
import type { PortalTabSlug } from "./portal-tabs";

export type ServiceStatus = "checking" | "online" | "unavailable";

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

/**
 * A registration page the hub Active tab would list: draft or live, not closed.
 * Null registration is a draft.
 */
export function registrationPageIsActive(
  registration: Pick<NonNullable<SeasonDetail["registration"]>, "state"> | null | undefined,
): boolean {
  if (registration === undefined) return false;
  if (!registration || registration.state === "not_opened") return true;
  return registration.state === "open";
}

/**
 * Count registration pages on the loaded current and upcoming seasons.
 * Ended seasons wait for the hub. Returns null until every counted season has loaded.
 */
export function registrationPageCount(
  seasons: readonly Pick<SeasonCard, "id" | "status">[],
  details: ReadonlyArray<
    { registration: Pick<NonNullable<SeasonDetail["registration"]>, "state"> | null } | undefined
  >,
): number | null {
  const counted = seasons
    .map((season, index) => ({ season, detail: details[index] }))
    .filter(({ season }) => season.status === "current" || season.status === "upcoming");
  if (counted.length === 0) return 0;
  if (counted.some(({ detail }) => detail === undefined)) return null;
  return counted.filter(({ detail }) => registrationPageIsActive(detail?.registration ?? null))
    .length;
}

export function registrationPageLabel(count: number): string {
  return count === 1 ? "1 registration page" : `${count} registration pages`;
}

export function portalNavCounts(
  registrations: number | null,
): Partial<Record<PortalTabSlug, number>> {
  return registrations !== null && registrations > 0 ? { registrations } : {};
}

/**
 * Top-bar season button. Drop the leading "Season" when the name already starts
 * with it, so a seed name like "Season 1" does not read "Season Season 1".
 */
export function seasonPickerLabel(name: string): string {
  const trimmed = name.trim();
  if (trimmed.toLowerCase().startsWith("season")) return trimmed;
  return `Season ${name}`;
}

/** Map `/healthz` into the sidebar card. The check only proves the API and database answer. */
export function serviceStatusFromHealth(input: {
  pending: boolean;
  fetching: boolean;
  reachable: boolean | undefined;
}): ServiceStatus {
  if (input.reachable === true) return "online";
  if (input.pending || input.fetching) return "checking";
  return "unavailable";
}
