#!/usr/bin/env bash
# Web guardrails: apps/web talks only to the Hono API. Skips cleanly when apps/web is absent.
# @supabase/supabase-js may be imported only in apps/web/src/lib/supabase/browser.ts, and that
# file may export only the auth object. The scan covers all of apps/web except Markdown, the
# package manifest, and generated *.tsbuildinfo files, so a leak in config, scripts, or tests still fails. Also fails on database
# clients, .rpc(, Server Actions, and secret names. A stored client can still call .from( under
# another name, so the import rule is the check that keeps PostgREST out.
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

db_pat='from ["'\''](pg|postgres|postgres\.js|drizzle-orm|@prisma/client|prisma|kysely)["'\'']|require\(["'\''](pg|postgres|drizzle-orm|@prisma/client|kysely)["'\'']\)'
if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next \
    -e "$db_pat" apps/web; then
  fail "database client import found under apps/web"
fi

if grep -rEn --binary-files=without-match \
    --exclude-dir=node_modules --exclude-dir=.next --exclude='*.md' \
    -e 'supabase\.from\(|\.rpc\(' apps/web; then
  fail "direct PostgREST use found under apps/web"
fi

if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next --exclude='*.md' \
    -e '^["'\'']use server["'\'']' apps/web; then
  fail "Server Actions are not allowed in apps/web"
fi

if grep -rEn --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next --exclude='*.md' \
    -e '@supabase/ssr' apps/web; then
  fail "@supabase/ssr cookie sessions are not allowed in apps/web"
fi

auth_file="apps/web/src/lib/supabase/browser.ts"
# The package manifest names the dependency. That line is not an import.
manifest="apps/web/package.json"
while IFS= read -r file; do
  [[ "$file" == "$auth_file" || "$file" == "$manifest" ]] && continue
  fail "@supabase/supabase-js may be imported only in $auth_file ($file)"
done < <(grep -rEl --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.next --exclude='*.md' --exclude='*.tsbuildinfo' \
  -e '@supabase/supabase-js' apps/web || true)

if [[ -f "$auth_file" ]]; then
  if grep -En --binary-files=without-match -e '^export ' "$auth_file" \
    | grep -Ev 'export (async )?function (getBrowserAuth|getBrowserAccessToken)\b|export type '; then
    fail "$auth_file may export only the auth object"
  fi
  if ! grep -q 'export function getBrowserAuth' "$auth_file"; then
    fail "$auth_file must export getBrowserAuth"
  fi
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
