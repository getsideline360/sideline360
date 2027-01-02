import type { PortalTabSlug } from "@/lib/portal-tabs";

/**
 * Flip these to true in a later small commit once 211 PR 2 and 216 land on main.
 * Until then Overview hides links to those stub tabs.
 */
export const REGISTRATIONS_TAB_ON_MAIN = false;
export const SCHEDULES_TAB_ON_MAIN = false;

/**
 * Tabs Overview may link to on the base this brief merges into (main).
 * Sign-ups wait for 211 PR 2. Schedules wait for 216.
 */
export const BUILT_PORTAL_TABS: readonly PortalTabSlug[] = [
  "overview",
  ...(REGISTRATIONS_TAB_ON_MAIN ? (["registrations"] as const) : []),
  ...(SCHEDULES_TAB_ON_MAIN ? (["schedules"] as const) : []),
];

export function portalTabHref(orgId: string, tab: PortalTabSlug): string | null {
  if (!BUILT_PORTAL_TABS.includes(tab)) return null;
  return `/orgs/${orgId}/${tab}`;
}
