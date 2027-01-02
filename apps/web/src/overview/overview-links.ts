import type { PortalTabSlug } from "@/lib/portal-tabs";

/**
 * Tabs whose feature screens have landed. Overview hides in-page links to a tab
 * that is still a stub (brief 217 Depends on 212, 213, 214, 216).
 */
export const BUILT_PORTAL_TABS: readonly PortalTabSlug[] = ["overview"];

export function portalTabHref(orgId: string, tab: PortalTabSlug): string | null {
  if (!BUILT_PORTAL_TABS.includes(tab)) return null;
  return `/orgs/${orgId}/${tab}`;
}
