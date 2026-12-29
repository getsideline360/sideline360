# 147 — Rerun the four Schedule phone flows

**Lane:** quick

Follow-up to `specs/145-schedule-list-look` (board card #17).

## What and why

The four phone flows that cover Schedule last passed on 2026-12-29 between 13:53 and 13:59. The last change
of 145 (`320d523`, child marks grow with large text) landed at 14:12, so its final code has never been through
them. This runs them on that code and fixes whatever fails. If all pass, no app code changes.

## Done when

- A1. All four pass on the iPhone 15 simulator, in one run, on this branch (its code is the same as `320d523`):
  - `home-015-02-full-schedule`: Home to Schedule, open an event, Back
  - `home-017-01-month-day-event`: List to Month, open an event, Back, List again
  - `sched-011-us4-head-coach`: a coach's team page: add and cancel a practice
  - `sched-011-us5-guardian`: a parent's team schedule, then the Schedule tab
- A2. Any failure is explained as an app fault, an out-of-date flow, or a machine problem. App faults and
  out-of-date flows are fixed, and all four are run again after the last fix.
- A3. The work log records the commit, the time and each flow's result.

## Out of scope

- The other phone flows. 145 changed shared code, so the full check would pick every one; that stays with
  the full check.
- Home's marks at large text (a separate follow-up).
- New flows, and any change to how Schedule looks.

## What changes

- **Data / API:** none.
- **Screens:** none, unless a flow finds a fault. A fix keeps the look approved in 145.

## What this does not prove

The flows run at normal text size, and the parent flows have one child, so no child marks or child key show on
Schedule. They prove 145's last change broke nothing around it. The marks at large text were looked at on a
simulator in 145.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `scripts/verify --flows home-015-02,home-017-01,sched-011-us4,sched-011-us5`: all four passed (below)
- [x] Failures to explain: none, so no reruns
- [x] App fixes: none needed
- [x] `home-015-02`'s "Covers" comment now says "under day headings" (comment only, edited after the run)
- [x] Record commit, time and results here
- [x] Review: `/code-review low` on the branch diff, as the autopilot run asks

**Run:** 2026-12-29, 14:25 to 14:33 CST, on commit `f4ab061`. Outside `specs/`, that commit is identical to
`320d523` (`git diff --stat`). One run, iPhone 15 simulator, light mode, no retry.

| Flow | Result | Attempts | Seconds |
|---|---|---|---|
| `home-015-02-full-schedule` | pass | 1 | 31 |
| `home-017-01-month-day-event` | pass | 1 | 43 |
| `sched-011-us4-head-coach` | pass | 1 | 109 |
| `sched-011-us5-guardian` | pass | 1 | 50 |

### Changed after approval

### Deferred

### Approved by autopilot

2026-12-29: The brief does exactly what the task asked (rerun the four Schedule flows on 145's final code and fix failures), touches no risky area, and its "Done when" list is checkable; opus because telling an app fault from a stale flow or a loaded machine takes judgement. Build: opus.

Notes for the build:

- Confirm the branch's app code matches `320d523` before running, and record the commit in the work log.
- The machine was under heavy load earlier today. Treat a timeout as a machine problem only if the flow passes when rerun alone, and never loosen an assertion to get a pass.
- If a fix would change how Schedule looks, or touch a risky area in `docs/rules.md` (access rules, children's data, money, messages, audit, migrations), stop and report instead of fixing.
- Keep any fix to the smallest change. Do not edit flows other than these four.
- Commit the work on this branch, referencing `specs/147-rerun-schedule-flows`.
