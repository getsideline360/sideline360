import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicConfig } from "../config";

let client: SupabaseClient | null = null;

function browserClient(): SupabaseClient {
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

/** Browser Supabase Auth only. The session stays in the browser, not in SSR cookies. */
export function getBrowserAuth() {
  return browserClient().auth;
}

export async function getBrowserAccessToken(): Promise<string | null> {
  const { data } = await getBrowserAuth().getSession();
  return data.session?.access_token ?? null;
}
