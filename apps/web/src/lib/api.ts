import { createApiClient } from "@sm/api-client";
import { cookies } from "next/headers";
import { getPublicConfig } from "./config";
import { DEV_SESSION_COOKIE, isDevSessionActive } from "./dev-session";
import { createServerSupabase } from "./supabase/server";

/** Server-side API client. Reads the Supabase access token and calls only the Hono API. */
export async function createServerApiClient() {
  const { apiBaseUrl } = getPublicConfig();
  return createApiClient({
    baseUrl: apiBaseUrl,
    getAccessToken: async () => {
      const cookieStore = await cookies();
      if (isDevSessionActive(cookieStore.get(DEV_SESSION_COOKIE)?.value)) {
        return "dev-session";
      }
      const supabase = await createServerSupabase();
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    },
  });
}
