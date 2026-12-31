# 115d — Create account and enter the code in the new look

**Lane:** quick

Board card #15, fourth and last slice. No picture: the two pages follow the look chosen for About you
(`specs/115b-about-you-look/mockup.html`, the "Setup pages" line in `docs/design.md`). The sign-in picture in
`.leanflow/state/design/sign-in` only shows these two pages as they are today. Look only: nothing that is
read, saved, checked or sent changes, so this stays on the quick lane.

## What and why

Create account and enter the code already have most of the new look: the navy bar with the white logo, the
capitals headings, the muted grey explanations, the blue main button, the step strip and the six code boxes.
What is left is small. The navy bar stops short of the top of the phone, the boxes on create account sit
straight on the page, not in a white card, and both pages still use the sign-in colours and sizes where
About you uses the app's.

## Done when

- A1. On both pages the navy runs to the top of the phone, behind the clock, and the clock is white, as on
  About you. The bar keeps Back, its title and the logo.
- A2. Both pages use the same page colour, text colours, heading size, box outline and button shape as
  About you.
- A3. **Create account:** First Name and Last Name sit side by side in one white card with Email and Mobile
  Phone under them. At large text, or where they would not fit, the two names stack. The alerts switch
  keeps its own card, now the same white card. The terms tick stays on the page under the cards.
- A4. **Enter the code:** the "Verifying keeps your family's…" note is in the same white card. The six
  boxes stay on the page: they are already white boxes, and a card round them would be a box in a box.
- A5. Every word, message, check, order, test id, what each button and link does and where focus lands is
  today's.
- A6. At 2× text on a 320-wide phone nothing is cut off on either page.

## Out of scope

- The sign-in page (done in 115a) and the under-18 page.
- `SetupHeader`: not used, because it has no Back and both pages need Back. `SetupQuietButton`: not used,
  because neither page has a way out under its main button ("Resend code" and "Change it" are links in
  the page, and stay as they are).
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/app/(auth)/create-account.tsx` and `code.tsx`: wrapped in the new-look
  theme (`HomeThemeProvider`) in place of `OnboardingThemeProvider`, `topColor` navy on the `Screen`, cards
  from `useHomeCardStyles`. The logic above each `return` is not touched.
- **Shared pieces:** `AuthHeader` in `apps/mobile/src/ui/Onboarding.tsx` sets the white clock, as
  `SetupHeader` does. Only these two pages use it.
- **Tests:** the existing `create-account` and `code` screen tests keep passing; any that pinned a layout
  is loosened and listed. None added: no logic changes.

## Notes

- Sign-in keeps the sign-in theme, so its page is a shade different from these two after this. The same is
  already true between sign-in and About you.
- Card #34 (brief 134, pull request #66, not approved, no code yet) plans to restyle the same two files
  with "the sign-in colours" and a dark mode. Whichever is built second has to fit the first.
- A6 is checked by reading the layout and by the screen tests only: no simulator this session.

## Open questions

- Card #34 says these two pages should use the sign-in colours; this slice moves them to the app's
  (About you's). Go ahead as written (my recommendation: it is what card #15 asks, and #34 has no code
  yet), or leave the colours alone and do only A1, A3's cards and A4?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `AuthHeader` white clock; both pages: new-look theme, navy to the top
- [x] Create account: fields card, names stack at large text, alerts card
- [x] Enter the code: note card; heading at the About you size
- [x] `scripts/verify --quick` (pgTAP skipped: local DB two migrations behind); `create-account`, `code` and `sign-in` screen tests pass unchanged; `--e2e-plan`: no integration tests, every phone test on iPhone 15, light and dark (shared file changed). No test added, none loosened.
- [x] `/code-review` (low): no findings, nothing to fix
- [ ] Phone flows the plan names (the overnight simulator run / owner's Mac)

### Changed after approval

### Deferred
