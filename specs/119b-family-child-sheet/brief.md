# 119b — Family tab and child sheet in the new look

**Lane:** full — guardian controls (invite, remove, make managing) and Withdraw move to other pages, a new page
reads every child's guardians, Pay gets a second way in, and a child's health note gets a line on the sheet.

Board card #19, second of two slices. Picture: `.leanflow/state/design/family-child/chosen.html`, option A
(git-ignored, 1.4 MB, not copied). No database or API change: every read and write is one the app makes today.

## What and why

Family and the child's page are the last parent screens in the old look. Family becomes three parts: Your
children, Registrations & payments, Family & account. A child opens as a sheet over Family. Guardians get their
own page per child, as drawn.

## Done when

- A1. **Family:** club header as on Home, heading "Family". Each child is a row (mark, name, team or division
  under it); "Add a child" sits beside the section heading.
- A2. **Registrations & payments:** per season, each child's fee with today's fee sentence and "Pay $150" only
  when the app may take the payment today; then open sign-ups with "Sign up"; then "Find a club or league".
  Pay and Sign up open today's pages and come back to Family.
- A3. **Family & account:** Guardians, Notifications (on or off for this phone), Your profile. Notifications and
  Your profile open today's Account pages on the Home tab; Back from there lands on Home.
- A4. **Guardians row:** opens a new "Guardians" page, one card per child with that child's guardians and waiting
  invites; a card opens "Mason's guardians". With one child the row opens that page directly.
- A5. **"Mason's guardians"** (as drawn): the list, "Make … managing", "Remove …", a waiting invite as a grey
  clock with words, "Invite a guardian", greyed with today's reason at the limit. Who sees which button is as today.
- A6. **Child sheet:** name and close, switcher (no "+ Add"), then Team (team, season and coach, fee and Pay, next
  event), Player details (Edit, date of birth, "Goes by", jersey size when known, health note as "On file" or
  "None given" only, All details), Documents (signed waivers, View), More (Guardians, More options). Done stays
  in view and is blue only when no Pay button shows.
- A7. **Moved:** Withdraw (and "To withdraw, ask …") to More options. **Removed:** Schedule, Team chat and See
  schedule shortcuts; the "Registered" label and "registered by" line.
- A8. **Kept as today:** the sheet's load error, waitlist places and offers (in Team), the after-Register line,
  open sign-ups for the child, "Not signed up for a season yet", the "no longer an admin" notice, all error
  wording, offline behaviour, where focus goes.
- A9. Empty, loading, nothing-loaded and one-part-failed screens as drawn; a failed part never hides the rest.
- A10. At 2× text on a 320-wide phone nothing is cut off. Every status has an icon and words, not colour alone.

## Out of scope

