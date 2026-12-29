import { createBrowserClient } from "@supabase/ssr";
import { getPublicConfig } from "../config";

/** Browser Supabase client: Auth only. */
export function createBrowserSupabase() {
  const { supabaseUrl, supabasePublishableKey } = getPublicConfig();
  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
