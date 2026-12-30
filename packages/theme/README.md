# @sm/theme

The phone app still uses the light-only look in `src/index.ts` (`light`, `onboardingTheme`, `withAccent`).

Tokens **1.5.0** sit beside that look, for the web scaffold and later clients:

- `tokens-1.5/tokens.json` — source tokens
- `tokens-1.5/tokens.css` — CSS variables for Light, Dark, and Owner
- `tokens-1.5/theme.ts` — `buildOrgTheme()`, `applyWebTheme()`, `resolvePreferredMode()`
- `src/tokens15.ts` — re-exports those helpers from `@sm/theme`
- `tokens-1.5/logos/*.svg` — approved Sideline360 logos, uncropped

## Changelog

- **1.5.0 (2026-12-28):** Approved SVG logos; Light/Dark is the user's choice; club colours are accents only. See `tokens-1.5/README.md` for the full token notes.

Existing mobile imports of `@sm/theme` are unchanged.
