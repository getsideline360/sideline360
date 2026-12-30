# 157 — Going / Not going from the team chat

**Lane:** full — children's data, and a new rule for who can read the count. **Only the owner approves this.**
Approved by the owner (jaqqqie) on 2026-12-30, with the five "Please check" points as recommended.

Board card #57. Look: `docs/design.md` and "The room", "The event card", "Two children on the event" and
"Answer separately sheet" in `.leanflow/state/design/chat/chosen.html` (git-ignored). Builds on 146 and 118a.

## What and why

The coach asks in chat, so parents answer there. The event card in a team chat gets Schedule's Going / Not
going bar and a count of children going. It is the same saved answer as on Schedule, not a second one.

## Done when

- A1. A parent taps Going on a chat card, opens Schedule, and the answer is there. They switch it on Schedule,
  go back to the chat, and the card follows.
- A2. When several messages are about the same game, only the newest has the bar. Older ones show the facts.
- A3. "14 going" follows the place: every child now on the team whose answer is Going, from either screen. A
  number only. It goes up or down at once when you answer.
- A4. Coaches and admins see the count and no bar. A coach with a child on that team gets the bar for that
  child, like any parent.
- A5. Someone who can't read that team's chat gets no count: another team's parent, another club, a removed
  guardian. Nobody is sent a name or an answer of a child who isn't theirs.
- A6. Two children: one tap answers for both; "Answer separately" opens Schedule's sheet. Different or missing
  answers show whose is whose.
- A7. A new time clears the answer on the card. A cancelled event has no bar and no count. A started one is
  grey and locked. A failed save returns to the last saved answer and count and says "Not saved. Try again."
- A8. Answering posts no message, sends no push and marks nothing unread.
- A9. Tapping the card above the bar still opens the event. At 2× text on a 320-wide phone the halves stack
  and nothing is cut off. A screen reader reaches both halves and hears the count.

## Out of scope

