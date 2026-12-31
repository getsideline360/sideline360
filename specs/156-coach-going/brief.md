# 156 — Coaches see who is coming

**Lane:** full — children's names and answers shown to coaches, and a new rule for who can read them. **Only the owner approves this.**
Approved by the owner (jaqqqie) on 2026-12-30, with the "Please check" points as recommended.

Board card #56. Look: `docs/design.md` and `.leanflow/state/design/coach-going/chosen.html` (git-ignored; option A,
chosen 2026-12-30). Builds on 146 and 157.

## What and why

Parents already say Going or Not going, but nobody at the club can see who. The coach's and the admin's event page
gets a "Who's coming" part: three numbers (going, not going, no answer) and a sheet with the names. This is what
lets Going / Not going reach real families (release blocker 67).

## Done when

- A1. A parent answers for a child. That team's coach opens the event and sees the numbers; "See names" lists the
  child, first and last name, under the right heading.
- A2. The three numbers add up to "22 on the roster": every child now on the team, and no child who has left it.
- A3. "See names" lists Not going, No answer, then Going. Tapping a number puts that group on top. A group with
  nobody is left out. A zero is grey and opens nothing. Names are in last-name order.
- A4. Head and assistant coaches of the team and the club's admins see the names. A parent, a coach of another
  team, anyone from another club and a removed coach get no numbers and no names.
- A5. A Team Mom sees the three numbers and no names. (See "Please check".)
- A6. A cancelled or ended event has no "Who's coming" part. After a new start time the numbers start again.
- A7. The time and place show first; the numbers load after. If only the numbers fail, that part says so with
  "Try again". If a refresh fails, the last numbers stay, with "No signal. Answers as of 8:40 AM."
- A8. At 2× text on a 320-wide phone nothing is cut off. A screen reader hears "14 going, button, shows names";
  closing the sheet returns focus to what was tapped.

## Out of scope

Each is in the design and left for its own brief:

- The rest of the coach's event page in the new look (display only, fast lane). Only the new part gets it now.
- The coach's own child's Going / Not going bar on this page.
- Answers saved on the phone for after the app was closed. Counts on the team schedule. Any live update.
- Attendance (who actually came), reminders to families who haven't answered.

## Please check when approving

- **Team Mom: numbers, no names** (recommended), rather than no "Who's coming" part at all.
- **Coaches see who said Not going, by name.** That is the purpose; I'm naming it because it is new.
- **Admins who can see registrations see the names**, for any team in their club.
- **How long answers are kept (blocker 68) stays open.** This brief hides them once the event ends; it deletes nothing.
- **Blocker 67 can close when this merges**, apart from the small-team count note, which was your choice.

## What changes

- **Data:** no new table or column. One new read function. No existing rows change.
- **API:** `GET /v1/teams/:teamId/events/:eventId/answers`, and the same under the admin's team path.
- **Screens:** the coach's and admin's event page (`EventPage`) gains the part and its sheet.

## Plan

**Approach.** One definer read (ADR 0015) returns the numbers and, for those allowed, the names. The page asks for
it separately from the event, so time and place never wait on it. Not built: a stored copy, a list for several
events, any record of who looked.

**Database** (migration 106; a function only):

- `app.team_event_answers(p_team uuid, p_event uuid, p_at timestamptz default now()) returns table (starts_at
  timestamptz, roster int, going int, not_going int, no_answer int, names jsonb)`. Stable, security definer, empty
  `search_path`, granted to `authenticated` only.
  1. Counts gate: `p_team in authz.my_team_ids_with('own_team_schedules.read')`, or the team's club passes
     `authz.has_permission(org, 'schedules.read')`. Otherwise no rows.
  2. Names gate: `p_team in authz.my_team_ids_with('own_team_rosters.read')`, or the club passes
     `authz.has_permission(org, 'registrations.read')` as well as `schedules.read`. Otherwise `names` is null.
  3. No rows unless the event is on `p_team`, not cancelled and `ends_at > p_at`. Nothing tells these apart.
  4. The roster is `app.season_registration` with `team_id = p_team and status = 'active'`, left-joined to
     `app.event_answer`. `names`: `[{firstName, lastName, going}]`, `going` true, false or null, ordered as
     `app.my_team_roster` (`lower(last_name), lower(first_name), r.id`). No ids, no other field.
- `app.event_answer`'s policy, `app.set_event_answers` and the clearing trigger are untouched.

