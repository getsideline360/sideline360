# 147b — Re-run the phone flows after the pause and repair them

**Lane:** quick

Follow-up to `specs/147-rerun-schedule-flows`. No board card: this is testing for the finished cards
(#8, #13, #16, #17, #18, #19, #24, #31, #44, #55, #56, #57, #58, #79). Approved in advance by the owner, 2026-12-31.

## What and why

Phone flows were paused from 2026-12-30: flows were written or edited without a simulator run, and checks ran
with `VERIFY_E2E=0`. The pause is over. This runs every phone flow on today's `main`, repairs the ones that are
out of date, and records, card by card, what simulator testing each finished card has behind it.

## Done when

- A1. The four flows that have never run are run on the iPhone 15: `sched-156-01-whos-coming`,
  `sched-157-01-answer-in-chat`, `coach-158-01-team-mom-tag`, `sched-179-01-chat-card-game`.
- A2. `scripts/verify --all` is run once (every flow, every phone setup).
- A3. Every failure is explained as an out-of-date flow, an app fault, or a machine problem. Out-of-date flows
  and small, obvious app faults outside the risky areas are fixed; each repaired flow is run again alone with
  `scripts/verify --flows <full-prefix>`.
- A4. The card table below has a result for every card in "In next build" and "Ready to try".
- A5. A finished card whose journey crosses screens and has no flow gets one, and it is run; otherwise the
  table says why none is needed.
- A6. `docs/release-blockers.md`: rows this run satisfies are updated; failures that happen without any change
  of ours are added; what only a person can do stays open.

## Out of scope

- Fixes in the risky areas of `docs/rules.md` (access rules, children's data, money, messages and consent,
  audit, migrations), and any failure where it isn't clear whether the app or the test is right: written down
  with how to reproduce, left for the owner.
- New theme tokens, wording users see, design choices.
- Moving board cards; merging; a second `--all`.
- VoiceOver, real-device checks and judging looks.

## What changes

- **Data / API:** none.
- **Screens:** none, unless a flow finds a small fault (a missing test id, a label, focus order); then the fix
  comes with a test.
- **Flows and tests:** repairs to `e2e/flows/*.yaml` and `e2e/runner/plans-*.ts`. A test that pins wording,
  layout, whole lists or counts is loosened or deleted and listed in the wrap-up.

## What this does not prove

Flows check journeys, not looks. A pass says nothing about how a screen looks at 2x text, or to a screen reader.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Card table

"Owes" is from each brief's work log and "Deferred", and the card's rows in `docs/release-blockers.md` (RB).
Passes: iPhone 15 light, SE light, iPhone 15 dark, SE largest text, iPad.

| Card | Briefs | Its flows | What it owes on a simulator | Result |
|---|---|---|---|---|
| #8 First sign-in, accept an invite | none of its own; 026, 135, 115a-c touch it | `us1-01-signin-code`, `us1-02-magic-link`, `us2-02-link-signed-out`, `us2-03-accept-confirm` | Not run since 135 and 115a/b/c merged; `us2-03` still says "edited without a simulator run"; RB 38(b), 39(a), 40 | |
| #13 Choose the new look | none | none | Nothing: a design choice, no journey | no flow needed |
| #16 Home | 060 | `home-015-01`, `-02`, `-04`, `home-016-01` | Last run 12-30, iPhone 15 light only; nothing since later merges; no SE, dark or largest-text pass | |
| #17 Schedule | 145, 147, 148, 149 | `home-015-02`, `home-017-01`, `sched-011-us4`, `sched-011-us5` | Passed 12-29, iPhone 15 light only; `sched-011-us5` rewritten by 119b and not run since | |
| #18 Chat | 118a, 118b | `chat-012-us1`, `-us6-report`, `-nav-01`, `-a11y` | Four passed 12-30; `chat-012-a11y` at largest text on the SE passed 2 of 4; later chat merges not run; **no flow for the list of chats (a parent on two teams): one is owed** | |
| #19 Family and child pages | 119a, 119b, 119c | 17 files edited by 119b (`us1-05`, `us3-01`, `us3-03`, `nav-01`, `nav-018-01`, `nav-03`, `sched-011-us5`, `reg-009-us1`, `-us3`, `fees-013-a11y`, `fees-013-us1-register-and-pay`, `a11y-01-tour`, `ipad-01-smoke`, `admin-us1-04`, three `_lib` steps) | None of the 17 has run; 119a and 119c not run; a sheet over a page opened from the child sheet is unproven | |
| #24 Account and notices | 124a, 124b | `chat-012-us6-report`, `nav-02-notice-back`, `home-015-04-bell-notice` | None run since 124a/124b | |
| #31 Board keeps itself current | 131 | none | Nothing: a script and a PR check | no flow needed |
| #44 Web browser | 144, 169 | none (Playwright) | Nothing on a phone; `--all` runs the web tests | |
| #55 Going / Not going | 146 | `home-146-01-going-answer` | Passed 12-29 light and dark; not run since later merges | |
| #56 Who is coming | 156 | `sched-156-01-whos-coming` | Never run | passed run 1, iPhone 15 light |
| #57 Answer in chat | 157 | `sched-157-01-answer-in-chat` | Never run | passed run 1, iPhone 15 light |
| #58 Team Mom | 158 | `coach-158-01-team-mom-tag` | Never run; RB 28(g) asks for both phones | passed run 1, iPhone 15 light |
| #79 Chat card: opponent, arrive | 179 | `sched-179-01-chat-card-game` | Never run | passed run 1, iPhone 15 light |

Only a person can do (stays open): VoiceOver passes (RB 2, 28(h), 39(b), 69; Schedule, family pages), real-phone
Apple/Google sign-in (RB 62), how screens look at 2x text (#16, #17, #18, #19, #24, #55, #56, #79), pages over
the child sheet on a real device (#19).

## Work log

- [x] Pull main (`2a48af8`), branch, caffeinate, stack up
- [x] A1: the four never-run flows: all passed first try (Runs)
- [ ] A2: `scripts/verify --all`
- [ ] Triage and repairs; re-run each repaired flow alone
- [x] Flow for the list of chats (#18) written: `nav-118-01-chat-list` (Rob Brooks with a child on Navy and one on Gold); validated offline, not yet run
- [ ] Run `nav-118-01-chat-list`
- [ ] Release-blocker rows updated
- [ ] `scripts/verify --quick`, one review, push, pull request

### Runs

**Run 1:** 2026-12-31, 01:53 to 02:09 CST, commit `2a48af8` (main), `scripts/verify --flows sched-156-01,sched-157-01,coach-158-01,sched-179-01`,
iPhone 15, light, no retry. The warm build took 12 minutes.

| Flow | Result | Attempts | Seconds |
|---|---|---|---|
| `coach-158-01-team-mom-tag` | pass | 1 | 39 |
| `sched-156-01-whos-coming` | pass | 1 | 39 |
| `sched-157-01-answer-in-chat` | pass | 1 | 51 |
| `sched-179-01-chat-card-game` | pass | 1 | 35 |

Note: a `scripts/verify --quick` that ran during that build failed 87 unit tests in two mobile files (load average 28+).
`test/screens/loading-states.test.tsx` alone: 120 of 120 pass. A machine problem, not a fault.

**Run 2 (`scripts/verify --all`, first try):** 02:20 to 02:49 CST, commit `fa977ae`. Static, unit, build, release bundle,
database lint, advisors and pgTAP passed. Stopped at the API integration tests: 119 of 120 files passed;
`test/integration/schedules-isolation.test.ts` failed in its set-up (`profile setup failed with status 409`, at
`w.signIn("si-tom")`, `_schedule-util.ts:923`). The file alone, straight after: 10 of 10 pass. No phone flow ran.
Cause not found: a 409 there means the new sign-in already had a profile; the email carries 2 random bytes.

**Run 3 (`scripts/verify --all`, second try):** started 02:56 CST, commit `b786bea`.

### Fixed

### Loosened or deleted

### Parked for the owner

### Changed after approval

### Deferred
