# Design

How this product looks, so new screens match. Keep it under 500 words.

**Status: the target look for every client, phone and web (2026-12-29).** Parent Home is built
(`specs/060-home-new-look`); Schedule is drawn.

Pictures (git-ignored): `.leanflow/state/design/trimmed/chosen.html` (Home),
`.leanflow/state/design/schedule/chosen.html`.

## Who it is for

Adults at a volunteer-run youth club, on a phone, in a hurry. A parent asks: where, when, did
anything change.

## Look

The sign-in look, app-wide.

- **Tokens:** start from `packages/theme/src/onboarding.ts`. Values below aren't tokens yet; each
  needs a contrast check.
- **Colour:** blues, navy and white only.
  - Navy: the header bar and the one "Next up" card (gradient `#0E2042` to `#061020`; soft text
    `#C3CFE0`).
  - Primary blue: the main button, the active tab, count badges. Links: darker `#0060E8`.
  - Accent blue: only the big time on navy.
  - Amber means "changed" (`#FFD078` on navy), red "cancelled" (`#A81B1B` on white): always with
    an icon and words.
  - A cancelled "Next up" card fades to grey-blue (`#45536B`).
- **Type:** Anton capitals for headings and big numbers. Inter otherwise: body 15,
  secondary 13, tab labels 11. Keep Anton's tall line height (note in `onboarding.ts`).
- **Shape:** white cards on pale background, 1px line, radius 15–16, faint shadow. Buttons
  radius 11, at least 44 high.
- **Child mark:** a letter in a coloured shape that differs per child (green circle `#0B6B4F`,
  plum square `#A0266B`).

## Patterns

- **Header:** navy bar with emblem, club name, family line, bell, avatar. No theme switch.
- **Next up card:** day, child mark, big time, event, "Arrive" time, then a full-width place row.
  No status pill, no side buttons.
- **A change shows in place:** a new time replaces the big time, "New time · was …" under it.
  "Cancelled" stands where the time was, with the reason; the bottom row shows the next event.
- **Lists:** date tile (Schedule: day heading, then a start-time tile), title, one line of detail,
  child mark without the name. No pills. A row opens the event.
- **Going / Not going** (Schedule only): a full-width two-half bar along the tile's bottom; the
  chosen half fills. One bar answers for all the event's children; "Answer separately" opens a
  sheet.
- **Child key:** mark and first name, same place on List and Calendar; tap to filter. Wraps to two
  lines, then folds into "Names"; names are never shortened.
- **Calendar days:** up to two child marks; beyond that, one mark and "+N".
- **Sections on Home:** Changes, To do, Coming up. An empty section disappears; with nothing to do,
  one "You're all caught up" line.
- **Words:** each fact once per screen. No greeting.
- **Large text:** rows wrap; nothing cut off at 2× on a 320-wide phone.

## Decided

- 2026-12-28: keep the logo; trim the co-lead's mockups, don't reinvent.
- 2026-12-28: no "Got it" on Home.
- 2026-12-29: a new time clears a parent's Going answer.
- Open: saved addresses for Directions; paying from Home; the tab list (no Volunteers tab yet);
  child colours.