**Contracts and API.** `TeamEventAnswers = z.strictObject({ answers: z.strictObject({ startsAt: IsoDateTime,
roster, going, notGoing, noAnswer: z.number().int().nonnegative(), names: z.array(z.strictObject({ firstName:
z.string(), lastName: z.string(), going: z.boolean().nullable() })).nullable() }).nullable() })`. `answers` is null
for a cancelled or ended event. The coach route sits in `routes/team-schedule.ts` behind `coachTeamOrg`; the admin
route in `routes/schedules.ts` behind its existing permission and path checks. Outsiders get today's 404. No role
key in TypeScript. Release order: database, API, app.

**App** (`features/schedules`). `useEventAnswers(scope, eventId)`, refetched when the page comes into view.
`WhoIsComing` sits under the time card for the `teams` and `admin` scopes; `WhoIsComingSheet` uses `ui/Sheet`.
`names === null` draws the numbers as plain text with no "See names". Existing Home-look tokens only; a new token
would come back to you first.

**Rules kept:**

- **I:** no new table; the read is gated by the shared `authz` functions; another team or club gets nothing.
- **II:** nothing new stored. Purpose: a coach plans a game or practice around who will be there. Names and a
  yes/no only; no birth date, id or guardian. Nothing in logs or error text.
- **IV:** no audit entry, as in 146: a plan, not attendance. **V:** families' access is unchanged.
- **VI, VII, IX:** no message, no push, no outside service.
- **XI:** automated accessibility tests; the VoiceOver pass joins blocker 69. **XIII:** phone first.

**Tests first** (a separate agent; two clubs):

- pgTAP, A4 and A5: head coach, assistant and admin get names; a Team Mom gets numbers and null names; a parent on
  the team, another team's coach, another club's coach and admin, a coach whose assignment ended, an admin without
  `registrations.read` (numbers only) and a signed-out caller get what the plan says. `names` holds only the three keys.
- pgTAP, A2 and A6: the numbers sum to the roster; a withdrawn or moved child is not counted or named; cancelled,
  ended and another team's event give no row; a new start time puts everyone under no answer.
- API integration, A1 and A4: a parent answers through 146's route, the coach and the admin read the name back;
  the other team's coach and the other club get 404; an ended event gives `answers: null`.

The builder writes the component tests (A3, A5 to A8) and one phone flow for A1 (written, not run: flows are paused).

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Tests first: pgTAP and API integration (`apps/api/test/integration/team-event-answers.test.ts`, not excluded:
      `--quick` does not run it). Excluded until built (marked `TEMPORARY (tests-first, brief 156)`); the builder:
      1. renames `supabase/tests/database/140_team_event_answers.sql.tests-first` to `.sql` and deletes its marker line;
      2. in `010_catalog_guards.sql` (first `authenticated` function list) puts `'team_event_answers'` in the array and
         deletes the marker comment and the `|| array(select …)` line. The "nothing else" list already names it.
      For a team with no players, `names` is `[]` (not null) for those allowed: tested, so coalesce the aggregate.
      Run one pgTAP file with `scripts/db test` plus `00000_supabase_test_helpers.sql` and `00001_helpers.sql` before it.
- [x] Migration 106, contracts, both routes and the query
- [x] `useEventAnswers`, `WhoIsComing`, `WhoIsComingSheet`, `EventPage`; fake API and fixtures
- [x] Component tests, phone flow (written, not run), `e2e/flows/TESTIDS.md`, `e2e/selection/areas.ts`
- [x] `scripts/verify --quick` passed on the joined tree (pgTAP included, 2026-12-30). `/code-review` (high): no
      important findings. `security-reviewer` (read-through only): nothing to fix; one test gap, closed in the fix
      round (pgTAP 140: a coach gets no row once the season is archived). That file re-run alone: passes.
- [ ] Full `scripts/verify`: NOT a full pass. Simulator flows are paused, so it ran once with `VERIFY_E2E=0` on
      2026-12-31 (uncommitted tree, after the fix round): exit 0, every other step through web Playwright passed.
      `sched-156-01-whos-coming` is written and has never run.
- [x] `docs/release-blockers.md`: 67, 68, 69 widened to this page

### Changed after approval

- Security review, left as it is: a club admin still reads "Who's coming" for an upcoming event in an archived season,
  as admins read the rest of an archived season's schedule today.

- App: the hook is `useTeamEventAnswers` (chat already has a `useEventAnswers`).
- App: the big numbers use the Home look's `display` size (44) in place of the mockup's 38; no new token.
- App: a `question` icon was added to `ui/icons.ts` for "No answer".
- App: a refresh that fails for another reason than no signal says "Couldn't refresh. Answers as of …".

### Deferred

- A by-eye look at 2× text on a 320-wide phone and the VoiceOver pass (release blocker 69).
- From the design, each for its own brief: the rest of the coach's event page in the new look; the coach's own
  child's bar on this page; answers saved on the phone; counts on the team schedule.
