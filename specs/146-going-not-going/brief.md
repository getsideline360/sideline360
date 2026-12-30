# 146 — Going / Not going on Schedule

**Lane:** full — children's data, a new stored field and a new access rule. **Only the owner approves this.**
Approved by the owner (jaqqqie) on 2026-12-29.

Board card #55 (called brief 155 there). Look: `docs/design.md` and "Every situation" in
`.leanflow/state/design/schedule/chosen.html` (git-ignored).

## What and why

On Schedule's list, a parent says whether a child is going to a game or practice with one tap, and can
change it until the event starts. The answer is stored so that coaches can see who is coming (card #56).

## Done when

- A1. Each event on the list that isn't cancelled has a full-width Going / Not going bar along its bottom.
  Nothing is chosen until a parent answers. The chosen half fills, with a tick or a cross.
- A2. A parent taps Going on a practice, switches it to Not going, closes and reopens the app, and the answer
  is still there. Every guardian of that child sees the same answer and can change it.
- A3. A parent of another family can't see or change it, in the same club or another one. Nor can a removed guardian.
- A4. When children share an event, one tap answers for all of them. "Answer separately" opens a sheet with
  each child by name. If answers differ or one is missing, the bar shows whose is whose and opens the sheet.
- A5. A new date or start time clears the answers. A new place, arrive time, end time or note doesn't.
- A6. A cancelled event has no bar. Once an event starts, its bar is grey and locked, still readable.
- A7. If saving fails, the bar returns to the last saved answer and says "Not saved. Try again." If the
  time changed meanwhile, nothing is saved and the list shows the new time.
- A8. At 2× text on a 320-wide phone nothing is cut off. A screen reader hears the event, the choice and
  whether it is chosen.

## Out of scope

- Coaches or admins seeing answers (#56). Reminders or messages. Reasons for not going.
- The bar on Month's rows (117c), the event page (117d) and Home.
- Taking an answer back to "not answered".

## Please check when approving

- **Nobody at the club sees answers until #56.** A parent may think the coach has been told.
  Recommended: build this now, but don't give it to real families before #56.
- **One answer per child, not per parent.** The last tap wins, and the app doesn't record who tapped.
- **Past answers are kept** until the event or child is deleted. How long to keep them goes on the
  release-blocker list, to settle with #56.

## What changes

- **Data:** new table `app.event_answer`. No existing rows change.
- **API:** `PUT /v1/family/events/:eventId/answers`; `GET /v1/family/events` gains each child's answer.
- **Screens:** Schedule's list rows, and a new "Answer separately" sheet.

## Plan

**Approach.** One row per event and child; no row means not answered. The app writes through one command
that checks everything under a lock. The existing family read returns the answers, so there is no second request.
Not built: a history of answers, a per-guardian answer, an offline queue.

**Database** (one new migration, next free number):

- `app.event_answer (event_id uuid not null references app.team_event on delete cascade, child_id uuid not null
  references app.child on delete cascade, going boolean not null, primary key (event_id, child_id))`, plus an
  index on `child_id`. `going`: whether the family expects the child there; personal, not sensitive.
- RLS on. `authenticated` gets `select` only, where `child_id in (select authz.my_active_child_ids())`.
- `app.set_event_answers(p_event uuid, p_starts_at timestamptz, p_answers jsonb) returns void`, security definer,
  empty `search_path`, granted to `authenticated` only. `p_answers` is `[{"childId", "going"}]`. In order:
  1. `app.require_actor()`. An empty, malformed or repeated-child list: `SM009`.
  2. Lock the event `for share`. It must exist, and every child must be an active child of the caller with an
     active registration on the event's team. Otherwise `SM001`, the same whichever check failed.
  3. Cancelled: `SM050`. Started (`starts_at <= now()`): `SM049`. `p_starts_at` differs: `SM022`.
  4. Upsert all the answers, or none. Sending the same answer again changes nothing.
- Trigger on `app.team_event`, after update when `starts_at` changes: delete that event's answers. The
  `for share` lock makes a tap and a time change wait for each other, so no answer survives a new time.
- `app.my_family_events`: same signature; each object in `children` gains `going` (`true`, `false`, `null`).
  Start from its live body.

**Contracts and API.** `FamilyEvent.children[]` gains `going: z.boolean().nullable()`. New
`SetEventAnswers = z.strictObject({ startsAt: IsoDateTime, answers: z.array(z.strictObject({ childId: Uuid,
going: z.boolean() })).min(1) })`. The route goes in `routes/family.ts`, answers `204`, and passes `startsAt`
to Postgres as text. Errors use the existing codes: 404, `event_cancelled`, `event_ended`, `edit_conflict`.
Release order: database, API, app. Installed builds ignore the new field (responses are checked in dev only).

**App** (`features/home`). `AnswerBar` sits inside the card but outside `ScheduleRow`'s tappable area, so
opening the event still works. `AnswerSheet` uses `ui/Sheet`. `useAnswer` updates the `familyEvents` cache at
once, restores it on failure, refetches afterwards, and sends one event's taps in order. With a child filter
on, a shared event still answers for all its children, whose marks stay visible. New colours (Not going
`#DDE4ED`, locked halves) go in `packages/theme/src/home.ts` with contrast pairs; Going reuses `chosen`.

**Rules kept:**

- **I:** RLS through `authz`; the table joins the persona × table matrix. Clubs get no access here.
- **II:** one yes/no per child and event. Nothing in logs or error text. Coaches can't read the table.
- **IV:** no audit entry. This is a family's plan, not attendance or another listed change. Attendance, when
  built, needs its own append-only events and must not reuse this table.
- **V:** every active guardian has equal access; it ends when the guardianship does.
- **VI, VII, IX:** no messages, no outside service.
- **XI:** automated accessibility tests, plus a VoiceOver pass by hand before release.

**Tests first** (by a separate agent; two clubs in the fixtures):

- pgTAP, A2 and A3: a guardian and co-guardian read and write. Another family on the same team, a family in
  another club, a removed guardian, a coach, an admin and a signed-out caller can't. No direct table writes.
- pgTAP, A3 and A4: one child not the caller's, or not on the team, refuses the whole list and saves nothing.
- pgTAP, A5 and A6: a new date or start time clears only that event's answers; other edits keep them; cancelled,
  started and stale-time calls are refused; deleting an event removes its answers.
- API integration, A2, A3 and A7: save, switch, read back; the other family gets 404; a stale time gets 409; a
  tap racing a time change leaves no answer for the old time.

The builder writes the component tests (A1, A4, A6, A7, A8) and one phone flow for A2.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Tests first: pgTAP (new file, plus the matrix and the function lists in `010_catalog_guards.sql`) and
      API integration (`// areas:` on line 1). Excluded until built (marked `TEMPORARY (tests-first, brief 146)`):
      rename `supabase/tests/database/137_event_answers.sql.tests-first` to `.sql` and drop its marker line; make
      the guarded additions unconditional in `00001_helpers.sql` (matrix column 69) and `010_catalog_guards.sql`
      (table list, function list). `event-answers.test.ts` is not excluded (not run by `--quick`).
- [x] Migration, contracts, route and query
- [x] Theme colours and contrast pairs; `AnswerBar`, `AnswerSheet`, `useAnswer`; `ScheduleRow`; fake API and fixtures
- [x] Component tests, phone flow, `e2e/flows/TESTIDS.md`, `e2e/selection/areas.ts`
      - App lane: `home-146-01-going-answer` is written, not run. Not yet seen on a simulator. No test loosened or
        deleted; `going: null` added to fixtures (`schedules-support.ts`, `event-sheet*.test.ts*`).
- [x] `scripts/verify --quick` passes (2026-12-29, after the fix round). `home-146-01-going-answer` passed on the
      iPhone 15 before the fix round. NOT done: looking at it by eye on a simulator at normal and 2× text.
- [x] `/code-review` (high) and `security-reviewer`, one fix round: child lock in `set_event_answers`; at most 20
      answers; a bad `startsAt` is refused as bad input; focus returns to the bar when the sheet closes.
- [x] The full `scripts/verify` passed once on 2026-12-29 (uncommitted tree on `7191c16`, after the fix round):
      every step, all integration files, and the selected phone flows on the iPhone 15, light and dark, none retried.
- [x] `docs/release-blockers.md`: items 67 (not before #56), 68 (how long answers are kept), 69 (screen-reader pass)

- [x] Brought up to date with `main` (PR #59: Month and event page looks) on 2026-12-30. Month's day rows reuse
      `ScheduleRow`, so the bar is switched off there (`answers={false}`) to keep it on the list only, as the brief
      says. `--quick` passes on the merged tree; the full check ran BEFORE this merge, not after.

### Changed after approval

- "Not saved. Try again." also shows when the event's time changed meanwhile (A7 asked only for the new time).
- More new colours than planned: the bar's lines and two locked-text roles, besides Not going and the locked halves.
- The two halves stack from 1.5× text on any width.
- One request holds at most 20 answers (`SET_ANSWERS_MAX`); a longer list is refused (`SM009`, 422).
- `set_event_answers` locks the children after the event, then checks guardianship again (security review).
- `089_schedule_invariants.sql` lists the new `team_event_clear_answers` trigger.

### Deferred

- Answers stay after a child withdraws or moves team (the family no longer sees them). #56 must show only
  children with an active registration; how long rows are kept is release blocker 68.
- A by-eye look at 2× text on a 320-wide phone, and the VoiceOver pass (release blocker 69).
