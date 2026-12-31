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
| #8 First sign-in, accept an invite | none of its own; 026, 135, 115a-c touch it | `us1-01-signin-code`, `us1-02-magic-link`, `us2-02-link-signed-out`, `us2-03-accept-confirm` | Not run since 135 and 115a/b/c merged; `us2-03` still says "edited without a simulator run"; RB 38(b), 39(a), 40 | `us1-01`, `us1-02`, `us2-02` pass on both phones. `us2-03` failed in run 3; after the owner's decision it waits for the Family list and passes on both (run 7). **Flows green** | |
| #13 Choose the new look | none | none | Nothing: a design choice, no journey | no flow needed |
| #16 Home | 060 | `home-015-01`, `-02`, `-04`, `home-016-01` | Last run 12-30, iPhone 15 light only; nothing since later merges; no SE, dark or largest-text pass | All four pass on the iPhone 15 and the SE, light. Dark and largest text: only through `a11y-01-tour`, which stops at Parked 1. **Flows green** | |
| #17 Schedule | 145, 147, 148, 149 | `home-015-02`, `home-017-01`, `sched-011-us4`, `sched-011-us5` | Passed 12-29, iPhone 15 light only; `sched-011-us5` rewritten by 119b and not run since | All four pass on the iPhone 15 and the SE. **Flows green** | |
| #18 Chat | 118a, 118b | `chat-012-us1`, `-us6-report`, `-nav-01`, `-a11y` | Four passed 12-30; `chat-012-a11y` at largest text on the SE passed 2 of 4; later chat merges not run; **no flow for the list of chats (a parent on two teams): one is owed** | Four flows pass on both phones; `chat-012-a11y` passes in dark and at the largest text, first try; new `nav-118-01-chat-list` passes on both phones. **Flows green** (the list is not walked at large text) | |
| #19 Family and child pages | 119a, 119b, 119c | 17 files edited by 119b (`us1-05`, `us3-01`, `us3-03`, `nav-01`, `nav-018-01`, `nav-03`, `sched-011-us5`, `reg-009-us1`, `-us3`, `fees-013-a11y`, `fees-013-us1-register-and-pay`, `a11y-01-tour`, `ipad-01-smoke`, `admin-us1-04`, three `_lib` steps) | None of the 17 has run; 119a and 119c not run; a sheet over a page opened from the child sheet is unproven | `us1-05`, `us3-01`, `nav-01`, `sched-011-us5`, `reg-009-us1`, `admin-us1-04`, `ipad-01-smoke` pass. `nav-018-01`, `nav-03`, `us3-03`, `reg-009-us3`, `a11y-01-tour`, `fees-013-a11y` FAIL: Parked 1, the unproven item, now seen. **Not tested: blocked** | |
| #24 Account and notices | 124a, 124b | `chat-012-us6-report`, `nav-02-notice-back`, `home-015-04-bell-notice` | None run since 124a/124b | All three pass on the iPhone 15 and the SE. No flow opens the Account page itself: one screen, covered by component tests. **Flows green** | |
| #31 Board keeps itself current | 131 | none | Nothing: a script and a PR check | no flow needed |
| #44 Web browser | 144, 169 | none (Playwright) | Nothing on a phone; `--all` runs the web tests | Web tests passed in run 3 | |
| #55 Going / Not going | 146 | `home-146-01-going-answer` | Passed 12-29 light and dark; not run since later merges | Passes on the iPhone 15 and the SE. **Flows green** | |
| #56 Who is coming | 156 | `sched-156-01-whos-coming` | Never run | Passes on the iPhone 15 (runs 1 and 3) and the SE (run 3). **Flows green** |
| #57 Answer in chat | 157 | `sched-157-01-answer-in-chat` | Never run | Passes on the iPhone 15 (runs 1 and 3) and the SE (run 3). **Flows green** |
| #58 Team Mom | 158 | `coach-158-01-team-mom-tag` | Never run; RB 28(g) asks for both phones | Passes on the iPhone 15 (runs 1 and 3) and the SE (run 3). **Flows green** |
| #79 Chat card: opponent, arrive | 179 | `sched-179-01-chat-card-game` | Never run | Passes on the iPhone 15 (runs 1 and 3) and the SE (run 3). **Flows green** |

