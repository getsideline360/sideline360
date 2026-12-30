# 119c — The child's remaining pages in the new look

**Lane:** quick

Board card #19, third slice. Picture: `.leanflow/state/design/child-details-guardian-sheets/chosen.html`, option A
(git-ignored, 1.4 MB, not copied). Look only: no read, write, rule, permission or message changes, so this stays
on the quick lane, as 119a did.

## What and why

Seven pages reached from a child are still in the old look: All details, the Remove and Make managing confirms,
Edit child, More options, Activity and Signed waivers. They move to the look of Family and "Mason's guardians":
navy bar with Back and no title, capitals heading, white cards on the pale page.

## Done when

- A1. **All details** (as drawn): items grouped in four cards (address; the two emergency contacts; health, doctor
  and insurance; school), buttons under each item, the item being changed tinted with a blue edge. Save floats at
  the bottom, the tab bar is hidden; at the largest text sizes Save moves to the end of the page.
- A2. "Changed since you looked" is an amber box with an icon (red text today). The court-order, "will see this
  address", "Saved now" and "Will be removed when you save" lines gain an icon.
- A3. **Remove** and **Make managing** (as drawn): a short sheet over the page they were opened from, with a round
  close button. Close, a tap outside and a drag down do what Cancel does. Errors, offline and "no longer on the
  list" show in the sheet.
- A4. **Edit child, More options, Activity, Signed waivers** (not drawn): the same bar, heading and white cards.
  Edit child's Save floats like All details'. More options is one card: Activity, each season's Withdraw line,
  Leave as guardian. Activity is one card of rows.
- A5. Every word, button label, error message, rule and test id is today's. Where focus goes is today's.
- A6. At 2× text on a 320-wide phone nothing is cut off; every status has an icon and words, not colour alone.

## Out of scope

- The "Discard changes?", Withdraw and Leave confirms, the PDF viewer, and the club's view of signed waivers:
  unchanged.
- Any new colour or size token (amber and the tint already exist; if one is missing I stop and ask).

## What changes

- **Data / API:** none.
- **Screens:** `kids/[childId]/details`, `remove`, `hand-off`, `edit`, `more`, `activity`, `waivers`. In
  `kids/_layout.tsx`, `remove` and `hand-off` change from `modal` to `routeSheetOptions` (set from the start).
- **Also in this branch:** the two lines the design step added to `docs/design.md` (Confirms, Edit pages).
- **Tests:** existing screen and stack tests keep passing; any that pinned a top-bar title or layout is loosened
  and listed. New: closing either confirm by X or outside writes nothing and returns to the same page.

## Open questions

1. **Four pages have no picture** (A4). I'd build them from the parts already on Family and the guardians page,
   without a mockup round. OK?
2. **Withdraw and Leave confirms** sit on More options and stay old-style pop-ups here, though `docs/design.md`
   now says confirms are short sheets. I'd leave them for a later card. OK?
3. **Phone flows** need Xcode; this machine has none. Unproven until then: a sheet opened over a page that was
   itself opened from the child sheet. Will you run the flows on the Mac before merging?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Remove and Make managing: `features/guardians/GuardianConfirmSheet.tsx` (a `RouteSheet`), both routes use it;
      `kids/_layout.tsx` sets `routeSheetOptions`
- [x] All details: four grouped cards, tinted open item, icon lines, amber notice, Save in the screen footer
- [x] Edit child (Save in the footer), More options (one card; `WithdrawRows` and `LeaveAction` are its rows),
      Activity (`ActivityList` is one card), Signed waivers (`SignedPapers` draws the family's card; the club's is as before)
- [x] Tests: no existing test needed loosening. New in `remove-sheet` and `handoff-sheet`: X and the dimmed area
      send nothing and go back once
- [x] `scripts/verify --quick`
- [x] `/code-review` (three findings, all fixed), one fix round
      - A confirm sheet stays open while its request is on its way, and Confirm is off once the sheet is leaving
        (`RouteSheet` gained `canClose` and `onClosing`; its other users, the child and event sheets, are unchanged and
        their tests re-run).
      - With the keyboard up, Save on All details and Edit child sits at the end of the page, not behind the keyboard.
      - A failed save shows beside Save, in the footer.
- [ ] Phone flows (owner's Mac): none run here

### Changed after approval

- 2026-12-30: while Remove or Hand off is being sent, the sheet's X, the dimmed area and a drag do nothing (Cancel
  was already off), so a request can't finish on a closed sheet. From the review.
- 2026-12-30: Save floats only while the keyboard is down. From the review.

### Deferred

- Withdraw and Leave confirms as short sheets (`docs/design.md` "Confirms"): no card yet.
- On a device: a sheet over a page opened from the child sheet; the floating Save with the keyboard.
