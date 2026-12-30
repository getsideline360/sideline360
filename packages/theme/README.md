# @sm/theme

`docs/design.md` is the rulebook: it says which of these values the app uses. Where it and the token notes differ, it wins.

Whose file is whose:

- `tokens-1.5/` — the shared palette for phone and web. Generated; never edit it by hand here.
- `src/home.ts` and `homeTheme` — the app's look (Home, Schedule, the event sheet). It reads the agreed shared values from tokens 1.5.0 (page, text, card line, focus ring, amber and red on white, card and button corners, body and secondary text sizes) and keeps the app's own: the Going / Not going bar, the navy header and "Next up" card, headings, child marks, chat role tags. It reads no green, chip, club-colour or dark value.
- `src/index.ts` `light` — the old look, on screens not yet moved (card #14, slice 114b).
- `src/onboarding.ts` — sign-in and sign-up (card #34).

Tokens **1.5.0** sit beside that look, for the web scaffold and later clients:

- `tokens-1.5/tokens.json` — source tokens
- `tokens-1.5/tokens.css` — CSS variables for Light, Dark, and Owner
- `tokens-1.5/theme.ts` — `buildOrgTheme()`, `applyWebTheme()`, `resolvePreferredMode()`
- `src/tokens15.ts` — re-exports those helpers from `@sm/theme`
- `tokens-1.5/logos/*.svg` — approved Sideline360 logos, uncropped

## Changelog

- **1.5.0 (2026-12-28):** Approved SVG logos; Light/Dark is the user's choice; club colours are accents only. See `tokens-1.5/README.md` for the full token notes.

Existing mobile imports of `@sm/theme` are unchanged.
