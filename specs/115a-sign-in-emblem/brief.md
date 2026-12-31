# 115a — Sign-in page: emblem, then the name

**Lane:** quick

## What and why

The top of the sign-in page shows the wide logo (emblem plus the word "Sideline360") and, right under it,
"WELCOME TO SIDELINE360". The name is on screen twice. This shows only the round emblem on top, so the name
appears once, as the big heading. First slice of card #15 (Redesign sign-in and first-time setup).

Chosen look: option B in `specs/115a-sign-in-emblem/mockup.html`.

## Done when

- A1. The sign-in page shows the round emblem alone, centred, above "WELCOME TO".
- A2. "WELCOME TO", "SIDELINE360" and "One family account for every season, team, and sport." are worded
  as today.
- A3. The emblem is 76 points across with a 16-point gap before "WELCOME TO", as in the mockup. It stays
  that size when the phone's text size is turned up (it is a picture, not text).
- A4. A screen reader reads the emblem as "Sideline360", as it reads the logo today.
- A5. Everything from the Email box down looks and works as today.
- A6. The white logo in the navy bar of create account and the logo on Home are unchanged.

## Out of scope

- The rest of card #15: create account, enter the code, first-time setup.
- Dark mode for these pages (they are light only today).
- Removing the wide logo image file; the navy bar and Home still use it.

## What changes

- **Data:** none.
- **API:** none.
- **Screens:** `apps/mobile/src/app/(auth)/sign-in.tsx` swaps `BrandLogo` for a new `BrandEmblem` in
  `apps/mobile/src/ui/Onboarding.tsx`. The emblem is drawn from the two shapes in
  `packages/theme/tokens-1.5/logos/sideline360-mark-on-light.svg` (that file is read, not edited), so it
  stays sharp at any size.
- **Theme (needs the owner's yes, given by approving this brief):** two new values in
  `packages/theme/src/onboarding.ts`: `size.emblem: 76` and `color.emblemInk: "#000000"` (the emblem's
  black half, as the emblem file has it; black chosen by the owner 2026-12-31). The blue half uses the existing `primary` `#0069FD`, the same
  blue as in the file. The gap uses the existing `space.lg` (16).

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `BrandEmblem` in `Onboarding.tsx`, tokens in `onboarding.ts`
- [x] `sign-in.tsx` uses it
- [x] `scripts/verify --quick` (pgTAP skipped: local DB one migration behind the branch). No test added (nothing branches), none loosened.
- [x] `/code-review` (low): no findings, nothing to fix
- [ ] Phone flows (owner's Mac): `us1-01-signin-code` first

### Changed after approval

### Deferred
