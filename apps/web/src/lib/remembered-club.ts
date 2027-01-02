/** Device memory for the last club opened. Stores only the org id. */
export const LAST_CLUB_KEY = "sm-web-last-org";

const ORG_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ClubStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
};

export function readRememberedClubId(store: ClubStore | null): string | null {
  if (!store) return null;
  const value = store.getItem(LAST_CLUB_KEY);
  if (!value || !ORG_ID.test(value)) return null;
  return value;
}

export function rememberClubId(store: ClubStore | null, orgId: string): void {
  if (!store || !ORG_ID.test(orgId)) return;
  store.setItem(LAST_CLUB_KEY, orgId);
}

export function rememberedClubIfAllowed(
  rememberedOrgId: string | null | undefined,
  allowedOrgIds: readonly string[],
): string | null {
  if (!rememberedOrgId) return null;
  return allowedOrgIds.includes(rememberedOrgId) ? rememberedOrgId : null;
}

export function browserClubStore(): ClubStore | null {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}
