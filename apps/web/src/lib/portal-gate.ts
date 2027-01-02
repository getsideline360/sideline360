import { isApiError, isForbidden } from "@sm/api-client";
import type { OrgSummary } from "@sm/contracts";

/** Pilot portal gate: Office Staff with only registrations.manage stay out. */
export const PORTAL_PERMISSION = "staff.manage" as const;

export type PortalFailure = "sign-in" | "denied" | "error";

export type PortalAccess =
  | { kind: "denied" }
  | { kind: "chooser"; orgs: OrgSummary[] }
  | { kind: "portal"; org: OrgSummary; orgs: OrgSummary[] };

/** Clubs the signed-in adult may open. Uses API permissions, never a client role flag. */
export function portalOrgs(orgs: readonly OrgSummary[]): OrgSummary[] {
  return orgs.filter((org) => org.permissions.includes(PORTAL_PERMISSION));
}

export function mapPortalFailure(error: unknown): PortalFailure {
  if (isApiError(error, "unauthenticated") || (isApiError(error) && error.status === 401)) {
    return "sign-in";
  }
  if (isForbidden(error) || (isApiError(error) && (error.status === 403 || error.status === 404))) {
    return "denied";
  }
  return "error";
}

export function portalAccess(input: {
  orgs: readonly OrgSummary[];
  orgId?: string | null;
  rememberedOrgId?: string | null;
}): PortalAccess {
  const orgs = portalOrgs(input.orgs);
  if (orgs.length === 0) return { kind: "denied" };
  if (input.orgId) {
    const org = orgs.find((item) => item.id === input.orgId);
    return org ? { kind: "portal", org, orgs } : { kind: "denied" };
  }
  if (input.rememberedOrgId) {
    const remembered = orgs.find((item) => item.id === input.rememberedOrgId);
    if (remembered) return { kind: "portal", org: remembered, orgs };
  }
  if (orgs.length > 1) return { kind: "chooser", orgs };
  const org = orgs[0];
  if (!org) return { kind: "denied" };
  return { kind: "portal", org, orgs };
}

/** Club id whose data may be loaded. A remembered or deep-linked id that is not allowed is never returned. */
export function clubIdToLoad(access: PortalAccess | null): string | null {
  return access?.kind === "portal" ? access.org.id : null;
}
