# apps/web

Next.js App Router scaffold. Talks only to `apps/api` through `@sm/api-client`. Auth is Supabase with `@supabase/ssr` cookies. No database access, no service-role key, no Server Actions.

Signed-in routes are `force-dynamic`. API calls use `cache: 'no-store'`.
