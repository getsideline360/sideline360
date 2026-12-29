# Design

How this product looks, so new screens match. Only what was decided. Keep it under 500 words.

**Status: proposed 2026-12-28, one screen drawn (Parent Home).** `docs/roadmap.md` item 7 and
`apps/mobile/CLAUDE.md` still name direction G as the target. Until the owner changes those, this
page guides only briefs that cite it.

Picture: `.leanflow/state/design/trimmed/chosen.html` (git-ignored; a copy is in the mockups Drive
folder).

## Who it is for

Adults at a volunteer-run youth club, on a phone, in a hurry. A parent asks: where, when, and did
anything change.

## Look

The sign-in look, carried through the app.

- **Tokens:** start from `packages/theme/src/onboarding.ts` (navy, primary, accent, background,
  surface, text, muted, line, Anton, Inter). Values below are not tokens yet; each needs adding
  with a contrast check.
- **Colour:** blues, navy and white only.
  - Navy: the header bar and the one "Next up" card (a navy gradient, `#0E2042` to `#061020`; soft
    text on it `#C3CFE0`).
  - Primary blue: the main button, the active tab, count badges. Links use a darker blue
    (`#0060E8`) for contrast on white.
  - Bright accent blue: the big time on navy, nothing else.
  - Amber means "changed" (`#FFD078` on navy). Red means "cancelled" (`#A81B1B` on white). Always
    with an icon and words, never colour alone.
  - A cancelled "Next up" card fades to grey-blue (`#45536B`).
- **Type:** Anton capitals for section headings and big numbers. Inter for everything else: body 15,
  secondary 13, tab labels 11. Keep Anton's tall line height (note in `onboarding.ts`).
- **Shape:** white cards on the pale background, 1px line, radius 15–16, faint shadow. Buttons
  radius 11, at least 44 high.
- **Child mark:** a letter in a coloured shape that differs per child (green circle `#0B6B4F`,
  plum square `#A0266B`).

## Patterns

- **Header:** navy bar with emblem, club name, family line, bell, avatar. No theme switch.
- **Next up card:** day, child mark, big time, event, "Arrive" time, then a full-width place row
  along the bottom. No status pill, no side buttons.
- **A change shows in place:** a new time replaces the big time with "New time · was …" under it.
  "Cancelled" stands where the time was, with the reason, and the bottom row shows the next event.
- **Lists:** date tile, title, one line of detail, child mark. No pills. A row opens the event.
- **Sections on Home:** Changes, To do, Coming up. An empty section disappears; with nothing to do,
  one "You're all caught up" line.
- **Words:** each fact once per screen. No greeting that repeats the cards.
- **Large text:** rows wrap; nothing is cut off at 2× on a 320-wide phone.

## Decided

- 2026-12-28: keep the logo and blue, navy and white; stay close to the co-lead's mockups, trimmed.
- 2026-12-28: no Going / Can't make it and no "Got it" on Home.
- Open: Directions needs saved addresses; paying from Home; the tab list (the mockup shows a
  Volunteers tab the app lacks); screens other than Parent Home.
