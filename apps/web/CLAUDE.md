# apps/web

Next.js App Router. Public pages render on the server. Signed-in pages run in the browser.

Auth uses the same Supabase accounts. The session lives in the browser (`@supabase/supabase-js`). The access token goes to the Hono API as `Authorization: Bearer` through `@sm/api-client`. No cookie session library, no database access, no service-role key, no Server Actions.

API calls use `cache: 'no-store'`. Responses send `Cache-Control: private, no-store`.

`/dev/kit` returns 404 in production. The local screenshot session needs `NEXT_PUBLIC_DEV_SESSION=1` and a non-production build. Production does not read that localStorage flag.

`/auth/mode` returns only to a same-origin path, or to `/`. A 401 from `/v1/me` goes to `/sign-in`. Any other failed `/v1/me` call shows the error state.
