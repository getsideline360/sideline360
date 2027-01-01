export const PORTAL_TABS = [
  { slug: "overview", label: "Overview", icon: "overview" },
  { slug: "registrations", label: "Registrations", icon: "registrations" },
  { slug: "seasons", label: "Seasons & Divisions", icon: "seasons" },
  { slug: "teams", label: "Teams & Rosters", icon: "teams" },
  { slug: "coaches", label: "Coaches & Compliance", icon: "coaches" },
  { slug: "schedules", label: "Schedules & Venues", icon: "schedules" },
  { slug: "announcements", label: "Announcements", icon: "announcements" },
  { slug: "volunteers", label: "Volunteers", icon: "volunteers" },
  { slug: "finance", label: "Finances & Payouts", icon: "finance" },
  { slug: "add-ons", label: "Add-Ons", icon: "addons" },
  { slug: "settings", label: "Settings", icon: "settings" },
] as const;

export type PortalTabSlug = (typeof PORTAL_TABS)[number]["slug"];

export function isPortalTab(value: string): value is PortalTabSlug {
  return PORTAL_TABS.some((tab) => tab.slug === value);
}

export function portalTab(slug: string) {
  return PORTAL_TABS.find((tab) => tab.slug === slug) ?? PORTAL_TABS[0];
}

export function orgInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? "";
  return `${first}${second}`.toUpperCase();
}
