#!/usr/bin/env bash
# Cases for the pull request checks (pr-brief-required.sh, pr-new-blocks-named.sh, pr-card-named.sh), each run on a
# throwaway git repo with a `main` commit and a branch. Run by `scripts/verify --quick` (static checks).
# Exit 1 if any case is wrong.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/pr-checks.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
fail=0 n=0

# repo <name>: a new repo with one commit on main, standing on branch `work`.
repo() {
  local d="$tmp/$1"
  mkdir -p "$d/apps/mobile/src/ui" "$d/apps/api/src"
  cd "$d" || exit 1
  git init -q -b main .
  git config user.email t@example.invalid; git config user.name t; git config commit.gpgsign false
  echo old > apps/mobile/src/ui/Button.tsx; echo old > apps/api/src/app.ts; echo old > README.md
  git add -A; git commit -q -m base
  git checkout -q -b work
}
put() { mkdir -p "$(dirname "$1")"; printf '%s\n' "${2:-x}" > "$1"; }   # put <path> [text]
commit() { git add -A; git commit -q -m change; }
# expect <exit code> <script> : runs the check against main with the labels in $LABELS
expect() {
  local got out
  n=$((n + 1))
  out=$(PR_LABELS="${LABELS:-}" PR_BODY="${BODY:-}" "$here/$2" main 2>&1); got=$?
  if [[ $got -ne $1 ]]; then echo "FAIL $CASE: $2 exit $got, want $1"; echo "$out" | sed 's/^/    /'; fail=1; fi
  LAST=$out
}
BRIEF=pr-brief-required.sh BLOCKS=pr-new-blocks-named.sh CARD=pr-card-named.sh

# ---- brief required ----
CASE="code without a brief"; repo a1; put apps/api/src/app.ts new; commit
expect 1 $BRIEF
[[ "$LAST" == *"apps/api/src/app.ts"* ]] || { echo "FAIL $CASE: the message doesn't name the file"; fail=1; }

CASE="code with a new brief"; repo a2; put apps/api/src/app.ts new; put specs/060-thing/brief.md; commit
expect 0 $BRIEF

CASE="code with an edited brief"; repo a3; git checkout -q main; put specs/060-thing/brief.md; commit
git checkout -q work; git merge -q main; put apps/api/src/app.ts new; put specs/060-thing/brief.md more; commit
expect 0 $BRIEF

CASE="a deleted brief is not a brief"; repo a4; git checkout -q main; put specs/060-thing/brief.md; commit
git checkout -q work; git merge -q main; put apps/api/src/app.ts new; git rm -q specs/060-thing/brief.md; commit
expect 1 $BRIEF

CASE="other files in specs are not a brief"; repo a5; put apps/api/src/app.ts new; put specs/060-thing/notes.md
put specs/brief.md; put specs/060-thing/deep/brief.md; commit
expect 1 $BRIEF

CASE="only exempt paths"; repo a6; put docs/x.txt; put specs/060-thing/plan.txt; put .cursor/rules/a.mdc
put .claude/settings.json; put .leanflow/budgets; put .github/workflows/x.yml; put apps/api/NOTES.md; commit
expect 0 $BRIEF

CASE="a look-alike folder is code"; repo a7; put docs2/x.txt; commit
expect 1 $BRIEF

CASE="trivial label"; repo a8; put apps/api/src/app.ts new; commit
LABELS="bug, Trivial" expect 0 $BRIEF
LABELS="not-trivial,bug" expect 1 $BRIEF

CASE="a deleted code file is a code change"; repo a9; git rm -q apps/api/src/app.ts; commit
expect 1 $BRIEF

CASE="nothing changed"; repo a10
expect 0 $BRIEF
expect 0 $BLOCKS

CASE="unknown base"; repo a11
n=$((n + 1)); "$here/$BRIEF" nowhere >/dev/null 2>&1; [[ $? -eq 2 ]] || { echo "FAIL $CASE: $BRIEF"; fail=1; }
n=$((n + 1)); "$here/$BLOCKS" nowhere >/dev/null 2>&1; [[ $? -eq 2 ]] || { echo "FAIL $CASE: $BLOCKS"; fail=1; }

CASE="stacked pull request uses the brief already on its base"; repo a12
git checkout -q main
git checkout -q -b shared
put specs/060-thing/brief.md
commit
git update-ref refs/remotes/origin/main main
git checkout -q -b app
put apps/api/src/app.ts new
commit
n=$((n + 1))
out=$("$here/$BRIEF" shared 2>&1); got=$?
if [[ $got -ne 0 ]]; then echo "FAIL $CASE: $BRIEF exit $got, want 0"; echo "$out" | sed 's/^/    /'; fail=1; fi

CASE="a base SHA equal to main's tip still needs a brief"; repo a13
git checkout -q main
put specs/060-thing/brief.md
commit
# origin/main is left on the earlier commit, so a brief already on main is not yet on origin/main.
git update-ref refs/remotes/origin/main main~1
git checkout -q -b app
put apps/api/src/app.ts new
commit
main_sha=$(git rev-parse main)
n=$((n + 1))
out=$("$here/$BRIEF" "$main_sha" 2>&1); got=$?
if [[ $got -ne 1 ]]; then echo "FAIL $CASE: $BRIEF exit $got, want 1"; echo "$out" | sed 's/^/    /'; fail=1; fi

