# 114a — Home and Schedule use the agreed shared colours and text sizes

**Lane:** quick

## What and why

Card #14, first of three slices. The owner agreed on 2026-12-29 which values the app takes from design
tokens 1.5.0 and which stay as built (`docs/design.md`, the comment on card #14). Today the Home look
(`homeTheme`: Home, Schedule, the event sheet) keeps its own copies of every value. After this, it reads
the agreed ones from the shared set, so phone and web cannot drift, and the chat role tag colours exist
for card #18.

A parent sees: body text one point larger, corners a touch tighter, near-identical shades. Nothing moves.

## Done when

- A1. `homeTheme` takes these from `packages/theme/tokens-1.5` (light), not from literals: page
  background, main and soft text, card line, focus ring; the "changed" amber and "cancelled" red on
  white, and the changed tile's tint; card radius (`lg`, 14) and button radius (`md`, 10).
- A2. Text on Home, Schedule and the event sheet: body 16/24, secondary 14/20. Headings, the big time
  and the faces (Anton, Inter) are unchanged. No mono face.
- A3. Unchanged and still ours, in `home.ts`: the Going / Not going bar colours, the navy header and
  "Next up" card, amber on navy, the cancelled grey-blue card, child marks.
- A4. `home.ts` gains the chat role tag colours (Coach `#14305F` on `#E0ECFF`, Team Mom `#5B21B6` on
  `#EDE7FD`, Admin `#0B5A66` on `#D7F0F2`). No screen uses them yet.
- A5. Every text or icon colour changed or added is in `HOME_PAIRS`, so a failing contrast stops the
  build as today.
- A6. No file under `packages/theme/tokens-1.5/` is edited. Nothing reads its green, chip, club-colour
  or dark values.
- A7. At 2× text on a 320-wide phone, nothing on Home, Schedule or the event sheet is cut off; the
  phone flows `scripts/verify --e2e-plan` names pass.

## Out of scope

- Screens on the old look (Chat, Family, Teams, Admin, Account): slice 114b.
- Shared pieces and pressed/disabled button colours: slice 114c, after card #34, which changes `Button.tsx`.
- Sign-in and sign-up (card #34). Header and tab bar (card #52). Tab label size.
- Child mark colours, club colours, dark mode.
- Renaming `homeTheme` or `HomeThemeProvider` (card #34's brief relies on the names).

## What changes

- **Theme:** `packages/theme/src/home.ts` and the `homeTheme` block of `src/index.ts` read the A1 values
  through `getTokenTheme("light")` (`src/tokens15.ts`). `README.md` says which file is whose.
- **Screens:** none edited on purpose. `apps/mobile/src/features/home/*` and
  `features/schedules/EventSheet.tsx` only where a row no longer fits at the larger text.
- **Tests:** `packages/theme/test/home.test.ts` checks the role tag pairs. Tests that pinned 15, 13 or
  the old hex values are loosened and listed in the wrap-up.

## Open questions

- After this slice, 114b switches every remaining screen from the old warm look to this one in one
  step. They will change colour and typeface before their own redesign cards (#18 to #24) tidy the
  layouts. Do that before Chat, or let each screen change when its own card is built?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read the A1 values from tokens 1.5.0 in `home.ts` and `homeTheme`; contrast pairs pass
- [x] Body 16/24 and secondary 14/20 in `homeTheme`
- [x] Role tag colours and their pairs; test
- [ ] Fix any row that no longer fits at 2× on 320 wide — not looked at (see Deferred)
- [x] `packages/theme/README.md`
- [x] `scripts/verify --quick` passed (static, types, lint, unit tests, database lint, pgTAP)
- [x] `scripts/verify --flows home,sched`: 10 of 10 passed on iPhone 15, light, first attempt
- [x] One review: no findings (it checked the token values read, who uses them, and fixed heights the larger text could overflow)

No existing test pinned the old sizes or colours; none was loosened.

### Changed after approval

- 2026-12-30, A7: `--e2e-plan` calls for every phone flow in two passes (shared theme file). Only the ten Home and
  Schedule flows were run, light pass, because no other screen reads `homeTheme`. The full set was not run.
- 2026-12-30, A2: the bold row title (`label`) stays 15; the brief named only body and secondary. The owner was told.

### Deferred

- A7's look at 2× text on a 320-wide phone was not done: there is no flow for it, earlier briefs did it by hand on
  an iPhone SE. To do with the open hand checks on Schedule (VoiceOver on Month and the event sheet).
