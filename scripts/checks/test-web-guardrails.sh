#!/usr/bin/env bash
# Self-test: the web guardrail skips when apps/web is absent, and fails on planted forbidden imports.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
script="$here/web-guardrails.sh"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/web-guardrails.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

# Absent apps/web: skip, exit 0.
mkdir -p "$tmp/packages/api-client/src"
printf '%s\n' 'cache: "no-store"' 'Authorization' > "$tmp/packages/api-client/src/client.ts"
if ! WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null; then
  echo "FAIL: guardrail should skip when apps/web is absent" >&2
  exit 1
fi

# Planted pg import must fail.
mkdir -p "$tmp/apps/web/src"
printf '%s\n' 'import pg from "pg";' > "$tmp/apps/web/src/bad.ts"
if WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null 2>&1; then
  echo "FAIL: guardrail should fail on a planted pg import" >&2
  exit 1
fi

# Planted PostgREST call must fail.
rm "$tmp/apps/web/src/bad.ts"
printf '%s\n' 'await supabase.from("children");' > "$tmp/apps/web/src/bad.ts"
if WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null 2>&1; then
  echo "FAIL: guardrail should fail on supabase.from" >&2
  exit 1
fi

# Planted Server Action must fail.
rm "$tmp/apps/web/src/bad.ts"
printf '%s\n' '"use server";' > "$tmp/apps/web/src/bad.ts"
if WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null 2>&1; then
  echo "FAIL: guardrail should fail on use server" >&2
  exit 1
fi

# Planted @supabase/supabase-js import outside the one allowed browser auth file must fail.
rm "$tmp/apps/web/src/bad.ts"
mkdir -p "$tmp/apps/web/src/lib"
printf '%s\n' 'import { createClient } from "@supabase/supabase-js";' > "$tmp/apps/web/src/lib/other.ts"
if WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null 2>&1; then
  echo "FAIL: guardrail should fail on @supabase/supabase-js import outside apps/web/src/lib/supabase/browser.ts" >&2
  exit 1
fi

# A Supabase import in next.config.ts is still a leak, outside apps/web/src.
rm "$tmp/apps/web/src/lib/other.ts"
printf '%s\n' 'import { createClient } from "@supabase/supabase-js";' > "$tmp/apps/web/next.config.ts"
if WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null 2>&1; then
  echo "FAIL: guardrail should fail on @supabase/supabase-js import in apps/web/next.config.ts" >&2
  exit 1
fi

# Generated tsbuildinfo lists dependency paths, including supabase-js. That file is not an import.
rm "$tmp/apps/web/next.config.ts"
printf '%s\n' '{"fileNames":["../../node_modules/@supabase/supabase-js/dist/module/index.d.ts"]}' \
  > "$tmp/apps/web/tsconfig.tsbuildinfo"
if ! WEB_GUARDRAILS_ROOT="$tmp" "$script" >/dev/null; then
  echo "FAIL: guardrail should pass when only a generated tsbuildinfo names @supabase/supabase-js" >&2
  exit 1
fi

echo "web-guardrails self-test: ok"
