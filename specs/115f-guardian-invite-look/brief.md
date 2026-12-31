# 115f — The child's guardian invitation page in the new look

**Lane:** quick

Board card #15, sixth slice. Look only: nothing that is read, saved, checked or sent changes, including who
may accept an invitation, so this stays on the quick lane.

## What and why

The page a person lands on from an emailed guardian invitation is still in the old look: plain page, no
bar, old buttons. It opens as a pop-up page with a Close button, which the setup look did not cover. It
moves to the look chosen in `specs/115f-guardian-invite-look/mockup.html` (option A): navy bar with the
white logo in the middle, the message in a white card, buttons under it. The club or league invitation
page (115g) will follow the same pattern.

## Done when

- A1. Every state of the page has the navy bar with the white logo in the middle and no Back.
- A2. **The invitation:** the X sits at the right end of the navy bar (white, at least 44 points). The
  sentence ("Maria invited you to be Leo's grandparent.") is a capitals heading in a white card with the
  "When you accept…" line under it. Accept, then Decline, sit under the card.
- A3. **Wrong address, no email, already a guardian, invalid, your own invite:** capitals heading and its
  explanation in a white card; today's buttons under it. No X in the bar: these keep their full "Close"
  button, as today.
- A4. "Couldn't load" and a failed Accept or Decline show under the same bar in the new colours, with Try
  again only where it shows today.
- A5. Every word, message, check, button order, test id, what each button does and where focus lands is
  today's.
- A6. At 2× text on a 320-wide phone nothing is cut off and no word breaks in the middle. The heading uses
  the smaller existing capitals size for this reason.

## Out of scope

- The club or league invitation page (`admin-invite/accept.tsx`): 115g. Card #15 is not finished until
  then.
- A Close on the loading and "couldn't load" views. They have none today; adding one is new behaviour and
  would be its own card.
- How the page opens and closes (still a pop-up page; closing and declining still end on Family).
- Any new colour or size value. If one turns out to be missing I stop and ask.

## What changes

- **Data / API:** none.
- **Screens:** `apps/mobile/src/app/invite/accept.tsx` only: wrapped in the new-look theme
  (`HomeThemeProvider`), cards from `useHomeCardStyles`, layout as above. The logic above each `return` is
  not touched.
- **Shared pieces:** `SetupHeader` in `apps/mobile/src/ui/Onboarding.tsx` gains an optional Close (an X at
  the right; nothing changes for pages that don't ask for it). 115g reuses it.
- **Docs:** one line added to `docs/design.md` under Patterns: "**Pop-up pages:** the setup bar with a
  white X at the right when the page can simply be closed; the message in one white card, buttons under
  it."
- **Tests:** the existing tests for this page (`accept-invite`, `accept-025-views`, `accept-025-stack`,
  `accept-025-wording`) keep passing; any that pinned a layout is loosened and listed. None added: no
  logic changes.

## Notes

- A6 is checked by reading the layout and by the screen tests only: no simulator this session. The
  wrap-up lists the phone flows `scripts/verify --e2e-plan` names, for the owner's Mac.
- To check on a phone: the bar on iPhone's pop-up page (which does not reach the top of the screen)
  against Android's full-screen one.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] `SetupHeader` takes an optional `close` (white X at the right, logo stays centred)
- [x] `invite/accept.tsx`: new-look theme, bar, message card, capitals heading; the invitation's X moved into the bar
- [x] "Pop-up pages" line in `docs/design.md`; mockup saved without its built-in fonts (1.4 MB to 23 KB)
- [x] `scripts/verify --quick` (pgTAP skipped: local DB two migrations behind); the page's 4 test files pass unchanged (148 tests). `--e2e-plan`: no integration tests; every phone test on iPhone 15, light and dark (shared file `Onboarding.tsx` changed). No test added, none loosened.
- [x] `/code-review` (low): no findings, nothing to fix
- [ ] Phone flows the plan names (owner's Mac)

### Changed after approval

### Deferred
