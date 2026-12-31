# 158 — A club can add a Team Mom, and chat shows who she is

**Lane:** full — a new role, and a decision about what that role can see. **Only the owner approves this.**
Approved by the owner (jaqqqie) on 2026-12-30, with the four "Please check" points as recommended.

Board card #58. Look: `docs/design.md` and "The room", "Tapping the i" and "Role tags" in
`.leanflow/state/design/chat/chosen.html` (git-ignored). Builds on 118a, 157 and 179.

## What and why

Parents want to spot who is organising for the team, next to the coach. A club admin can now add a Team Mom
to a team, the same way they add a coach. She is in that team's chat, and her messages carry a violet
"Team Mom" tag. Coaches stay blue, admins teal, parents plain grey.

## Done when

- A1. A club admin inviting or adding staff sees "Team Mom" beside "Coach" and can put one (or more) on a team.
- A2. The Team Mom opens that team's chat, reads it and posts. Her tag says "Team Mom" in violet, in the room
  and in the "i" sheet's list. A coach's tag is still blue, an admin's teal.
- A3. The colour comes from the kind of role, never from the tag's words: a coaching role is blue, any other
  team staff role is violet.
- A4. She sees what this brief gives her and nothing more: the team's chat, its schedule (so event cards and
  "14 going" work for her), and the names of the team's staff. She cannot open the roster, a child's details
  or emergency details, cannot set practices, and cannot remove other people's messages.
- A5. She gets nothing from a team she isn't on, in her club or another. Taken off the team, she loses the chat
  on the next request; her old messages keep their violet tag.
- A6. If she also has a child on the team she still gets the Going / Not going bar for that child (as a coach
  does today), and her tag stays "Team Mom".
- A7. Messages already sent by coaches stay blue.
- A8. A screen reader hears "Team Mom"; the word is always there, so colour is never the only sign. At 2× text
  on a 320-wide phone a long name wraps and the tag moves to the next line, as today.

## Out of scope

- A club renaming the role or choosing its own roles (today only we can add a role).
- A Volunteers tab, sign-up spots, and anything else a Team Mom might organise.
- The roster for a Team Mom. If she should see children's names, that is its own card.

## Please check when approving

- **What she can see (A4).** I recommend chat, schedule and staff names only. Children's names, grades, ages
  and emergency details stay with coaches: the rules say volunteers don't read those unless we name the need.
- **The words "Team Mom".** They are the role's label, as in your pictures. A dad gets the same tag. Changing
  the label later is a one-line change and needs no app release.
- **Her chat pushes follow her "Staff notices" setting**, like a coach's, even when she is also a parent there.
- **The demo data gets one Team Mom** (Amanda Brooks) so you can try it.

## What changes

- **Data:** migration 105. One new role row, one new column on roles, one new column on chat messages. Existing
  messages from coaches are filled in as "coaching" (every team staff member was a coach until now). Nothing
  is removed.
- **API:** no new route. A chat sender and a person in the "i" list gain `coach` (true or false).
- **Screens:** the chat room's tag and the "i" sheet. The admin's staff screens already list roles from data.

## Plan

**Approach.** Roles are already rows (ADR 0015), and the staff screens, invites and assignments read them, so
Team Mom is a role with a smaller permission set. The one missing fact is whether a team role coaches; it is
stored on the role and copied onto each message when sent, like the tag. `ChatPlace` keeps its three values,
so consent, pushes and every access check are untouched. Not built: a fourth place, role editing, an ADR
(nothing here outlives ADR 0015).

**Database** (migration 105):

- `app.role.coaching boolean not null default false`; `coach` set to true with a `role.changed` audit entry.
  `ops.role_definition_json` gains `coaching`. `ops.define_role` keeps its signature (new roles are false).
- Role `team_mom`: label "Team Mom", plural "Team Moms", scope `team`, no positions, no second step,
  invitable, sort order 30 (after coach, so "teams without a coach" still means coaches). Permissions:
  `own_teams.read`, `own_team_schedules.read`, `own_team_chat.participate`. Nothing by position.
- `app.chat_post.sender_coaching boolean`, with `check ((sender_place = 'team_staff') = (sender_coaching is
  not null))`. Existing `team_staff` rows are set to true in the same migration; `rev` is not moved.
