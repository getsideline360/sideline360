#!/usr/bin/env bash
# Web scaffold guardrails (specs/144-web-scaffold): the browser app talks only to the Hono API,
# holds no server secrets, and never statically renders signed-in pages.
set -euo pipefail
cd "$(dirname "$0")/../.."

fail() { echo "web-guardrails: $*" >&2; exit 1; }

[[ -d apps/web ]] || exit 0

# No database drivers, service-role material, or Stripe secrets under apps/web.
secret_pat='service_role|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE|DATABASE_URL|STRIPE_SECRET_KEY|sk_live_|sk_test_|sb_secret_'
if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next --exclude='.env*' \
    -e "$secret_pat" apps/web; then
  fail "server-side secret names found under apps/web"
fi

db_pat='from ["'\'']postgres|from ["'\'']pg["'\'']|@supabase/supabase-js/dist/module/lib/Postgrest|createClient\(.*SERVICE'
if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next \
    -e 'from ["'\'']postgres["'\'']|from ["'\'']pg["'\'']|postgres\(' apps/web/src; then
  fail "database import found under apps/web"
fi

if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next \
    -e '^["'\'']use server["'\'']' apps/web/src; then
  fail "Server Actions are not allowed in apps/web"
fi

# Direct fetch to the API belongs in packages/api-client only.
if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next \
    -e 'fetch\([^)]*/v1/' apps/web/src; then
  fail "direct API fetch found in apps/web; use @sm/api-client"
fi

grep -q 'force-dynamic' apps/web/src/app/layout.tsx \
  || fail "root layout must export dynamic = force-dynamic"
grep -q 'force-dynamic' apps/web/src/app/page.tsx \
  || fail "signed-in page must export dynamic = force-dynamic"

grep -q 'cache: "no-store"' packages/api-client/src/client.ts \
  || grep -q "cache: 'no-store'" packages/api-client/src/client.ts \
  || fail "api-client must use cache: no-store"

grep -q 'Authorization' packages/api-client/src/client.ts \
  || fail "api-client must send Authorization Bearer"

grep -q '@supabase/ssr' apps/web/src/lib/supabase/server.ts \
  || fail "web sign-in must use @supabase/ssr"

# Production must not honour the local screenshot session.
grep -q 'nodeEnv !== "production"' apps/web/src/lib/dev-session.ts \
  || fail "dev-only session must be compiled out of production"

echo "web-guardrails: ok"
