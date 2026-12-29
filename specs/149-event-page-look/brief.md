# 149 — Event page in the new look

**Lane:** quick

Board card #17 (slice 117d). Look: `docs/design.md` (Look; "A change shows in place"). The Schedule picture has no
event page, so this follows those rules, Home's built Next up card and Schedule's rows (145).

## What and why

A parent who taps an event on Schedule still gets a sheet in the old look, with the time in small type and any
change in a pill. This gives it the look of Home and Schedule, so when, where and what changed read at a glance.
It uses data the sheet already receives.

## Done when

- A1. A normal event shows, in order: title, team and season, day, big start time, "Ends 10:30 AM", arrive time,
  Home or Away, place, notes. White sheet, dark text; no navy card (only Next up is navy).
- A2. A new start time is the big time, with "New time · was 10:00 AM" under it in amber, with an icon. If the day
  moved too, the old day is in the same line; if only the day moved, it says "New day · was …".
- A3. A new end time, arrive time or place says so in amber, with an icon, under its own line ("New place · was
  Field 1"). Everything today's "Changed: was …" line tells is still there.
- A4. A cancelled event says "Cancelled" where the time was, with an icon, in red. Under it: the reason and the old
  time crossed out. Its arrive time, end time, place and amber lines go, as on Home's card. Day, notes and "Next
  practice" stay.
- A5. Each child shows as their Schedule mark and first name. The team isn't repeated.
- A6. A screen reader starts at the title, then hears the day, the time or "Cancelled" with its reason, and each
  change in words ("New time, was 10:00 AM").
- A7. At 2× text on a 320-wide phone nothing is cut off in the normal, rescheduled and cancelled event; the sheet
  scrolls.
- A8. Closing returns to the same place on Schedule, as today.

## Out of scope

- The coach's and admin's event page (a separate screen, with Edit and Cancel).
- Going / Not going (card #55), directions, volunteers.
- Child colours: today's six stay, as on Schedule.

## What changes

- **Data / API:** none.
- **Screens:** the parent's event sheet (`EventSheet`). It is one sheet, so it also changes when opened from Home,
  Family or Chat.
- **Kept as today:** the title's words, the team chat posts and reply button, and the loading, error and
  "removed" behaviour.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [ ] `EventSheet.tsx`: wrap in `HomeThemeProvider` (outside `RouteSheet`, so the frame and `EventChatSection` read it
      too). Check the frame, `Row`, `Button`, `Card` and `LoadError` in that theme. `EventPage.tsx` stays as it is
- [ ] Time block, patterned on `NextUpCard`: `time` / `title` / `display` variants, one line, shrink to fit, 2× cap;
      default text colour, never `emphasisTime` (that blue is for navy only). Icons `move` and `cancelled`; inks
      `onStatusWarning`, `onStatusDanger` (both already in `HOME_PAIRS` on white; add any new pair)
- [ ] Per-field change notices as a pure function with unit tests. `changeNotice` names only the leading change, so
      it is not enough here; reuse its `HOME.new*` words. Start and end both moved: one line, "New time · was
      5:30–7:00 PM". `was.arriveTime` null (none before): no "was". Arrive time removed: there is no arrive line, so
      say "No arrive time now · was 8:15 AM"
- [ ] Children: `ChildMark` with `shaped` and `grows`; drop `EVENT_SHEET.childTeam` if unused. No mark until the Kids
      list is read, as now
- [ ] Keep the ids `event-title`, `event-team-line`, `event-when`, `event-arrive`, `event-homeaway`,
      `event-location`, `event-notes`, `event-changed`, `event-cancelled`. `event-cancelled` is one spoken piece,
      "Cancelled · Lightning" (`home-015-04` matches it); `event-changed` holds "was 10:00 AM" (`sched-011-us5`)
- [ ] Tests, `event-sheet.test.tsx`: normal; new time; new day; place only; cancelled (and cancelled after a change:
      no amber); largest text. Loosen the child chip test that expects the team name; check `schedule-stack.test.tsx`
- [ ] `e2e/flows/TESTIDS.md` (Event sheet); `scripts/verify --quick`; `--e2e-plan`, and at least `home-015-01`,
      `home-015-02`, `home-015-04`, `home-017-01`, `sched-011-us5`
- [ ] Look at a normal, a rescheduled and a cancelled event opened from Schedule on a simulator: normal text, and 2×
      on a 320-wide phone
- [ ] Review

### Changed after approval

### Deferred

### Approved by autopilot

2026-12-29: Screen-only restyle of the parent's event sheet that matches card #17, touches no risky area and has a checkable Done-when list; opus because it has several moving parts (per-field change lines, theme wrap, screen reader order, 2× text). Build: opus.

Notes for the build:

- Keep to `EventSheet` and its helpers: no data or API changes, and leave the coach/admin `EventPage` alone.
- Record the screen-reader pass (A6) and the 2× text check on a 320-wide phone (A7) in the brief, and say which were done by hand and which by flow.
- Say in the wrap-up which tests you loosened or deleted (the child chip team-name test) and which verify tier and flows ran.
- Commit on branch 149-event-page-look, referencing specs/149-event-page-look.
