# 134 — Sign-in and registration use the shared colours

**Lane:** quick

## What and why

Sign-in and registration pick up the shared Sideline360 colours, including Light, Dark, and a club’s accent colours. The rest of the app keeps today’s light look. Card #34. The private board could not be reached from this run, so the card was not moved.

## Done when

- A1. `packages/theme` still exports the current `light` look, and also ships tokens 1.5.0 with `buildOrgTheme()`.
- A2. Sign-in and registration follow the user’s Light or Dark choice. Club colours change accents and the header only.
- A3. Sign-in shows `sideline360-lockup-on-dark` at @1x/@2x/@3x on the dark top. Registration shows the mark at 44×44 pt from the 48/96/192 files.
- A4. Pressed and disabled buttons on those screens use solid token colours.
- A5. Existing screens that read `light` still type-check and pass their tests.

## Out of scope

- Restyling Home, Chat, Family, or admin.
- Sign-in logic, sessions, data fetching, and children’s records.
- Fetching live club branding (that is card #35).

## What changes

- **Theme:** keep `light`, `onboardingTheme`, `withAccent`. Add `theme.ts`, `pilot.ts`, `buildOrgTheme()`, `pilotTheme()`.
- **Images:** `sideline360-lockup-on-dark.png` (copy of the @1x export, so Metro can load it), `sideline360-lockup-on-dark@1x.png`, `@2x`, `@3x`; `sideline360-lockup-on-light.png`, `@1x`, `@2x`, `@3x`; `sideline360-mark-on-dark-48.png`, `-96`, `-192`; `sideline360-mark-on-light-48.png`, `-96`, `-192`.
- **Screens:** sign-in header and registration header mark. `RegistrationThemeProvider` on the sign-up route only.
- **Not connected yet:** live `GET /v1/public/orgs/:slug/branding`. A sample club is applied only when the web address has `club=sample`.

## Open questions

---

## Work log

- [x] Tokens 1.5.0 and `buildOrgTheme()` beside the current light theme
- [x] Sign-in and registration use Light/Dark and club accents
- [x] Logos from the approved PNG exports
- [x] Type-check and tests

### Changed after approval

### Deferred

- Phone flows were not run: this machine has no iOS simulator. `--e2e-plan` asks for every phone test on iPhone 15 because shared `Button.tsx` changed.
- Expo web did not render: the bundle hit `Invariant Violation: __fbBatchedBridgeConfig is not set`. Screenshots of Light, Dark, and club accent were not captured.
- Live club branding fetch waits for card #35.
