import type { PortalTabSlug } from "@/lib/portal-tabs";

/**
 * Tabs Overview may link to. Sign-ups and Schedules are pilot links (A2).
 * Other tabs stay hidden until their screens land.
 */
export const BUILT_PORTAL_TABS: readonly PortalTabSlug[] = [
  "overview",
  "registrations",
  "schedules",
];

export function portalTabHref(orgId: string, tab: PortalTabSlug): string | null {
  if (!BUILT_PORTAL_TABS.includes(tab)) return null;
  return `/orgs/${orgId}/${tab}`;
}
