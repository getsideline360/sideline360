#!/usr/bin/env bash
# Pull request check "Brief required" (054): a branch that changes code must add or edit a
# specs/NNN-name/brief.md. No brief is needed when every changed file is documentation, a spec or agent
# tooling (EXEMPT in scripts/lib/pr-code-files.sh), or when the pull request carries the "trivial" label.
# Looks at committed changes only: <base>...HEAD in the git repo of the current directory.
# Usage: pr-brief-required.sh [base]      base defaults to origin/main
# Env:   PR_LABELS   the pull request's labels, separated by commas (the workflow sets it)
set -euo pipefail
base="${1:-origin/main}"
. "$(cd "$(dirname "$0")" && pwd)/../lib/pr-code-files.sh"
cd "$(git rev-parse --show-toplevel)"
git rev-parse --verify --quiet "$base^{commit}" >/dev/null \
  || { echo "brief required: base '$base' not found (run: git fetch origin)" >&2; exit 2; }

code=() brief=""
# -z: paths arrive exactly as they are, whatever characters a file name holds.
while IFS= read -r -d '' status && IFS= read -r -d '' path; do
  [[ -n "$path" ]] || continue
  if [[ "$status" != D && "$path" =~ ^specs/[0-9]{3}[a-z]?-[^/]+/brief\.md$ ]]; then brief=$path; fi
  if pr_is_code "$path"; then code+=("$path"); fi
done < <(git diff -z --no-renames --name-status "$base...HEAD")

if [[ ${#code[@]} -eq 0 ]]; then echo "brief required: ok (no code changed)"; exit 0; fi
if [[ -n "$brief" ]]; then echo "brief required: ok ($brief)"; exit 0; fi

# A stacked pull request can use a brief that is already on its base and not yet on main.
# This never applies when the base resolves to main, including origin/main or main's tip SHA.
base_commit=$(git rev-parse "$base^{commit}")
resolves_to_main=0
for main_ref in origin/main main; do
  if git rev-parse --verify --quiet "$main_ref^{commit}" >/dev/null \
    && [[ "$base_commit" == "$(git rev-parse "$main_ref^{commit}")" ]]; then
    resolves_to_main=1
  fi
done
if [[ "$resolves_to_main" -eq 0 ]] && git rev-parse --verify --quiet origin/main >/dev/null; then
  while IFS= read -r path; do
    [[ -n "$path" ]] || continue
    if [[ -f "$path" ]] && ! git cat-file -e "origin/main:$path" 2>/dev/null; then
      echo "brief required: ok ($path, already on the base)"
      exit 0
    fi
  done < <(git ls-tree -r --name-only "$base" | grep -E '^specs/[0-9]{3}[a-z]?-[^/]+/brief\.md$' || true)
fi

if pr_is_trivial; then echo "brief required: ok (labelled trivial)"; exit 0; fi

{
  echo "brief required: this pull request changes code but has no brief."
  echo "Add specs/NNN-name/brief.md (start with /quick or /leanflow:quick; template: specs/_brief-template.md),"
  echo "or, for a typo-sized change, ask the owner for the 'trivial' label."
  echo "Code files changed (${#code[@]}):"
  printf '  %s\n' "${code[@]}" | head -20
  [[ ${#code[@]} -le 20 ]] || echo "  ..."
} >&2
exit 1
