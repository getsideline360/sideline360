# Design

How this product looks, so new screens match. Keep it under 500 words.

**The rulebook for every client, phone and web.** `packages/theme/tokens-1.5/` lists what exists;
this file says what the app uses. Where they differ, this file wins.

Pictures (git-ignored): `.leanflow/state/design/<screen>/chosen.html`.

## Who it is for

Adults at a volunteer-run youth club, on a phone, in a hurry. A parent asks: where, when, did
anything change.

## Look

- **Tokens:** tokens 1.5.0 after card #14; until then `packages/theme/src/home.ts`.
- **Colour:** blues, navy and white only. No green for status, no club colours, no dark screens.
  - Navy: the header bar and the one "Next up" card.
  - Primary blue: the main button, the active tab, count badges.
  - Accent blue: only the big time on navy.
  - Amber: "changed" or "needs you"; red: "cancelled". Always icon and words, never pills.
  - A cancelled "Next up" card fades to grey-blue.
- **Type:** Anton capitals for headings and big numbers. Inter otherwise: body 16,
  small 14, caption 12. Headings as on Home. No third typeface.
- **Shape:** white cards on pale background, 1px line, radius 14. Buttons
  radius 10, 44 high minimum.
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
- **Going / Not going** (Schedule and Chat): a full-width two-half bar along the tile's bottom;
  the chosen half fills blue. Never chips, never green. One bar answers for all the event's
  children; "Answer separately" opens a sheet.
- **Child key:** mark and first name, same place on List and Calendar; tap to filter. Wraps to two
  lines, then "Names"; never shortened.
- **Calendar days:** up to two child marks; then one mark and "+N".
- **Sections on Home:** Changes, To do, Coming up. An empty section disappears; with nothing to
  do, one "You're all caught up" line.
- **Confirms:** a short sheet; X or tap outside cancels.
- **Edit pages:** grouped cards, buttons under each item; Save stays visible.
- **Setup pages:** navy bar with logo, no Back; fields in white cards; quiet "Sign out" under the
  main button.
- **Pop-up pages:** the setup bar with a white X at the right when the page can simply be closed;
  the message in one white card, buttons under it.
- **Words:** each fact once per screen. No greeting.
- **Large text:** rows wrap; nothing cut off at 2× on a 320-wide phone.

## Decided

- 2026-12-29: a new time clears a parent's Going answer.
- 2026-12-29: one set for the whole app (card #14); club colours wait.
- Chat role tags, the one exception to blues-only: Coach blue, Team Mom violet, Admin teal.
