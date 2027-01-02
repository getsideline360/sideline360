# 134 — Sign-in and registration use the shared colours

**Lane:** quick

## What and why

Sign-in and season sign-up pick up design tokens 1.5.0, including Light, Dark, and each club’s accent colours. The rest of the app keeps today’s look. Card #34. The owner approved this work on 2026-12-29. The CTO approves this brief before any feature code. The private board could not be reached, so `scripts/board start` was skipped (`docs/board.md` step 6). Design Sets 31/32 rev 1.4.1 are the build reference. Screen text this brief cites did not change.

Today `packages/theme` on `main` is light only. Sign-in draws `BrandLogo` from `sideline360-logo.png`. `SignUpTop` has no mark. The build sets `userInterfaceStyle: "light"`. Tokens 1.5.0 already live once, on PR #62 (`144-web-shared`): `packages/theme/tokens-1.5/` and `buildOrgTheme()` exported from `@sm/theme`.

## Done when

- A1. `packages/theme` still exports `light`. Sign-in and sign-up consume tokens 1.5.0 and `buildOrgTheme()` from `@sm/theme` as shipped by #62. This brief adds no second `theme.ts`, `tokens.json`, or `tokens.css`.
- A2. Sign-in, create account, the email-code screen, and season sign-up follow the user’s Light or Dark choice. Light is the default. Club colours change buttons, links, and branded headers only. Backgrounds stay the base theme. Focus rings stay `#0084FF`.
- A3. Logos are the approved PNG files at @2x and @3x. No `react-native-svg` for logos. Sign-in shows `sideline360-lockup-on-dark` on a dark navy top. Sign-up shows the mark at 44×44 pt.
- A4. Pressed and disabled buttons on those screens use solid token colours.
- A5. Screens that still read `light` keep working. Testers never see the word TODO.
- A6. A production build excludes the sample branding fixture. Dev and test builds may use it, with no TODO text.
- A7. Contrast is checked in Dark as well as Light (rule XI).

## Out of scope

- Restyling Home, Chat, Family, or admin. Home’s emblem stays 31 pt. Account stays light until a later card.
- Sign-in logic, sessions, and children’s records.
- Fetching live club branding (`GET /v1/public/orgs/:slug/branding` is card #35).
- JetBrains Mono.
- Copying tokens 1.5.0 into a second tree.

## What changes

- **Depends on:** PR #62 (`144-web-shared`), the single source for tokens 1.5.0.
- **Theme:** keep `light`, `onboardingTheme`, `homeTheme`, `withAccent`. Consume `packages/theme/tokens-1.5/` and `buildOrgTheme()` from `@sm/theme`. Widen `Theme.name` to `"light" | "dark"` only as needed for the mobile controls. Club themes use `buildOrgTheme()`, not `withAccent`.
- **Mobile mapper:** `packages/theme/src/pilot.ts` may stay only as a mapper from #62’s `buildOrgTheme()` / `getTokenTheme()` onto the `Theme` shape the controls already read. It must not copy token values or invent a dark palette.
- **Fixture:** `example-workspace-branding.json` may stay only as sample club branding input for dev and test. Derived colours come from `buildOrgTheme()`, not from a stored derived block treated as tokens. #62 does not currently ship this file.
- **Images** in `apps/mobile/assets/images/logos/`: PNG exports at @2x and @3x. #62 ships SVG logos; mobile still needs the PNG files. `sideline360-lockup-on-dark.png`, `@2x`, `@3x`; `sideline360-lockup-on-light.png`, `@2x`, `@3x`; `sideline360-mark-on-dark-48.png`, `-96`, `-192`; `sideline360-mark-on-light-48.png`, `-96`, `-192`. Unsuffixed lockup copies if Metro needs them.
- **Screens:** `(auth)/sign-in.tsx`, `create-account.tsx`, `code.tsx`; `SignUpTop.tsx` on `kids/sign-up`. New `SignInBrandHeader`, `BrandLockup`, `BrandMark` in `Onboarding.tsx`. `RegistrationThemeProvider` on the sign-up route. `app.config.ts` allows Dark. Account holds the Light/Dark choice, saved on the phone.
- **Shared:** `Button.tsx` reads pressed and disabled colours from the theme when those tokens exist, else today’s look. Other users: every screen with a `Button`.
- **Reuse:** `Screen`, `Text`, `Heading`, `TextField`, `Button`, `SwitchRow`, `OnboardingThemeProvider`.
- **Not connected yet:** live club branding. Without a club, Sideline colours.

## Ordering

This brief can merge before #62 because it is docs only. Implementation must start from #62’s branch or wait until #62 merges. Its code must never merge before #62.

## Tests

- Production build (`APP_VARIANT` unset or `prod`) does not bundle or apply the sample branding fixture.
- Dev and `e2e` builds may apply the fixture. No screen shows TODO.
- Contrast pairs hold in Dark as well as Light.
- After `Button.tsx` changes, one screen outside this brief still looks and works as before.

## Wrap-up notes

- With Dark chosen, only sign-in and sign-up turn dark. Account, where the choice is made, stays light until a later card, so testers should expect that.
- `Button.tsx` is shared, so check one screen outside this brief to confirm nothing moved.
- Check contrast in Dark as well as Light (rule XI).

## Decided (BM decision, 2026-12-29)

1. The Light/Dark choice lives in Account and is saved on the phone. Light is the default (brand rule). UX can move where the control sits.
2. Create account and the email-code screen use the sign-in colours.
3. The sample branding fixture is for dev and test builds only, never production, and shows no TODO text.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [ ] Brief only. No app code until the CTO approves.
- [x] Open questions replaced with BM decisions, 2026-12-29.
- [x] Review pass: consume #62’s tokens; no duplicate token files.

### Changed after approval

### Deferred

- Live club branding fetch waits for card #35.
- Implementation waits for #62.
