/** Public web config. Only NEXT_PUBLIC_* values; no secrets. */
export function getPublicConfig(): {
  supabaseUrl: string;
  supabasePublishableKey: string;
  apiBaseUrl: string;
} {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
  };
}
