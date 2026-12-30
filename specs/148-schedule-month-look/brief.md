# 148 — Schedule month in the new look

**Lane:** quick

Board card #17 (slice 117c). Look: `docs/design.md` (Calendar days, Child key, Lists) and the "Calendar" pictures
in `.leanflow/state/design/schedule/chosen.html` (git-ignored). Ignore the Going / Not going bar there.

## What and why

Brief 145 gave Schedule's list, title, switch and child key the new look. The month grid and the events under it
still have the old one. This finishes the page, so switching between List and Month feels like one screen. It uses
data the screen already receives.

## Done when

- A1. The month sits in a white card: its name in the middle, ‹ and › at the sides, then the days.
- A2. A day shows the shape marks of up to two children. With three or more it shows the first child's mark and
  "+N": three children's events show one mark and "+2".
- A3. The chosen day is filled blue and today has a blue outline. Days before today are grey and can't be tapped,
  as now.
- A4. A day whose events are all cancelled has a crossed-out number and the cancelled icon, with no red fill.
- A5. Tapping a day shows its events under the grid, as the same rows and day heading the list uses ("Today Sat,
  Oct 17"). A row opens its event, and Back returns to the same month, day and row.
- A6. The key stays in the same place in both views. Choosing a child in either leaves only their marks and
  events, and the choice stays when switching to the other and back.
- A7. With one child there are no letters: a plain dot marks a day with events.
- A8. A screen reader still hears each day's date and what is on for whom, games included.
- A9. On a 320-wide phone each day is at least 44 by 44, and at 2× text nothing is cut off.

## Out of scope

- Going / Not going (card #55) and the event page (117d).
- The first day of the week: stays Monday. The picture draws Sunday but lists it as undecided.
- Child colours: today's six stay, as on the list.
- The word "Month" (the picture says "Calendar"), and where "Add these to my phone's calendar" sits: as in 145.

## What changes

- **Data / API:** none.
- **Screens:** Schedule's Month view (`apps/mobile/src/features/home`). The small game icon on days goes, because
  the picture has none; the rows below say what the event is.
- **Kept as today:** how far › goes, which day is chosen on opening or changing month, and the empty, loading and
  error behaviour and words.
- **Theme:** sizes for the day cell, its marks and the dot; a contrast check for each new colour pair.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `month.ts` `dayContents`: today it always shows two marks, then "+N" (three children give "+1"). Change to:
      up to two children, all marks; three or more, one mark and the rest in `more`. Children without a colour slot
      yet still count in `more`. Drop `game` if unused; keep the game words in `spoken`
- [x] Tokens in `packages/theme/src/home.ts` + `HOME_PAIRS`: day 46 high (64 when marks wrap), radius 10, mark 16,
      dot 7; past day `#64748B` and cancelled number `#475569` on white, white on `#0069FD`
- [x] `MonthView`, `MonthBar`: Home theme (drop the `ThemeProvider` wrap in `ScheduleScreen`), one card. Marks
      `shaped`, `grows`, with a white ring on the chosen day. Cancelled icon red, white on the chosen day. Weekdays
      "Mon", "Tue"; one letter when narrow or at large text. The page's side padding (16) leaves days under 44 wide
      at 320: narrow it there, as the picture does, without moving the title or key between views
- [x] `MonthDay`: `ScheduleRow` and the list's `DayHeading` (share it), Home theme; keep the ids
      `schedule-month-row-<id>` and `schedule-month-day-heading`. Then remove `WeekRow` and wording only it used
- [x] One child (`chips` false): the dot, and no marks on rows
- [x] Tests: `dayContents` with 1, 2, 3 and 4 children, filtered, and unslotted; the screen with three children on a
      day ("+2"); one child's dot; the choice kept List → Month → List; largest text. Loosen the tests that pin the
      game icon (`schedule-month-game-*`) and the cancelled day's fill
- [x] `e2e/flows/TESTIDS.md`; `scripts/verify --quick`; `--e2e-plan`, and at least the flows that use Schedule
      (`home-017-01-month-day-event`, `home-015-02-full-schedule`)
- [x] Look at it on a simulator against the picture: normal text, and 2× on a 320-wide phone
- [x] Review

**Checked, 2026-12-29:**

- Simulator, against the picture: iPhone 15 at normal text (three children, one child, a cancelled day chosen and
  not, past days); and iPhone SE at the largest text, with the page held to a 320-wide column by a temporary patch.
  The seed, flows and patch for this were not committed.
- That look found two faults, both fixed: two-digit days broke onto two lines, and bold ones ran together. Where the
  text is large and the day narrow, numbers are now in the regular weight. The cancelled icon grows with the text.
- Screen reader: component tests check each day's spoken date, "today", who has a game or practice, "all cancelled",
  and that marks are hidden. A VoiceOver pass by hand is still to do.
- Flows (iPhone 15): `home-015-02`, `home-017-01`, `sched-011-us4` and `sched-011-us5` passed on `978dcb5`; the first
  two ran again on the final code. `--e2e-plan` names every flow (the branch base includes shared code); the others
  were not run.
- Tests loosened: the game icon ones are gone, the cancelled day's fill is now "icon, and no fill", and the day
  heading and weekday letters no longer pin exact words.

### Changed after approval

- If the list of children can't be read, a day shows "+N" and not the one-child dot (found by the review).
- `ChildMarks` lost its old overlapping circles: `WeekRow` was the last to use them.

### Deferred

- For the owner: Sunday or Monday as the first day of the week. Monday was chosen in brief 033 to match the list's
  week headings, which 145 removed.

### Approved by autopilot

2026-12-29: The brief is a screen-only restyle of Schedule's month view that follows the agreed picture, touches no risky area, has checkable "Done when" items and leaves the week-start question to the owner. Build: opus.

Notes for the build:

- Keep to `apps/mobile/src/features/home`, `packages/theme` and the tests and flows named in the work log; no data or API changes.
- Leave the first day of the week on Monday and keep the word "Month"; the Sunday/Monday question stays under Deferred for the owner.
- When removing the game icon, keep the game words in each day's spoken label (A8) and say in the wrap-up which tests were loosened.
- Record the simulator look (normal text, and 2× on a 320-wide phone) and the screen-reader check in the brief's work log.
- Commit on the task branch, referencing `specs/148-schedule-month-look`.
