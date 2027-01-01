# 115g — The club or league invitation page in the new look

**Lane:** quick

Board card #15, seventh slice. Look only: nothing that is read, saved, checked or sent changes, including who
may accept an invitation, so this stays on the quick lane.

## What and why

The page a person lands on from an emailed invitation to help run a club, team or league is the last
invitation page in the old look: plain page, no bar, old buttons. It moves to the "Pop-up pages" pattern
set in 115f (`docs/design.md`; drawn in `specs/115f-guardian-invite-look/mockup.html`): navy bar with the
white logo, the message in one white card, buttons under it.

## Done when

- A1. Every state of the page has the navy bar with the white logo in the middle and no Back, except the
  alerts question (see Out of scope).
- A2. **The invitation (club and league):** the X sits at the right end of the navy bar. The sentence
  ("Maria invited you to join Eastside FC.") is a capitals heading in a white card; the role line
  ("Coach: head coach of …"), where it shows today, sits under it in the same card. Accept, then Decline,
  under the card.
- A3. **Wrong address, no email, already an admin, already on the team, invalid, your own invite, and
  "You joined …" after Accept:** capitals heading and its explanation in a white card; today's buttons
  (Close, Continue, Sign out and use another email) under it. No X in the bar.
- A4. "Couldn't load" and a failed Accept or Decline show under the same bar in the new colours, with Try
  again only where it shows today.
- A5. Every word, message, check, button order, test id, what each button does, where each lands and where
  focus lands is today's.
- A6. At 2× text on a 320-wide phone nothing is cut off. The heading uses the smaller capitals size, as in
  115f.

## Out of scope

- **The alerts question** shown right after a coach or staff member accepts ("Turn on alerts"). It is one
  shared piece also used on the Teams tab and in chat, so it keeps the old look here and moves in its own
  slice.
- A Close on the loading and "couldn't load" views (none today).
- How the page opens and closes, and where Accept, Decline and Close land.
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/app/admin-invite/accept.tsx` only: wrapped in `HomeThemeProvider`, the
  bar from `SetupHeader` (its `close` for the two invitation views, test id `admin-accept-close` as today),
  cards from `useHomeCardStyles`. The logic above each `return` is not touched.
- **Shared pieces / docs:** none; 115f added both.
- **Tests:** the existing tests that open this page keep passing; any that pinned a layout is loosened and
  listed. None added: no logic changes.

## Notes

- A6 is checked by reading the layout and by the screen tests only: no simulator this session. The wrap-up
  lists the phone flows `scripts/verify --e2e-plan` names, for the owner's Mac.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `admin-invite/accept.tsx`: new-look theme, bar, message card, capitals heading; the invitations' X moved into the bar
- [x] `scripts/verify --quick` (pgTAP skipped: local DB two migrations behind); the 11 test files that open this page pass unchanged (317 tests). `--e2e-plan`: no integration tests; 11 phone flows on iPhone 15 (admin area plus the core three). No test added, none loosened.
- [x] `/code-review` (low): no findings, nothing to fix
- [ ] Phone flows the plan names (owner's Mac)

### Changed after approval

### Deferred
