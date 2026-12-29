# 145 — Schedule list in the new look

**Lane:** quick

Board card #17 (slice 117b). Look: `docs/design.md` (Look, Lists, Child key) and the "List" pictures in
`.leanflow/state/design/schedule/chosen.html` (git-ignored). Ignore the Going / Not going bar there.

## What and why

Schedule's list takes the look Home already has, so a parent sees when, what and whose at a glance. Events
sit under day headings instead of week headings, and tapping a child's name shows only that child's events.
It uses data the screen already receives.

## Done when

- A1. Each day with events has a heading ("Today Sat, Oct 17", "Tue, Oct 20"). The list still covers the
  same 4 weeks.
- A2. A row shows a start-time tile, the title, one line ("Arrive 9:15 AM · Oakridge Field 1", or only the
  place) and the child marks Home uses. No names, no pills. A screen reader still hears the names.
- A3. A new time shows in an amber tile, with "New time · was 5:30 PM" (icon and words). Other changes are
  named the way Home names them. A cancelled event is crossed out, with "Cancelled · reason".
- A4. With two or more children, the key (mark and name) replaces the "Everyone" row. Tapping a child leaves
  only their events; tapping again brings everyone back. The chosen child has a tick and is spoken as selected.
- A5. Names are never shortened. If the key needs more than two lines, it folds into a "Names" button that
  opens the full list, which filters the same way.
- A6. With one child there is no key and there are no marks.
- A7. A row opens its event, and Back returns to that row.
- A8. At 2× text on a 320-wide phone nothing is cut off.

## Out of scope

- Going / Not going (card #55).
- The month grid and the rows under it (117c), and the event page (117d).
- The navy header and tab bar on tabs other than Home (listed as later work in brief 060).
- Child colours: today's six stay, as on Home.

## What changes

- **Data / API:** none.
- **Screens:** Schedule (`apps/mobile/src/features/home`). The title, List / Month switch and key are shared,
  so Month gets their new look and the same filter now. Its grid and rows wait for 117c.
- **Kept as today:** the word "Month", "See more in Month", "Add these to my phone's calendar" (same places),
  and the empty, loading and error behaviour.
- **Theme:** new colours from the picture's "New values" table, each with a contrast check: chosen name,
  changed tile, cancelled tile.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [ ] Tokens in `packages/theme/src/home.ts` + `HOME_PAIRS`: chosen key `#DCEBFF` / `#0047B3`, changed tile
      `#FFF0D2` / `#7A4B00`, cancelled tile `#EDF1F6` / `#475569` (the picture's CSS; its table says `#334155`);
      time tile 52 wide
- [ ] Day grouping in `scheduleWeeks.ts`: keep `listEnd`, `handOverMonth` and the date sort; remove week
      headings if unused. An event dated before today (another zone's evening) keeps its own date heading
- [ ] New list row. Reuse `cardName`, `changeNotice`, `spokenChange`, `arriveLine`, `unbroken`, and
      `ChildMarks` with `shaped`. `WeekRow` stays for Month's day rows until 117c
- [ ] `ChildKey` replaces `HomeFilter` (only Schedule uses it); names from `chipNames` (preferred name, or first
      and last when two match; `ChildSwitcher` uses it too). "Names" opens `ui/Sheet`; fold by measured
      lines, not by child count
- [ ] `ScheduleScreen`: `HomeThemeProvider` for the shared top part and the list; Month's grid and rows keep
      today's theme
- [ ] Tests: day grouping; filter on, off and switch child; fold and unfold; one child; changed and cancelled
      rows; largest text. Update `schedule-list`, `schedule-month`, `schedule-calendar` and `schedule-weeks`
      tests that use `schedule-week-*` or `schedule-chip-all`; keep the ids `schedule-row-<id>` and
      `schedule-chip-<childId>` (flows use the first)
- [ ] `e2e/flows/TESTIDS.md` ids; `scripts/verify --quick`; `scripts/verify --e2e-plan` and the flows it names
- [ ] Look at it on a simulator against the picture, at normal and 2× text
- [ ] Review

### Changed after approval

### Deferred
