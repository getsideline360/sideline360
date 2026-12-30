# apps/web

Next.js App Router. Public pages render on the server. Signed-in pages run in the browser.

Auth uses the same Supabase accounts. The session lives in the browser (`@supabase/supabase-js`). The access token goes to the Hono API as `Authorization: Bearer` through `@sm/api-client`. No cookie session library, no database access, no service-role key, no Server Actions.

API calls use `cache: 'no-store'`. Responses send `Cache-Control: private, no-store`.
