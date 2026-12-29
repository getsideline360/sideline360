#!/usr/bin/env bash
# Pull request check "Card named" (131): a pull request that changes code says which card on the board it is
# for, on a line of its own: "Card: #12". scripts/board check uses that line to move the card on after the merge.
# Closing words ("Closes #12") are refused: they would close the card before anyone has tried the change.
# No card is needed when no code changed, or with the "trivial" label (the same rule as "Brief required").
# Usage: pr-card-named.sh [base]      base defaults to origin/main
# Env:   PR_BODY     the pull request's description
#        PR_LABELS   its labels, separated by commas
set -euo pipefail
base="${1:-origin/main}"
. "$(cd "$(dirname "$0")" && pwd)/../lib/pr-code-files.sh"
cd "$(git rev-parse --show-toplevel)"
git rev-parse --verify --quiet "$base^{commit}" >/dev/null \
  || { echo "card named: base '$base' not found (run: git fetch origin)" >&2; exit 2; }

code=0
while IFS= read -r -d '' path; do if pr_is_code "$path"; then code=1; fi; done < <(git diff -z --no-renames --name-only "$base...HEAD")
if [[ $code -eq 0 ]]; then echo "card named: ok (no code changed)"; exit 0; fi
if pr_is_trivial; then echo "card named: ok (labelled trivial)"; exit 0; fi

# Hidden comments (the template's hints) don't count.
text=$(printf '%s' "${PR_BODY:-}" | tr -d '\r' | awk '{ s = s $0 "\n" } END { while ((a = index(s, "<!--")) > 0) {
  r = substr(s, a + 4); b = index(r, "-->"); s = substr(s, 1, a - 1) (b ? substr(r, b + 3) : "") } printf "%s", s }')
if closing=$(grep -iE '(^|[^[:alnum:]])(close[sd]?|fix(e[sd])?|resolve[sd]?):?[[:space:]]+([[:alnum:]_.-]+/[[:alnum:]_.-]+)?#[0-9]+' <<< "$text"); then
  { echo "card named: write \"Card: #12\" and not a closing word. This would close the card before anyone tries it:"
    printf '%s\n' "$closing" | head -3 | sed 's/^/  /'; } >&2
  exit 1
fi
if card=$(grep -iE '^[^[:alnum:]]*card:[^[:alnum:]#]*#[0-9]+' <<< "$text"); then echo "card named: ok ($(head -1 <<< "$card" | grep -oE '#[0-9]+' | head -1))"; exit 0; fi
{
  echo "card named: this pull request doesn't say which card on the board it is for."
  echo "Add a line to its description, with the card's number:  Card: #12"
  echo "See the cards: scripts/board list. No card yet? Add one: docs/board.md."
} >&2
exit 1
