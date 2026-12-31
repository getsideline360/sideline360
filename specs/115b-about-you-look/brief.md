# 115b — "About you" page in the new look

**Lane:** quick

Board card #15, second slice. Look only: nothing that is read, saved, checked or sent changes, and the age
question works as today, so this stays on the quick lane.

## What and why

"About you" is the page every new adult sees right after entering their code. It is still in the old look:
plain page, no bar, boxes straight on the background. It moves to the look chosen in
`specs/115b-about-you-look/mockup.html`: navy bar with the white logo, capitals heading, the details in one
white card and the age question in another, and a quiet "Sign out" under Continue.

## Done when

- A1. A navy bar with the white Sideline360 logo in the middle sits on top. It has no Back; the swipe and the
  Android back button stay held, as today.
- A2. "ABOUT YOU" is a capitals heading, with today's sentence under it.
- A3. First name and Last name sit side by side in one white card, Phone number under them. At large text, or
  where they would not fit, the two names stack.
- A4. "Are you 18 or older?" and its two choices are in a second white card, as plain rows (no box in a box).
  Neither is chosen for the person. The "Choose one…" message shows inside that card.
- A5. People who hid their email with Apple see the notice and "Sign in with your email" in a white card above
  the details. Nobody else sees it.
- A6. "Sign out" is a quiet blue link under Continue, at least 44 points high, still read as a button.
- A7. Every word, message, check, order, test id and where focus lands is today's. Offline still shows
  "You're offline…" with Try again; Continue still shows its spinner.
- A8. At 2× text on a 320-wide phone nothing is cut off.

## Out of scope

- The rest of card #15: create account, enter the code, and the pages after this one (what brings you here,
  Face ID, alerts). They keep today's look until their own slice.
- The under-18 page.
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/app/(onboarding)/profile.tsx` only: wrapped in the new-look theme
  (`HomeThemeProvider`), cards from `useHomeCardStyles`, layout as above. The logic above the `return` is not
  touched.
- **Shared pieces:** a new `SetupHeader` (navy bar, centred white logo, no Back) in
  `apps/mobile/src/ui/Onboarding.tsx`, built from values that exist (`navy`, the bar heights, `headerLogo`).
  The other setup pages can use it in their slices. Nothing existing in that file changes.
- **Docs:** the "Setup pages" line already added to `docs/design.md` by the design step goes in with this.
- **Tests:** existing `profile-setup`, `profile-prefill` and `terms-acceptance` tests must pass unchanged.
  None added: no logic changes.

## Notes

- Branched off `main`. 115a (the sign-in emblem) is not merged yet and also adds to `Onboarding.tsx`; whichever
  merges second may need a two-minute merge fix.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `SetupHeader` in `Onboarding.tsx`
- [x] `profile.tsx` layout: bar, capitals heading, cards, quiet Sign out, names stack at large text
- [x] `scripts/verify --quick` (pgTAP skipped: local DB one migration behind); the page's 4 screen test files pass unchanged; `--e2e-plan`: no integration tests, every phone test on iPhone 15 (shared file changed). No test added, none loosened.
- [x] `/code-review` (low): no findings, nothing to fix
- [ ] Phone flows the plan names (owner's Mac)

### Changed after approval

### Deferred
