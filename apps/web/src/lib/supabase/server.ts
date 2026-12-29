import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicConfig } from "../config";

/** Server Supabase client: Auth only. Data goes through `@sm/api-client`. */
export async function createServerSupabase() {
  const cookieStore = await cookies();
  const { supabaseUrl, supabasePublishableKey } = getPublicConfig();
  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component; middleware refreshes the session.
        }
      },
    },
  });
}
