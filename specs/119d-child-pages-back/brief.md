# 119d — A Back button on pages opened from a child's sheet

**Lane:** quick

Board card #19 (Redesign family and child pages). Fixes release blocker 70, found by `specs/147b-rerun-phone-flows`.

## What and why

Since 119b a child's page is a sheet over Family. Any page opened from that sheet (Guardians, More options, and
so on) comes up as a card with an empty navy band on top: no Back button and no tab bar. Swiping the card down is
the only way out, and nothing on screen says so. 119b left this as "needs a device"; the simulator run on
2026-12-31 showed it on both phones. The owner's choice the same day: these pages get a Back button.

## Done when

- A1. Every page opened from a child's sheet shows a white Back button in its navy band: Edit, All details,
  Guardians, Invite a guardian, More options, Activity, Pay, Waivers, the team schedule, and Sign-up and Find a
  club when opened from the sheet.
- A2. Back returns to where the page was opened from: the child's sheet, or More options for Activity.
- A3. The button is named "Back" for screen readers, as everywhere else, and is at least 44 points.
- A4. A page opened another way (from Family's list, or from a link) keeps the Back it has today; no page shows
  two.
- A5. These phone flows pass on the iPhone 15: `nav-018-01`, `nav-03`, `nav-04`, `us3-03`, `reg-009-us3`; and
  `a11y-01-tour` and `fees-013-a11y` in dark and at the largest text.

## Out of scope

- Moving these pages inside the sheet itself, so the sheet's own content changes in place. That means a second
  set of routes inside the sheet: a larger change, and 119b's layout notes that switching how a pushed page is
  presented has crashed the app before.
- A title in the band. `docs/design.md`: the navy bar has Back and no title; the page's own heading says where
  you are.
- A Close button on these pages; the tab bar on them; the Withdraw and Leave confirms.
- Android's look for the same pages (card #28).

## What changes

- **Data / API:** none.
- **Screens:** the pages listed in A1 gain the Back button that Account and Activity already use in their navy
  bar (`features/home/BackToHome.tsx`: the `back` icon button, white). One shared helper decides when to show it:
  when a child's sheet is under the page.

## Open questions

1. You said "we can bring them up in the same card". This brief keeps the page as a card over the child's sheet,
   as it opens today, and adds Back. Truly changing the sheet's content in place is the larger change above. OK
   to do the small one now?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Shared helper (`useBackFromChildSheet` or similar, beside `navyHeaderOptions` users) + its test: shows when a
      child's sheet is under the page, not otherwise
- [x] Apply to the A1 pages
- [x] `scripts/verify --quick` passes (pgTAP skipped: flow data in the local DB)
- [x] Phone flows in A5, 2026-12-31, each alone, no retry:
      iPhone 15 light: `nav-018-01`, `nav-04`, `reg-009-us3`, `us3-03` pass; `nav-03` FAILS (below).
      `a11y-01-tour`: passes in dark (second try; the first stopped during sign-in with no failed step) and at the
      largest text on the SE. `fees-013-a11y`: passes in dark; FAILS at the largest text in the admin part
      (`_lib/open-org-page`, scrolling to `admin-link-seasons`), before any child page: the same kind as 147b's
      deferred largest-text tours.
- [x] Looked at on the simulator: Sam's Guardians over the sheet shows the white Back arrow in the navy band (dark,
      iPhone 15).
- [x] One review (`/code-review low` on the working tree): no findings
- [ ] Release blocker 70: mark done (the row is on branch `147b-rerun-phone-flows` until PR 102 merges)

### Found on the way

- First build never showed the button: on a page's first render the stack still ends at the sheet. The helper now
  reads the stack once the page has opened and each time it comes to the front.
- 119b's flows assumed a page over the sheet keeps the tab bar. It doesn't. `nav-03`, `nav-04`, `us3-03` and
  `a11y-01-tour` now leave with Back and Done; `nav-03` and `nav-04` do their tab re-press and tab switch from
  Family's Guardians page, which is pushed with the tab bar showing. `nav-04` seeds 10 more children so that page
  scrolls.
- **`nav-03` fails for another reason, parked for the owner:** with its 13 children, Family shows "Too many tries.
  Wait a few minutes." in two cards after the flow has come back to Family a few times, and the child rows are
  gone. The server's rate limit answered 429 to Family's reads. Not touched: a limit is an access rule. Reproduce:
  `scripts/verify --flows nav-03-child-back`.

### Changed after approval

- Also hooked, beyond A1's list: Add a child, a club's page and a league's page, which can be reached from the sheet
  through Sign-up and Find. Sign-up itself draws its own Back and was left alone.
- Flow files changed (A5 said only that they pass).

### Deferred

- `nav-03` (rate limit above) and `fees-013-a11y` at the largest text.
