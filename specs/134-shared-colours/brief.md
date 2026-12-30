# 134 — Sign-in and registration use the shared colours

**Lane:** quick

## What and why

Sign-in and season sign-up pick up design tokens 1.5.0, including Light, Dark, and each club’s accent colours. The rest of the app keeps today’s look. Card #34. Jason approved this work on 2026-12-29. Juder approves this brief before any feature code. The private board could not be reached, so `scripts/board start` was skipped (`docs/board.md` step 6). Design Sets 31/32 rev 1.4.1 are the build reference. Screen text this brief cites did not change.

Today `packages/theme` is light only. Sign-in draws `BrandLogo` from `sideline360-logo.png`. `SignUpTop` has no mark. The build sets `userInterfaceStyle: "light"`.

## Done when

- A1. `packages/theme` still exports `light`. It also ships tokens 1.5.0 and `buildOrgTheme()`.
- A2. Sign-in, create account, the email-code screen, and season sign-up follow the user’s Light or Dark choice. Light is the default. Club colours change buttons, links, and branded headers only. Backgrounds stay the base theme. Focus rings stay `#0084FF`.
- A3. Logos are the approved PNG files at @2x and @3x. No `react-native-svg` for logos. Sign-in shows `sideline360-lockup-on-dark` on a dark navy top. Sign-up shows the mark at 44×44 pt.
- A4. Pressed and disabled buttons on those screens use solid token colours.
- A5. Screens that still read `light` keep working. Testers never see the word TODO.
- A6. A production build excludes `example-workspace-branding.json`. Dev and test builds may use that fixture, with no TODO text.

## Out of scope

- Restyling Home, Chat, Family, or admin. Home’s emblem stays 31 pt.
- Sign-in logic, sessions, and children’s records.
- Fetching live club branding (`GET /v1/public/orgs/:slug/branding` is card #35).
- JetBrains Mono.

## What changes

- **Theme:** keep `light`, `onboardingTheme`, `homeTheme`, `withAccent`. Add `packages/theme/src/theme.ts`, `pilot.ts`, `tokens.json`, `tokens.css`, `example-workspace-branding.json`. Widen `Theme.name` to `"light" | "dark"`. Club themes use `buildOrgTheme()`, not `withAccent`.
- **Images** in `apps/mobile/assets/images/logos/`: `sideline360-lockup-on-dark.png`, `@2x`, `@3x`; `sideline360-lockup-on-light.png`, `@2x`, `@3x`; `sideline360-mark-on-dark-48.png`, `-96`, `-192`; `sideline360-mark-on-light-48.png`, `-96`, `-192`. Unsuffixed lockup copies if Metro needs them.
- **Screens:** `(auth)/sign-in.tsx`, `create-account.tsx`, `code.tsx`; `SignUpTop.tsx` on `kids/sign-up`. New `SignInBrandHeader`, `BrandLockup`, `BrandMark` in `Onboarding.tsx`. `RegistrationThemeProvider` on the sign-up route. `app.config.ts` allows Dark. Account holds the Light/Dark choice, saved on the phone.
- **Shared:** `Button.tsx` reads pressed and disabled colours from the theme when those tokens exist, else today’s look. Other users: every screen with a `Button`.
- **Reuse:** `Screen`, `Text`, `Heading`, `TextField`, `Button`, `SwitchRow`, `OnboardingThemeProvider`.
- **Not connected yet:** live club branding. Without a club, Sideline colours.

## Tests

- Production build (`APP_VARIANT` unset or `prod`) does not bundle or apply `example-workspace-branding.json`.
- Dev and `e2e` builds may apply the fixture. No screen shows TODO.

## Decided (BM decision, 2026-12-29)

1. The Light/Dark choice lives in Account and is saved on the phone. Light is the default (brand rule). UX can move where the control sits.
2. Create account and the email-code screen use the sign-in colours.
3. The sample branding fixture (`example-workspace-branding.json`) is for dev and test builds only, never production, and shows no TODO text.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [ ] Brief only. No app code until Juder approves.
- [x] Open questions replaced with BM decisions, 2026-12-29.

### Changed after approval

### Deferred

- Live club branding fetch waits for card #35.
