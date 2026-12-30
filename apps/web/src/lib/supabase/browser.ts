import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicConfig } from "../config";

let client: SupabaseClient | null = null;

/** Browser Supabase client: Auth only. Session stays in the browser, not in SSR cookies. */
export function createBrowserSupabase(): SupabaseClient {
  const { supabaseUrl, supabasePublishableKey } = getPublicConfig();
  client ??= createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

export async function getBrowserAccessToken(): Promise<string | null> {
  const { data } = await createBrowserSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}
