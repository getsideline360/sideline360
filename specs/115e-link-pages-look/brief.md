# 115e — The sign-in link, under-18 and opening pages in the new look

**Lane:** quick

Board card #15, fifth slice. No picture: the pages follow the look chosen for About you
(`specs/115b-about-you-look/mockup.html`, the "Setup pages" line in `docs/design.md`). Look only: nothing that
is read, saved, checked or sent changes, including when a sign-in link is used up, so this stays on the quick
lane.

## What and why

Card #15 also lists pages a person meets around sign-in that none of the earlier slices touched. I checked
all of them: every one is still in the old look (plain page, no bar, old colours). This slice does the three
small ones. The two invitation pages are bigger and open as a pop-up page with a Close button, which the
setup look has no answer for yet, so they get their own slices (below).

## Done when

- A1. **Sign-in link page** (after tapping the emailed link), in all five of its states (signing in, "Sign
  in with the link from your email?", "You're signed in as a different account", "Link didn't work",
  offline): navy bar with the white logo and no Back, navy to the top of the phone, capitals heading,
  About you's colours and sizes.
- A2. **Under-18 page:** the same bar and colours; the heading in capitals at the About you size.
- A3. **Opening page:** its "couldn't load" state and its offline page ("You're offline" with the way to
  saved emergency details and Try again) get the same bar and colours. Loading stays a blank moment, as
  today.
- A4. "Cancel" on the sign-in link page is a quiet blue link under the main button, like "Sign out" on
  About you: at least 44 points high, still read as a button. Every other button keeps its kind.
- A5. Every word, message, check, order, test id, what each button does and where focus lands is today's.
- A6. At 2× text on a 320-wide phone nothing is cut off.

## Out of scope

- The two invitation pages (a child's guardian invite, `invite/accept.tsx`; a club or league invite,
  `admin-invite/accept.tsx`): next slices, 115f and 115g. Card #15 is not finished until they are done.
- The emergency details page the offline page opens.
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/app/auth/confirm.tsx`, `apps/mobile/src/app/(auth)/under-18.tsx`,
  `apps/mobile/src/app/index.tsx` (its error state only) and
  `apps/mobile/src/features/emergency/OfflinePage.tsx`. Each is wrapped in the new-look theme and uses
  `SetupHeader`; "Cancel" uses `SetupQuietButton`. The logic above each `return` is not touched.
- **Shared pieces:** none changed.
- **Tests:** the existing tests for these pages (`magic-link-confirm`, `landing-015`, `session-offline`,
  `extra`) keep passing; any that pinned a layout is loosened and listed. None added: no logic changes.

## Notes

- A6 is checked by reading the layout and by the screen tests only: no simulator this session.
- `CLAUDE.md` says one brief per session, and this session already built 115d. Once this brief is
  approved, the build can run here or in a fresh session with `/leanflow:quick` on this branch.

## Open questions

- "Cancel" on the sign-in link page as a quiet link (my recommendation: it matches About you and the
  pages after it), or keep it an outlined button? That page exists to stop a link sent by someone else
  signing a person in by accident; a quiet "Cancel" makes "Continue" the more obvious choice.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Sign-in link page: theme, bar, capitals headings, quiet Cancel
- [x] Under-18 page; opening page's error state; offline page
- [x] `scripts/verify --quick` (pgTAP skipped: local DB two migrations behind); `magic-link-confirm`, `landing-015`, `profile-setup` and the emergency tests pass unchanged; `--e2e-plan`: no integration tests, every phone test on iPhone 15, light and dark (`app/index.tsx` counts as shared). No test added, none loosened.
- [x] `/code-review` (low): one finding, fixed (the emergency page kept the offline page's white clock)
- [ ] Phone flows the plan names (the overnight simulator run / owner's Mac)

### Changed after approval

- 2026-12-31: `EmergencyFrame.tsx` now asks for a dark clock. Review finding: opened over the offline page, it would have kept that page's white clock on a light page. Its look is otherwise untouched.

### Deferred