# ---- new building blocks named ----
CASE="new component, no brief"; repo b1; put apps/mobile/src/ui/Chip.tsx; commit
expect 1 $BLOCKS
LABELS=trivial expect 1 $BLOCKS

CASE="new component, brief doesn't name it"; repo b2; put apps/mobile/src/ui/Chip.tsx
put specs/060-thing/brief.md "Adds a chip."; commit
expect 1 $BLOCKS
[[ "$LAST" == *"apps/mobile/src/ui/Chip.tsx"* ]] || { echo "FAIL $CASE: the message doesn't name the file"; fail=1; }

CASE="new component named in the brief"; repo b3; put apps/mobile/src/ui/Chip.tsx
put specs/060-thing/brief.md "New: \`apps/mobile/src/ui/Chip.tsx\`, because nothing fits."; commit
expect 0 $BLOCKS

CASE="one of two named"; repo b4; put apps/mobile/src/ui/Chip.tsx; put packages/theme/src/glow.ts
put specs/060-thing/brief.md "New: Chip.tsx"; commit
expect 1 $BLOCKS
[[ "$LAST" == *"glow.ts"* && "$LAST" != *"  apps/mobile/src/ui/Chip.tsx"* ]] || { echo "FAIL $CASE: wrong files listed"; fail=1; }

CASE="edited component needs no naming"; repo b5; put apps/mobile/src/ui/Button.tsx new; commit
expect 0 $BLOCKS

CASE="renamed component counts as new"; repo b6; git mv apps/mobile/src/ui/Button.tsx apps/mobile/src/ui/Knob.tsx; commit
expect 1 $BLOCKS

CASE="test file isn't counted"; repo b7; put apps/mobile/src/ui/Button.test.tsx; commit
expect 0 $BLOCKS

CASE="new font and image"; repo b8; put apps/mobile/assets/fonts/Lobster-Regular.ttf; put apps/mobile/assets/images/hero.PNG; commit
expect 1 $BLOCKS
put specs/060-thing/brief.md "Adds Lobster-Regular.ttf and hero.PNG."; commit
expect 0 $BLOCKS

CASE="other files in assets and elsewhere aren't counted"; repo b9; put apps/mobile/assets/fonts/OFL-Lobster.txt
put apps/mobile/src/screens/New.tsx; put apps/api/src/logo.png; commit
expect 0 $BLOCKS

CASE="a longer name doesn't name a shorter one"; repo b10; put apps/mobile/src/ui/Chip.tsx
put specs/060-thing/brief.md "Reuses FilterChip.tsx and Chip.tsxx"; commit
expect 1 $BLOCKS
put specs/060-thing/brief.md "Adds Chip.tsx."; commit
expect 0 $BLOCKS

CASE="an index file is named with its folder"; repo b11; put apps/mobile/src/ui/chip/index.ts
put specs/060-thing/brief.md "Export it from apps/mobile/src/ui/index.ts"; commit
expect 1 $BLOCKS
put specs/060-thing/brief.md "Adds \`ui/chip/index.ts\`"; commit
expect 0 $BLOCKS

CASE="odd characters in a file name"; repo b12; put 'apps/mobile/src/ui/Ch"ip\.tsx'; put 'apps/api/src/a"b.ts'; commit
expect 1 $BLOCKS
expect 1 $BRIEF
put specs/060-thing/brief.md 'Adds Ch"ip\.tsx'; commit
expect 0 $BLOCKS

# ---- card named ----
CASE="card"; repo c1; put apps/api/src/app.ts new; commit
expect 1 $CARD
BODY="Card: #12" expect 0 $CARD
BODY=$'Adds a thing.\r\n\r\n**Card:** #12, #13\r\n' expect 0 $CARD
BODY="Card: #" expect 1 $CARD
BODY="Card: 12" expect 1 $CARD
BODY="See #12" expect 1 $CARD
BODY="Discard: #12" expect 1 $CARD
BODY="<!-- Card: #12 -->" expect 1 $CARD
BODY=$'<!-- write\nCard: #12\n-->' expect 1 $CARD
BODY='Card: #$(touch pwned)`touch pwned`' expect 1 $CARD
[[ ! -e pwned ]] || { echo "FAIL $CASE: the text was run"; fail=1; }
LABELS=trivial expect 0 $CARD

CASE="a closing word would skip Ready to try"
BODY=$'Card: #12\nCloses #12' expect 1 $CARD
BODY=$'Card: #12\nfixes: getsideline360/sideline360#12' expect 1 $CARD
BODY=$'Card: #12\nThis fixes the header. See #14.' expect 0 $CARD
BODY="Closes #12" LABELS=trivial expect 0 $CARD

CASE="docs need no card"; repo c2; put docs/x.txt; commit
expect 0 $CARD

[[ $fail -eq 0 ]] && echo "pr checks: all $n cases pass"
exit $fail