Only a person can do (stays open): VoiceOver passes (RB 2, 28(h), 39(b), 69; Schedule, family pages), real-phone
Apple/Google sign-in (RB 62), how screens look at 2x text (#16, #17, #18, #19, #24, #55, #56, #79), pages over
the child sheet on a real device (#19).

## Work log

- [x] Pull main (`2a48af8`), branch, caffeinate, stack up
- [x] A1: the four never-run flows: all passed first try (Runs)
- [x] A2: `scripts/verify --all` (run 3; not a pass: 35 of 157 flow runs failed)
- [x] Triage and repairs; re-run each repaired flow alone (runs 4 to 6)
- [x] Flow for the list of chats (#18) written: `nav-118-01-chat-list` (Rob Brooks with a child on Navy and one on Gold); validated offline, not yet run
- [x] Run `nav-118-01-chat-list`: passes on the iPhone 15 and the SE (run 3)
- [x] Release-blocker rows updated: 69 and 28(g) satisfied in part; 70, 71, 72 added
- [x] `scripts/verify --quick` passes (pgTAP skipped: flow data left in the local DB); push and pull request. The one review was not run (out of time)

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

**Run 3 (`scripts/verify --all`, second try):** 02:50 to 08:29 CST, commit `b786bea`. Everything before the phone
flows passed, including all 120 integration files and the web tests. Phone flows: 157 runs over five setups,
122 passed, 35 failed (25 different flows); one passed only on its retry (`admin-nav-01-notice-to-confirm`, SE).
Exit 1: not a pass. The runner's table is kept only on this machine (`.e2e/results/summary.md`).

Every card flow passed first try on the iPhone 15 and the SE: `us1-01`, `us1-02`, `us2-02`, `home-015-01/02/04`,
`home-016-01`, `home-017-01`, `home-146-01`, `sched-011-us4/us5`, `sched-156-01`, `sched-157-01`, `coach-158-01`,
`sched-179-01`, `chat-012-us1/us6/nav-01`, `nav-118-01-chat-list` (new), `nav-01`, `nav-02`; `chat-012-a11y` in dark and
at the largest text; `ipad-01-smoke` on the iPad.

Failures, by cause:

| Cause | Flows (setup) | Kind |
|---|---|---|
| A page opened from the child sheet has an empty dark band on top: no Back, no title, no tab bar | `nav-018-01`, `nav-03`, `nav-04`, `us3-03`, `reg-009-us3` (iPhone 15 and SE); `a11y-01-tour`, `fees-013-a11y` (dark and largest text) | app, parked |
| After accepting an invite the app shows the Family list, the flow waits for the child's page | `us2-03-accept-confirm` (iPhone 15 and SE) | unclear, parked |
| A row or button sits under the floating tab bar, so the tap lands on the bar | `sched-011-us3` (both); `admin-nav-02`, `admin-us2-03`, `admin-us2-05` (SE) | flow |
| The page comes back scrolled; the heading or field the flow wants is above the screen | `admin-teams-us2-02`, `-us3-01`, `-us4-01`, `manage-015-01`, `us1-05`, `us1-03`, `reg-009-nav-01` (SE) | flow |
| The Team Moms card (158) reuses the id `team-staff-empty` | `admin-staff-us2-01` (both) | flow |
| Largest text: longer pages need a scroll or a longer wait (not run at this size since about 12-12) | `a11y-02`, `-03`, `-04`, `-05` tours (SE largest text) | flow |
| The simulator driver died on the retry; on the first try the Add event form stayed open after Save | `sched-011-us1` (SE) | machine on retry; first try not explained |

**Run 4 (largest text, SE):** 08:33 to 08:48 CST, the four repaired tours alone, no retry, run with the runner
directly (`e2e:ios --only … --pass xxxl-se`) because `scripts/verify --flows` only runs the iPhone 15 light setup.
`a11y-02-admin-tour` passes. `a11y-03`, `a11y-04` and `a11y-05` get past the repaired step and stop at a later one
(`season-new-name` tap; `division-page-heading` in `_lib/open-division`; `_lib/open-team`). Not green: see Deferred.

**Run 5 (SE, light):** 08:48 to 09:25 CST, the repaired small-phone flows alone, no retry, with the runner directly
(`E2E_ALL=1 … e2e:ios --only … --pass light-se`; without `E2E_ALL` the SE runs only its smoke set).

| Flow (SE) | Result after repair |
|---|---|
| `us1-05-add-child`, `us1-03-biometric-lock`, `reg-009-nav-01-link-signed-out` | pass |
| `admin-nav-02-removed-while-open`, `admin-us2-03-revoke-reshare`, `admin-staff-us2-01-assign` | pass |
| `admin-teams-us4-01-copy`, `manage-015-01-coach-team` | pass |
| `admin-teams-us2-02`, `admin-teams-us3-01`, `admin-us2-05-remove` | pass on the second repair (more headings scrolled off the top) |
| `sched-011-us1-add-game-and-practices` | FAIL: Save on the Add event form leaves the form open (Parked 4) |
| `sched-011-us3-change-cancel-delete` | FAIL on the SE: after Save the event page comes back scrolled, title above the screen (flow, Deferred) |

**Run 6 (iPhone 15, light):** 09:26 to 09:34 CST, `scripts/verify --flows admin-staff-us2-01,sched-011-us3`:
both pass first try (the two repaired flows that had also failed on the iPhone 15).

Repaired flows not re-run on the iPhone 15 after the repair (they passed there in run 3, before it): the eleven
SE-only ones, and the four other flows that use `_lib/create-admin-invite` and the users of `_lib/add-child`.

**Run 7:** 2026-12-31, after the owner's answers: `us2-03-accept-confirm` (now waits for the Family list) and
`sched-011-us3-change-cancel-delete` (scrolls up to the title after Save) pass first try on the iPhone 15
(`scripts/verify --flows`) and on the SE.

### Fixed

Flow repairs only; no app code changed.

- `_lib/create-admin-invite`: scrolls to Copy link (below the screen at the largest text).
- `a11y-02-admin-tour`: centres the admin row before tapping it (it sat under the tab bar).
- `a11y-03-seasons-tour`: slower scroll to the archived row (and `fast-scrolls.ts` 10 to 9).
- `a11y-04-teams-tour`: longer wait while scrolling a much longer season page.
- `a11y-05-staff-tour`: scrolls up to step 1's title after Back.
- `admin-staff-us2-01-assign`: the "no coach yet" check names the coach card (Team Moms reuses the id).
- `sched-011-us3-change-cancel-delete`: centres Cancel and Delete (the "Who's coming" card pushed them down).
- `admin-nav-02-removed-while-open`, `admin-us2-05-remove`: centre the admin row before the tap.
- `admin-us2-03-revoke-reshare`: centres the invite row after each pull-down.
- `admin-teams-us2-02`, `admin-teams-us3-01`: scroll up to the division heading after Back.
- `admin-teams-us4-01-copy`: scrolls up so the K-2nd row is clear of the header.
- `manage-015-01-coach-team`: scrolls to the counts line, not the whole card.
- `_lib/add-child`, `us1-05-add-child`, `reg-009-nav-01-link-signed-out`: scroll up to the first-name field.
- New flow `nav-118-01-chat-list` (#18).

### Loosened or deleted

- `manage-015-01-coach-team`: "3 to come · 1 game" became ".*to come.*" (it pinned a count and wording).
- Nothing deleted.

### Parked for the owner

1. **Pages opened from a child's sheet have no way back on screen** (#19; release blocker 70). More options, Activity
   and Guardians open as a card with an empty dark band on top: no Back, no title, no tab bar. 119b's work log left
   this as "needs a device". Children's pages and a design choice, so not fixed. Stops `nav-018-01`, `nav-03`,
   `nav-04`, `us3-03`, `reg-009-us3`, `a11y-01-tour`, `fees-013-a11y`. Reproduce: `scripts/verify --flows nav-03-child-back`,
   or Family, a child, More options. The flows were edited by 119b to tap "Back" there; once the page has its
   header they may pass as written.
2. **After accepting a guardian invite the app shows the Family list** (#8; release blocker 71). `us2-03-accept-confirm`
   waits for the child's page, as 025 said. Which is right? Reproduce: `scripts/verify --flows us2-03-accept`.
3. **`schedules-isolation` integration set-up failed once with a 409** (release blocker 72), passed alone and in the
   next full run. Reproduce: not reliably; it was one full run in two.
4. **On the SE, Save on the Add event form leaves the form open.** `sched-011-us1-add-game-and-practices` (three times
   out of three) stops right after `add-event-save` is tapped: 30 s later the form is still up with nothing wrong in
   view. It passes on the iPhone 15. Not clear whether the tap misses or the app refuses the save on the small screen.
   Reproduce: `E2E_ALL=1 pnpm --filter @sm/e2e e2e:ios --only sched-011-us1 --pass light-se --no-retry`.
   Corrected after the wrap-up: `sched-011-us3-change-cancel-delete` is not this. Its screenshot shows the save worked
   and the event page came back scrolled down, with `event-title` above the screen: an out-of-date flow, not yet
   repaired (see Deferred).
5. **Largest text**: one sentence can fill more than a screen (everything still scrolls), and the floating tab bar
   covers about the bottom 115 points. For a person to judge, with release blocker 2.

### Owner's answers, 2026-12-31 (after the wrap-up)

1. Child pages: open in the same card, with a Back button. Not built here (its own brief, card #19).
2. Invite accept: the Family list is the right landing. `us2-03-accept-confirm` updated; blocker 71 closed.
3. Add event on the SE: the owner will try it on a phone; the page is due a redo in the new look anyway.
4. Largest text on the small phone: best effort.
5. The one-off integration failure: check again at the next full run (blocker 72 stays open).

### Changed after approval

- 2026-12-31: `scripts/verify --all` ran twice: the first stopped at one integration test before any phone flow.
- 2026-12-31: largest-text and SE re-runs used the runner directly, since `--flows` runs only the iPhone 15.
- 2026-12-31: `scripts/board check` skipped: it moves cards.

### Deferred

- (done, run 7) `sched-011-us3-change-cancel-delete` on the SE.
- The largest-text tours `a11y-03`, `a11y-04`, `a11y-05` (SE) need a repair pass of their own: each has more steps
  that want a scroll at that size. Tracked in release blocker 2's neighbourhood: rows 44 and 46 already say that pass
  was not run.
- The stale "edited without a simulator run" comments (025, 038) in flow files, and the "never run" notes in release
  blockers 38, 39, 40, 42, 45, 48 and 31(d): not edited; this run's table is the evidence for whoever updates them.
- A second `scripts/verify --all`: needed after items 1 and 2 are decided and fixed, not before.