- Team Mom (#58). Opponent and arrival time on the card. Coaches seeing who is coming (#56). The Volunteers tab.
- The bar on a message still being sent.

## Please check when approving

- **The count isn't live for other people.** It is right when the chat opens, comes back into view, or you
  answer. Making it tick for everyone would send a signal to the whole team on every tap.
- **On a small team the number can give a family away** (two families, "1 going"). You chose a number for
  every family; I'm naming the cost.
- **Coaches get a number before names (#56).** Release blocker 67 stays as it is.
- **Nobody going yet shows no count**, rather than "0 going". Recommended.
- **Once an event has ended, its card has no bar and no count**, only the facts in grey. Recommended.

## What changes

- **Data:** no new table or column. One new read function. No existing rows change.
- **API:** `GET /v1/chat/rooms/:teamId/event-answers`. The answer route from 146 is unchanged.
- **Screens:** the chat room's event card. Schedule's bar and sheet are reused, not copied.

## Plan

**Approach.** Posts stay as they are. The room asks one extra question for the events on its cards: the
count, the reader's own children with their answers, and which message carries the bar. Answers stay out of
posts because a tap must not change a message or signal the room (A8). Not built: a live count, a
per-message answer, any record of where a tap was made.

**Database** (migration 103; functions only):

- `app.chat_event_answers(p_team uuid, p_events uuid[], p_at timestamptz default now()) returns table
  (event_id uuid, starts_at timestamptz, going int, bar_post_id uuid, children jsonb)`. Stable, security
  definer, empty `search_path`, granted to `authenticated` only.
  1. Returns no rows unless `authz.can_read_chat(p_team)` and `authz.can_read_team_schedule(p_team)`, the
     gate the card's event already has. More than 50 ids: `SM009`.
  2. One row per id that is an event of `p_team`, not cancelled and not ended at `p_at`, with at least one
     post in the room that isn't removed. Other ids give no row, with nothing to tell them apart.
  3. `going`: count of `app.event_answer` rows with `going` whose child has an active registration on the team.
  4. `bar_post_id`: the highest-`seq` post about the event that isn't removed.
  5. `children`: `[{id, name, going}]` for the caller's active children with an active registration on the
     team, as `app.my_family_events` builds it. Empty for staff with no child there.
- `app.event_answer`'s policy, `app.set_event_answers` and the clearing trigger are untouched.

**Contracts and API.** `ChatEventAnswers = z.strictObject({ items: z.array(z.strictObject({ eventId: Uuid,
startsAt: IsoDateTime, going: z.number().int().nonnegative(), barPostId: Uuid, children:
z.array(z.strictObject({ id: Uuid, name: z.string(), going: z.boolean().nullable() })) })) })`. Query:
`eventIds`, 1 to 50 ids, comma-separated. The route sits in `routes/chat.ts` behind `requireChatRoom`, like
its neighbours. Release order: database, API, app.

**App.** New `useEventAnswers(teamId, eventIds)` in `features/chat`, key `queryKeys.chatEventAnswers(teamId)`.
Read again when the room comes into view, when a post with a card arrives or changes (a new time moves its
`rev` already), and after any save. `AnswerBar` and `AnswerSheet` take a narrower `AnswerEvent` (`id`,
`startsAt`, `date`, `startTime`, the card's name, `children`), which a `FamilyEvent` already fits. `useAnswer`
also updates and restores the chat entry, count included, and invalidates both keys. `EventCard` gains the
count after the place and, under its tappable part, the bar when `barPostId` is this post and `children`
isn't empty. Colours come from `useTeamKids`. No new theme tokens. The shared parts' other user is
`ScheduleRow` (Schedule's list).

**Rules kept:**

- **I:** no new table. The count is a definer read (ADR 0015) gated by the shared `authz` functions; the
  table's policy gets no new branch. Another club or team gets nothing.
- **II:** nothing new stored. Only a number leaves a family's rows. Nothing in logs or error text.
- **IV:** no audit entry, as in 146: a plan, not attendance.
- **V:** every active guardian gets the same bar; a removed one gets neither bar nor count.
- **VI, VII:** no post, no push, no `rev` change, no unread.
- **IX:** no outside service. **XI:** automated accessibility tests; the VoiceOver pass joins blocker 69.

**Tests first** (a separate agent; two clubs):

- pgTAP, A3 to A5: a parent, co-guardian, coach and admin get the count; only guardians get `children`, only
  their own. Another team's parent, another club's parent and admin, a removed guardian and a signed-out
  caller get no rows. An event of another team gets no row. The result has no column for other children.
- pgTAP, A2, A3, A7: a withdrawn child isn't counted; cancelled and ended events give no row; a new time
  gives zero; `bar_post_id` skips a removed post and moves to a newer one.
- pgTAP, A8: `set_event_answers` leaves every post's `rev`, the unread counts and the push queue as they were.
- API integration, A1, A5: answer through 146's route, read it back here and in family events; the other
  family sees the count change and no child; an outsider gets what any unreadable room gives.

The builder writes the component tests (A2, A4, A6, A7, A9) and one phone flow for A1.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Tests first: pgTAP and API integration (`apps/api/test/integration/chat-event-answers.test.ts`, not excluded:
      `--quick` does not run it). Excluded until built (marked `TEMPORARY (tests-first, brief 157)`); the builder:
      1. renames `supabase/tests/database/138_chat_event_answers.sql.tests-first` to `.sql` and deletes its marker line;
      2. in `010_catalog_guards.sql` (first `authenticated` function list) puts `'chat_event_answers'` in the array and
         deletes the marker comment and the `|| array(select …)` line. The "nothing else" list already names it.
      The A8 pgTAP check already passes (the answer command is unchanged). Run one pgTAP file with
      `scripts/db test` plus `00000_supabase_test_helpers.sql` and `00001_helpers.sql` before it.
- [x] Migration 103, contracts, route and query
- [x] `useEventAnswers`, `AnswerEvent`, `useAnswer`, `EventCard`; fake API and fixtures
- [x] Component tests, phone flow, `e2e/flows/TESTIDS.md`, `e2e/selection/areas.ts`
- [x] `scripts/verify --quick` passed on the built tree (pgTAP included) and again after the fixes (pgTAP skipped:
      leftover rows). `/code-review` (high): three findings, all fixed. `security-reviewer`: nothing to fix; one API
      case added (a removed guardian gets 404). One fix round.
  - Review fixes, app half: two rooms of one team no longer drop each other's answers (a read asks for every mounted
    room's events); a room at its end stays there when the bar appears; "Answer separately" stays open when the bar moves
    (the room keeps the sheet).
- [ ] Full `scripts/verify`: NOT a full pass. The owner paused simulator flows on 2026-12-30, so it ran once with
      `VERIFY_E2E=0`: static, types, lint, unit tests, build, release bundle, database lint and advisors, pgTAP and
      every integration file passed. The web Playwright step failed only because this Mac had no test browser; after
      installing it, that step was run alone and passed. `sched-157-01-answer-in-chat` is written and has never run.
- [x] `docs/release-blockers.md`: 67 and 69 widened to the chat card

### Changed after approval

- The chat's message row draws the bar, not `EventCard`: inside the message's element a screen reader couldn't reach it.
- Under a two-children bar the card hides its own marks, as Schedule's row does.
- The phone flow is `sched-157-01-answer-in-chat` (`chat-157-` would run in no pass), with its plan in
  `e2e/runner/plans-015.ts`.
- In a chat room the "Answer separately" sheet is the room's, not the bar's (`EventAnswerSheet`, `AnswerBar`'s `host`).
  Schedule is unchanged.

### Deferred

- Not changed, owner's choice of an exact number: when every child is going, the count tells each family the
  others' answers (security review). Named in release blocker 67.
- The VoiceOver pass of the chat card's bar (release blocker 69). The phone flow has not run outside the full check.