- Anything tagged "needs data": family name, birth certificate, sports physical, jersey number, emergency
  contact row, receipts, payment plan (cards #2, #3). Tab bar (#52), role switch (#35, #37).
- New wording beyond "On file" / "None given" and the row labels drawn. Fee words stay today's ("Unpaid", not
  the picture's "Not paid yet").

## What changes

- **Data / API:** none.
- **Screens:** `kids/index` (rebuilt), `kids/[childId]/index` (becomes a route sheet), `kids/[childId]/more`
  (gains Withdraw), new `kids/[childId]/guardians` and `kids/guardians`.
- **Tests:** tests pinning removed parts (quick actions, See schedule, "+ Add", Guardians on the child page) are
  deleted or moved; phone flows that open a child or its guardians get new steps.

## Open questions

1. **Phone flows.** The full check needs Xcode; this machine has none. I can run everything else here. Will you
   run `scripts/verify` on the Mac before merging?
2. **Back from Account lands on Home** (A3), not Family. Fine for now, or should Account also open inside Family?

## Plan

**Approach.** Client only. Family reads `listChildren`, then per child `GET child` (guardians) and the child's
registrations (fees, team), plus `needs-you` (sign-ups): all existing reads, each child's failing on its own.
New-look parts come from Home (`HomeHeader`, `HomeSection`, `useHomeCardStyles`, `HomeThemeProvider`); no new
colour or size token (if one is needed, I stop and ask). Not built: a combined family endpoint (one read per
child is enough at family sizes; unmeasured), any cache of guardians beyond today's query keys.

**Interfaces (exact).**
- Routes: `/(tabs)/kids/guardians` (no params); `/(tabs)/kids/[childId]/guardians`. Both `navyHeaderOptions`.
  `[childId]/index` gets `routeSheetOptions` in `kids/_layout.tsx` and renders in `RouteSheet`; close, drag and
  Done are `router.back()`. `remove`, `hand-off`, `invite`, `edit`, `details`, `pay`, `waivers` routes unchanged.
- New files: `features/family/FamilyScreen.tsx`, `FamilyPayments.tsx`, `useFamilyReads.ts` (`useQueries` over
  `queryKeys.child(id)` / `childRegistrations(id)`), `features/guardians/GuardiansPage.tsx`,
  `GuardiansOverview.tsx`, `features/children/ChildSheet.tsx`, `SheetTeam.tsx`, `SheetDetails.tsx`,
  `features/push/usePhoneNotifications.ts` (the Account page's on/off check, moved; Account unchanged).
- `SeasonsCard`'s withdraw part becomes `features/registration/WithdrawRows.tsx`, used by `more.tsx`.
- Test ids kept where the element survives (`kids-title`, `kid-row-<id>`, `kids-add`, `kids-find`,
  `child-heading`, `child-edit`, `child-switch-<id>`, `child-season-pay-<regId>`, `guardian-*`, `invite-row-*`,
  `child-invite`, `child-details`, `child-more`). New: `family-pay-<regId>`, `family-signup-<seasonId>`,
  `family-guardians`, `family-notifications`, `family-profile`, `child-sheet`, `child-done`, `child-guardians`,
  `guardians-child-<id>`. `e2e/flows/TESTIDS.md` and `e2e/selection/areas.ts` updated.

**Rules.**
- I: no new read or write; nothing is decided in the app that the API decides (`can.*`, `fee.can.pay`).
- II: the sheet shows only whether a health note exists, never its text; address stays behind All details. No
  names in test ids or logs.
- IV, V: remove, hand over, invite, revoke, leave and withdraw run the same code; only the way in moves. Every
  guardian gets the same sheet. Invite is two taps from the child (sheet, Guardians, Invite).
- VIII: Pay opens today's `PayStep`; no card field added.
- XI: 2× text, labels, focus on open and on return; recorded screen-reader pass is the owner's, on a device.

**Unmeasured.** An event sheet opening over the child sheet (two route sheets stacked). `EventSheet` already
pushes a page from a sheet, but not sheet on sheet. Proven only by the phone flow `sched-011-us5-guardian`; if
it misbehaves I come back with the choice instead of working around it.

**Tests first (separate agent).**
1. Guardians page: a non-managing guardian sees no Remove, Make managing or Invite; a managing one sees none on
   their own row; a waiting invite opens only for the managing guardian; at the limit Invite is disabled.
2. Guardians overview, two children with different guardians: each card shows only its own; a child whose read
   fails shows Try again and no names.
3. Family payments, two children: Pay shows only with `fee.can.pay` and an amount, and opens the pay step with
   that child's and registration's ids; no fee, no line; a failed registrations read leaves the children listed.
4. Sheet: a stored health note's text is nowhere on the sheet; Done is primary only without a Pay button.
5. Stack (`test/stack-sim.ts`): after Remove and Make managing, back is the guardians page; Leave as guardian
   ends on Family with no sheet; Pay from Family returns to Family, from the sheet to the sheet; switching child
   adds no screen; the sheet opened from a notice or after Register closes to where it came from.
6. Withdraw from More options: asks first, refetches, as today.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Tests first (items 1–6), failing for the right reason: seven files under `apps/mobile/test/screens`
      (`family-payments`, `guardians-page`, `guardians-overview`, `guardians-stack`, `child-sheet`, `child-sheet-stack`,
      `child-sheet-withdraw`); kept out of the quick check by marked TEMP lines in `jest.config.js` and `tsconfig.json`
- [x] Lane A: Family screen, guardians overview, `usePhoneNotifications`
- [x] Lane B: child sheet, guardians page, Withdraw on More options
- [x] Old tests removed or moved, listed here (all under `apps/mobile/test`)
      - Deleted: `unit/child-soonest.test.ts` (the helper is gone); `nextTeamLine` / `whenParts` cases in
        `unit/scoreboard-wording.test.ts`.
      - Rewritten or moved: `child-next-card` (next-event row), `child-profile` (guardian cases to the guardians page),
        `child-seasons` (Withdraw now on More options), `child-seasons-team` (withdraw assertion dropped),
        `child-season-fee` (no pill or "Registered"), `fees-stack`, `schedule-stack` (stacks 9 and 16),
        `child-page-stack` and `leave` (hand-off opens the guardians page), `accept-invite` and `accept-025-stack`
        (`withAnchor`), `kids`, `loading-states`, `ui-blocks-gaps` (Family reads registrations).
      - Test helpers: `stack-sim.ts` and the router mock now carry `withAnchor`.
- [x] `scripts/verify --quick` (green, pgTAP skipped: local DB behind the branch, no DB change here); `--e2e-plan` asks
      for every integration test and every phone test on iPhone 15, light and dark: not run here (no Xcode)
- [x] `/code-review` (five findings) and security review (no must-fix; one should-fix, one note); one fix round
      - Fix: Account and Activity from Family open once in the Home tab (`features/home/openInHome.ts`, shared with Chat).
      - Fix: the sheet reads the details only when 10 minutes old; a save writes the sheet's entry
        (`queryKeys.childDetailsSheet`), so no read on focus, reopen or switching back.
      - Fix: with the registrations read failed, the sheet still shows the next event under the error.
      - Fix: Family's per-child reads refetch on app foreground only while Family is the screen in front, and on
        screen focus.
      - Not fixed, needs a device: pages pushed over the child sheet (Edit, All details, Guardians, More options, Pay,
        Waivers, Sign-up, Find) may present as modals on iPhone; and an event sheet over the child sheet.
- [ ] Full check (owner's Mac): 17 flow files edited, none run

### Changed after approval

- 2026-12-30: `usePhoneNotifications.ts` goes in `apps/mobile/src/push/`, not `features/push/`: that folder already
  exists and is already mapped to a test area.

- 2026-12-30: each sign-up on the sheet keeps the club, the coach wording and the division on its season line.
- 2026-12-30: accepting an invite opens the sheet with `withAnchor`, so Family is under it.
- 2026-12-30: "Leave as guardian" with several other guardians opens the child's guardians page (it used to go back).
- 2026-12-30: the sheet has no "See schedule" shortcut, so `sched-011-us5-guardian` no longer visits the team
  schedule page: it opens the next event over the sheet, then the game from the Schedule tab.
- 2026-12-30: Family's header ids are `family-bell`, `family-avatar`, `family-admin` (were `home-*`).

### Deferred

- The sheet reads the child's full details (health note text, address, doctor, insurance) to show jersey size and
  whether a health note exists. Nothing more is shown or stored, and the reader is the child's guardian. A smaller
  read needs an API change (rule II, minimization); no card yet.
