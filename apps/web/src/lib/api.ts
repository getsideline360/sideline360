import { createApiClient } from "@sm/api-client";
import { getPublicConfig } from "./config";
import { isDevSessionActive } from "./dev-session";
import { createBrowserSupabase, getBrowserAccessToken } from "./supabase/browser";

/** Browser API client. Sends the Supabase access token to the Hono API. */
export function createBrowserApiClient() {
  const { apiBaseUrl } = getPublicConfig();
  return createApiClient({
    baseUrl: apiBaseUrl,
    getAccessToken: async () => {
      if (isDevSessionActive()) return "dev-session";
      return getBrowserAccessToken();
    },
    refreshAccessToken: async () => {
      const { data } = await createBrowserSupabase().auth.refreshSession();
      return data.session?.access_token ?? null;
    },
    onUnauthorized: async () => {
      await createBrowserSupabase().auth.signOut();
    },
  });
}
