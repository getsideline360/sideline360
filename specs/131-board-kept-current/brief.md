# 131 — The board keeps itself up to date

**Lane:** quick. The owner approved this in chat on 2026-12-28.

## What and why

Two people with different AI tools share this repo, and one of them is not a developer. The board shows what is next and who has it, but nothing told the agents to keep it current. Now both use the same script and steps, and a pull request has to name its card.

## Done when

- A1. `scripts/board` lists, shows, starts, moves and adds cards. Starting a card someone else has is refused.
- A2. `scripts/board check` moves a card to In next build when its pull request has merged, and lists cards that don't match the work. `scripts/board built` moves those to Ready to try.
- A3. A pull request that changes code is red without a line `Card: #N`, or with a closing word like "Closes #N". The `trivial` label and docs-only changes are exempt, as for "Brief required".
- A4. Claude (`CLAUDE.md`) and Cursor (rule, `/quick`, `/feature`) both start from a card. The brief's number is the card's number + 100.
- A5. The script never prints private cards.

## Out of scope

- GitHub moving cards by itself: that needs a powerful key stored in a public repo.
- Making "Card named" required in the ruleset: the owner's step, after this merges.
- leanflow itself, which other projects use without a board.

## What changes

- **New:** `scripts/board`, `scripts/tests/board.sh`, `scripts/checks/pr-card-named.sh`, `scripts/lib/pr-code-files.sh`, `docs/board.md`, `.github/pull_request_template.md`.
- **Edited:** `pr-checks.yml` (one job), `pr-brief-required.sh` (its exemption rule moved to the shared file, same behaviour), `test-pr-checks.sh`, `scripts/verify`, `e2e/selection/areas.ts`, the `.cursor` rule and skills, `docs/cursor.md`, `docs/roadmap.md`, `docs/staging.md`, `CLAUDE.md`.
- **On the board:** a new column, In next build.
- No app code, no new dependency.

---

## Work log

- [x] Script, check, tests, instructions
- [x] Tried on the real board with a temporary card, deleted afterwards. Found there: GitHub shows a new card a few seconds late, so the script looks again.

### Deferred

- Not tried in Cursor, or on a Mac. The scripts avoid newer bash features.
- The first automatic move after a merge will be this pull request's own card.
