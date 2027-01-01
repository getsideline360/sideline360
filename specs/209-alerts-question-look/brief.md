# 209 — The "Turn on alerts" question in the new look

**Lane:** quick

Board card #109. Look only: the words, the two answers, the consent record and its wording versions
(`push.staff_notices.v3`, `push.staff_notices.invite_org.v2`) are not touched, so who gets a push does not
change and this stays on the quick lane.

## What and why

The page that asks a coach or staff member whether to turn on alerts is still in the old look. After
accepting an invitation a coach sees the new look, this one old page, then the new look again. It moves to
the "Pop-up pages" pattern (`docs/design.md`; as built in 115g): navy bar with the white logo, the question
in one white card, the two buttons under it. Drawn in `mockup.html` beside this brief (chosen 2027-01-01).

## Done when

- A1. **After accepting an invitation, on the first Teams-tab open, and before Chat:** the question has the
  navy bar with the white logo in the middle, the strip behind the clock navy and the clock white. No X and
  no Back: the page needs an answer, as today.
- A2. The question ("Get alerts about your teams?" or "Want alerts about your staff role?") is a capitals
  heading in a white card, with its explanation under it in the same card.
- A3. "Turn on alerts", then "Not now" as an outlined button, under the card. A failed "Turn on alerts" shows today's message in
  the new colours, between the card and the buttons, and stays on the page.
- A4. Every word, test id, what each answer records and remembers on the phone, where each lands and where
  focus lands (the heading) is today's.
- A5. At 2× text on a 320-wide phone nothing is cut off. The heading uses the smaller capitals size, as in
  115g.
- A6. When another alerts question follows this one in Chat, the clock goes back to dark for it.

## Out of scope

- **The other two alerts questions in Chat** (the parent's and the club admin's). They keep the old look;
  each would be its own card.
- **A team page opened from a link before the question is answered** (rare). It keeps the bar with Back
  that the page has today, with the new card and buttons under it; no second navy bar is added.
- Any change to wording, so no new wording version.
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/features/coach/StaffNotificationsPrompt.tsx`: wrapped in
  `HomeThemeProvider`; the bar from `SetupHeader` wherever no bar is drawn above it (invitation, Teams
  first page, Chat); the card from `useHomeCardStyles`. `allow`, `later` and `markAnswered` are not
  touched. `ChatConsentGate.tsx`: the clock is set dark only for the two old-look questions.
  `admin-invite/accept.tsx`: only what is needed for the bar to sit right in the pop-up.
- **Tests:** the existing screen tests for this question keep passing; any that pinned a layout is loosened
  and listed. One small test added only if the clock rule (A6) ends up as branching logic.

## Notes

- A5 is checked by reading the layout and by the screen tests only: no simulator this session. The wrap-up
  lists the phone flows `scripts/verify --e2e-plan` names, for the owner's Mac.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `StaffNotificationsPrompt.tsx`: new-look theme, bar where none is above (`root`), card, capitals heading; sets the clock light while it shows and clears that when it leaves
- [x] `ChatConsentGate.tsx`: clock set dark only for the two old-look questions
- [x] `admin-invite/accept.tsx`: passes `root` so the question draws the bar in the pop-up
- [x] `scripts/verify --quick` (pgTAP skipped: local DB two migrations behind); the 8 screen test files that show the question pass unchanged (199 tests). `--e2e-plan`: no integration tests; 38 phone flows. No test added (the test navigation's `setOptions` does nothing, so a clock test would only pin how the code is written), none loosened.
- [x] `/code-review` (low): two findings. Real: leaving the question forced the clock dark, wrong for the "You joined" view that can follow it on the invite page; it now clears its setting instead. Not real: the chat gate always passes `root`. Quick check and the 3 affected test files re-run.
- [ ] Phone flows the plan names (owner's Mac)

### Changed after approval

### Deferred
