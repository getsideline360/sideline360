#!/usr/bin/env bash
# Self-test: the web guardrail skips when apps/web is absent, and fails on a planted database import.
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

echo "web-guardrails self-test: ok"
