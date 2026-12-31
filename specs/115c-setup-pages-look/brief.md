# 115c — The setup pages after "About you" in the new look

**Lane:** quick

Board card #15, third slice. No picture: the four pages follow the look chosen for About you
(`specs/115b-about-you-look/mockup.html`, the "Setup pages" line in `docs/design.md`). Look only: nothing that
is read, saved, checked, asked of the phone or recorded changes, including the yes or no to alerts, so this
stays on the quick lane.

## What and why

A new adult now goes from the new-look "About you" straight into four old-look pages: "What brings you here?",
"Start a league or club", the Face ID offer and the alerts question. They move to the same look, so first
sign-in reads as one thing from start to finish.

## Done when

- A1. All four pages have the navy bar with the white logo and no Back, and a capitals heading. The swipe and
  the Android back button stay held, as today.
- A2. **What brings you here?** The two answers stay two large outlined buttons of equal weight; one tap
  answers.
- A3. **Start a league or club (first sign-in):** the two choices and the name box share one white card, the
  choices as plain rows, exactly as the same form looks from Account. The "You can set things up right
  away…" line, any error and Create sit below it.
- A4. **Face ID offer and alerts:** today's explanation sits under the heading in the muted grey About you
  uses; the "That didn't work…" and "We couldn't turn on notifications…" messages show where they do today.
- A5. "Not now" on Start, Face ID and alerts is a quiet blue link under the main button, like "Sign out" on
  About you: at least 44 points high, still read as a button. Where alerts has only "Continue" (a build
  without notifications), it stays a full button.
- A6. Every word, message, order, test id, what each button does and where focus lands is today's.
- A7. At 2× text on a 320-wide phone nothing is cut off on any of the four.

## Out of scope

- The rest of card #15: create account and enter the code.
- The under-18 page, and the alerts questions coaches and admins see later (a different page).
- "Start a league or club" from Account: already done (124b), not touched.
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/app/(onboarding)/intent.tsx`, `biometric-offer.tsx`, `notifications.tsx`,
  and `apps/mobile/src/features/start/StartScreen.tsx` (its first-sign-in branch). Each is wrapped in the
  new-look theme and uses `SetupHeader`; the logic above each `return` is not touched.
- **Shared pieces:** the quiet link under the main button is lifted out of `profile.tsx` into one small
  piece in `apps/mobile/src/ui/Onboarding.tsx`, so all five pages share it. About you looks the same.
- **Tests:** the existing screen tests for these pages (`start-onboarding`, `start-screen`,
  `biometric-offer`, `notifications-prompt`, `alerts-route`, `alerts-choice`, `profile-setup`) keep passing;
  any that pinned a layout is loosened and listed. None added: no logic changes.

## Open questions

- "Not now" as a quiet link (my recommendation, it matches "Sign out" and makes the main button clear), or
  keep it an outlined button? On the alerts page a quiet "Not now" makes saying no less prominent than
  saying yes; if you would rather keep yes and no equal there, I keep the outlined button on that page only.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `SetupQuietButton` in `Onboarding.tsx`; About you uses it
- [x] intent, Face ID offer, alerts, first-sign-in Start: bar, capitals heading, muted explanation, white card, quiet "Not now"
- [x] `scripts/verify --quick` (pgTAP skipped: local DB two migrations behind); the pages' 10 screen test files pass unchanged; `--e2e-plan`: no integration tests, every phone test on iPhone 15 (shared file changed). No test added, none loosened.
- [x] `/code-review` (low): no findings, nothing to fix
- [ ] Phone flows the plan names (owner's Mac)

### Changed after approval

- 2026-12-31: the open question was approved without an answer, so "Not now" is the quiet link on all three pages (the recommendation), alerts included.

### Deferred