- `app.chat_member_rooms`, `app.chat_member_place` and `app.chat_people` each return `coaching boolean` (null
  off `team_staff`). Someone holding two team roles on one team shows the coaching one. `app.send_chat_post`
  stores it; `app.chat_post_rows` and the report read return it with the sender. Bodies copied from the live
  functions, changed lines marked `-- 158`. No policy changes; no new grant.
- The builder lists every live function that branches on a role key, on `scope = 'team'` or on "first team
  role" and checks each against a second team role (`supabase/CLAUDE.md`).

**Contracts and API.** `ChatSender` and `ChatPerson` gain `coach: z.boolean()` (false for family and admins).
`ChatReportSender` follows `ChatSender`. `ChatPeople.coaches` keeps its name and holds all team staff.
Release order: database, API, app. An older app ignores the field and shows blue.

**App.** `tagTint(sender)` returns violet for `team_staff` with `coach === false`. Theme gains `tagTeamMom`
and `onTagTeamMom` from `home.roleTag.teamMom`, with the contrast pair. The coach's team page already hides
what a permission doesn't give; the builder confirms that for a role without the roster.

**Rules kept:**

- **I:** no new table. Access is the existing `authz` functions reading the role's permissions; another team
  or club gets nothing. The persona × table matrix gains a Team Mom persona.
- **II:** no new personal field. Team Mom gets no roster, child details or emergency permission (A4).
- **IV:** assigning and removing her writes the existing `staff.*` entries; the role and the coach change
  write `role.defined` and `role.changed`.
- **V:** guardians' access is unchanged; a Team Mom who is a guardian keeps her family path (A6).
- **VI:** still a team room for adults; no one-to-one channel. **VII:** her pushes use the existing
  `staff_notices` consent; no new purpose.
- **IX:** no outside service. **XI:** automated accessibility tests; the VoiceOver pass joins blocker 28.
- **Existing data:** one additive fill of a new column; reversible by dropping the column.

**Tests first** (a separate agent; two clubs):

- pgTAP, A1, A4: `team_mom` holds exactly the three permissions; she reads her team's chat and schedule and
  staff names; the roster, child details, emergency details, practice saves and removing another's post all
  refuse her; every table in the matrix shows her nothing more than a coach without those permissions.
- pgTAP, A5: another team in her club, another club, and after `unassign_staff`: no room, no posts, no people,
  no event answers.
- pgTAP, A2, A3, A7: her post stores "Team Mom" and coaching false; a coach's true; a parent's and an admin's
  null; a relabelled role keeps its colour; rows from before the migration read as coaching; `chat_people`
  returns the flag; a person with both roles shows as coach.
- pgTAP, A6: with a child on the team she is `team_staff` and `chat_event_answers` returns her child.
- API integration, A1, A2, A4, A5: admin invites and assigns a Team Mom through the existing routes; she
  posts; a parent reads `coach: false` and the tag; her roster and emergency requests are refused; a Team Mom
  of another team gets what any unreadable room gives.

The builder writes the tag and "i" sheet tests (A2, A3, A8), the demo seed, and one phone flow (written, not
run: simulator flows are paused).

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Tests first: pgTAP (`139_team_mom.sql`, 45 checks) and `apps/api/test/integration/chat-team-mom.test.ts` (8; not
      excluded, `--quick` does not run it). The builder, in the same change as migration 105:
      1. renames `supabase/tests/database/139_team_mom.sql.tests-first` to `.sql` and deletes its
         `TEMPORARY (tests-first, brief 158)` line;
      2. updates the role counts and lists the new role changes (found by running all pgTAP with the role defined by hand):
         - `00001_helpers.sql`, matrix rows and their comments: every `'30','5','31'` becomes `'30','6','34'`;
         - `038_coach_isolation.sql`: `'30/5/31'` becomes `'30/6/34'`;
         - `024_role_invariants.sql`: the role count `'5'` becomes `'6'` (and "five" in its message); in "registrar,
           treasurer and league admin get nothing new", `role_key <> 'coach'` becomes `role_key not in ('coach', 'team_mom')`;
           the `[012 §2.4] role-wide` list gains `'team_mom:own_team_chat.participate'`;
         - `037_permission_gate.sql`, the roles' order: `league_admin` also has sort order 30, so order by
           `sort_order, key` and expect `'org_admin,registrar,treasurer,coach,league_admin,team_mom'`;
      3. checks by hand that rows from before the migration read as coaching (A7; pgTAP cannot hold a pre-migration row):
         `update app.chat_post set sender_coaching = true where sender_place = 'team_staff'` must be in migration 105,
         before the check constraint.
      Run one pgTAP file with `scripts/db test` plus `00000_supabase_test_helpers.sql` and `00001_helpers.sql` before it.
