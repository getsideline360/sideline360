#!/usr/bin/env bash
# Web guardrails: apps/web talks only to the Hono API. Skips cleanly when apps/web is absent.
# Fails on database clients, PostgREST (.from / .rpc), Server Actions, and secret names.
set -euo pipefail

root="${WEB_GUARDRAILS_ROOT:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$root"

fail() { echo "web-guardrails: $*" >&2; exit 1; }

if [[ ! -d apps/web ]]; then
  echo "web-guardrails: skip (apps/web is not in this checkout)"
  exit 0
fi

secret_pat='service_role|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE|SUPABASE_SERVICE_ROLE_KEY|DATABASE_URL|STRIPE_SECRET_KEY|sk_live_|sk_test_|sb_secret_'
if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next --exclude='.env*' \
    -e "$secret_pat" apps/web; then
  fail "server-side secret names found under apps/web"
fi

db_pat='from ["'\''](pg|postgres|postgres\.js|drizzle-orm|@prisma/client|prisma|kysely|@supabase/supabase-js)["'\'']|require\(["'\''](pg|postgres|drizzle-orm|@prisma/client|kysely)["'\'']\)|postgres\(|createClient\([^)]*SERVICE'
if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next \
    -e "$db_pat" apps/web; then
  fail "database client import found under apps/web"
fi

if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next \
    -e 'supabase\.from\(|\.from\(["'\'']|\.rpc\(' apps/web/src; then
  fail "direct PostgREST use found under apps/web"
fi

if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next \
    -e '^["'\'']use server["'\'']' apps/web/src; then
  fail "Server Actions are not allowed in apps/web"
fi

if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next \
    -e '@supabase/ssr' apps/web; then
  fail "@supabase/ssr cookie sessions are not allowed in apps/web"
fi

if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next \
    -e 'fetch\([^)]*/v1/' apps/web/src; then
  fail "direct API fetch found in apps/web; use @sm/api-client"
fi

if [[ -f packages/api-client/src/client.ts ]]; then
  grep -q 'cache: "no-store"' packages/api-client/src/client.ts \
    || grep -q "cache: 'no-store'" packages/api-client/src/client.ts \
    || fail "api-client must use cache: no-store"
  grep -q 'Authorization' packages/api-client/src/client.ts \
    || fail "api-client must send Authorization Bearer"
fi

echo "web-guardrails: ok"