- [x] Migration 105; contracts; API mapping. 139 renamed and counts updated; 46 checks (one added for the event page's role
      label). A7 by hand (2026-12-30): at migration 104 ran the test helpers and `tests.seed_all_012()`, removed one coach
      post, applied 105 with `psql -1`: the three `team_staff` posts (one removed) read `sender_coaching` true, others null,
      `rev` unchanged.
- [x] App: tag tint, theme tokens, "i" sheet; unit and screen tests
- [x] Demo seed (run once with `seed:demo --reset`); phone flow `coach-158-01-team-mom-tag` and plan (written, NOT run);
      `e2e/selection/areas.ts`
- [x] `scripts/verify --quick` passed (pgTAP ran); all 119 API integration files passed, `chat-team-mom` (9) again after
      the added case
- [x] `/code-review` (high): no important findings. `security-reviewer`: no access leak, nothing to fix before merge;
      two test gaps closed in the one fix round: 139 now checks the family tables for a Team Mom with no child (tina;
      47 checks), 095 checks `sender_coaching` cannot change after sending. Both files re-run and pass.
      `docs/demo-data.md` lists Amanda Brooks.
- [ ] Full `scripts/verify` with `VERIFY_E2E=0` (owner's instruction): NOT a full pass, and the one run ended red.
      Static, types, lint, unit tests, build, release bundle, database lint, advisors and pgTAP passed. Integration: 112
      of 119 files passed; 7 timed out (one test or hook each: `office-staff-invite`, `rosters-guardian`, `staff-assign`,
      `staff-notices`, `staff-page`, `teams-copy`, `teams`) while the Mac slept on battery (`pmset -g log`: 17:52:57 to
      17:56:21, and stalls of 200 to 600 s in the timings). Those 7 re-run alone: all pass (91 tests). The web
      Playwright step, which the red run never reached, run alone: passed. Phone flows not run (paused);
      `coach-158-01-team-mom-tag` is written and has never run. No second full run without the owner's yes.
- [x] `docs/release-blockers.md`: blocker 28 widened (VoiceOver pass of the violet tag; the unrun flow)

### Changed after approval

Live functions checked against a second team role (builder):

- Changed: `chat_member_rooms`, `chat_people` (coaching role wins); `notify_schedule` and `team_event_detail` picked the
  earliest-assigned team role for the actor's label, now the coaching one first; `ops.define_role` compares `coaching`, or
  redefining a role writes a false `role.changed`; `chat_post_guard` holds `sender_coaching` fixed.
- `GET /v1/teams`: coach plus Team Mom on one team now lists the team once, as coach.
- Coach team page: the Emergency details button was shown to everyone; now hidden when the role has no roster.
- Also changed columns: `chat_room_people`, `chat_post`, `chat_posts`, `chat_changes`, `chat_report_detail`.
- The role's description (shown on the invite's role step): "Sees the team's chat, schedule and staff names. Not the
  roster or any player's details."
- No change needed: `my_team_people`, `my_child_registrations`, `my_coached_teams` (grouped by the role's own label),
  `staffSummary` and the app's "first team role" picks (coach sorts first), sort order 30 shared with `league_admin`
  (different scopes).

Tests changed: role counts and lists (001, 024, 037, 038), new columns (024, 095, 099), direct post inserts (095, 112);
the tint unit test takes the sender; `coachTeamDetail`'s default roster is an empty one, not null; a lint-only rewrite
in `chat-team-mom.test.ts`.

### Deferred

Needs an owner decision:

- The cancel sheet's "N coaches" counts everyone on the team's staff who gets the notice, so a Team Mom is counted as a
  coach (`app.team_event_audience`). The wording or the count would have to change.
- The "i" sheet heads all team staff "Coaches", the Team Mom included (the brief keeps `ChatPeople.coaches`).
- My teams shows a "Roster" button to a Team Mom; it opens the team page, which has no roster. The list is not told what
  each team allows.
- Her My teams card can name one person twice if that person holds both roles (`app.my_team_people` has no person id).
- `app.my_team_people` gives her the club admins' names too, as it gives coaches (security review). Names only; left.
- 139's "no more than a coach" check compares row counts, not rows (security review). Left: the role's own tables are
  checked one by one beside it.
