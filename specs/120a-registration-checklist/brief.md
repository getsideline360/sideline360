# 120a — Registration as a checklist

**Lane:** quick
<!-- No risky area: the same data goes to the same API calls; nothing new is collected, shared or charged. -->

**Card:** #20. Mockup: `.leanflow/state/design/registration/chosen.html` (git-ignored).

## What and why

Today a parent signs a child up through four or five fixed steps in a row (`SignUpFlow.tsx`). This
brief turns that into one list of things to do, with a page behind each row, as in the chosen
mockup. The parent sees everything that is left, and can do the middle rows in any order. It is
for one child at a time and uses only what the app already stores and sends.

## Done when

- A1. A registration link opens the list: Program, Contacts, Athlete details, Papers to sign, and
  the last row. A season with no papers has no Papers row. The count ("2 of 5 done") matches.
- A2. Only Program opens at first. Once a child, grade and division are chosen, the middle rows
  open in any order. The last row opens only when every row above is done. A locked row says why
  and does nothing when tapped.
- A3. Each row shows its state: done with a one-line summary, or what is missing, in amber with an
  icon and words. Needed, as today: grade and division, the first emergency contact, home address,
  a health answer, and every paper signed or answered. Doctor, school, sizes and a second contact
  never hold a row back.
- A4. Every page has Back and "Done". Both return to the list and keep what was typed. "Done" with
  a needed answer missing stays on the page and says which. Contacts and Athlete details save to
  the child on "Done", with the same call today's "Continue" uses.
- A5. The button under the list opens the first row that isn't done.
- A6. The last page shows what the club will see (wording unchanged) and the fee, then registers
  with the same request as today. Afterwards the child's page opens, with today's pay step over it
  when a fee is owed and the club takes cards.
- A7. When the club refuses a sign-up (division filled, a paper changed, details changed by
  someone else), the parent returns to the list, that row says what changed, and the last row
  locks again. Other answers stay.
- A8. Exit, and Back from the list, ask "Leave registration?" only when there are answers to lose.
- A9. A full division with a waitlist still opens today's join page from Program. Closed,
  not-yet-open and unknown links read as today.
- A10. Nothing is cut off at 2× text on a 320-wide phone; locked rows read their reason aloud.

## Out of scope

- Keeping answers after leaving (a later full-lane brief; needs server work).
- The new look inside the pages: size tiles, slide-open cards, the "Jump to" banner, the new paper
  rows (120b). Pages keep today's fields and controls.
- Choosing "Pay now" or "Pay later" on the last page, and the "is registered" page (120c: money).
- Notifications and text-message switches, uploads, discount codes, registering two children at once.

## What changes

- **Data:** none.
- **API:** none.
- **Screens:** `SignUpFlow.tsx` becomes the list plus its pages. Today's details step splits in
  two: Contacts (`contact_1`, `contact_2`, second guardian) and Athlete details (the rest, and the
  season's questions). `SignUpTop`'s step bar goes; `useLeaveSignUp` loses step-back. New shared
  piece: the checklist row. Sign-up tests and the `reg-009`, `fees-013`, `home-016` phone flows
  follow the new order.

## Open questions

Answered by the owner, 2027-01-01: the last row is "Pay" when a fee is owed and the club takes
cards, otherwise "Register"; its button keeps today's "Sign Mason up". The split into 120a (the
list), 120b (look of the pages) and 120c (pay choice on the last page) stands.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief approved by the owner, 2027-01-01
- [x] Row states and locks as a tested model (which rows exist, done, missing, locked, next)
- [x] The list screen and the checklist row; pages with Back and "Done"
- [x] Details split into Contacts and Athlete details, each saving on "Done"
- [x] Refusals return to the list and mark the row; leave guard without step-back
- [x] Component tests reworked; phone flows `reg-009`, `fees-013`, `home-016` follow the new order
- [x] `scripts/verify --quick` green (pgTAP skipped: no server change). Phone flows `reg-009`, `fees-013`, `home-016` on iPhone 15 light: 10 of 10 passed; the two full sign-up flows passed again after the review fixes. Not run: the rest of the phone flows the plan asks for (shared `src/ui` changed), dark mode, the SE, largest text, the full `scripts/verify`.
- [x] One review (2027-01-01): four findings, all fixed, with two new tests
  - A double tap on the list's button could mark Contacts or Athlete details done unseen: every page's "Done" now has the double-tap guard.
  - After a refused sign-up the screen reader landed on the locked last row: focus now goes to the row that says why.
  - "The club no longer asks for papers" stuck for every child: now per child, and only while no papers are asked.
  - A link that closed while Program was open with no child chosen still showed Program: the list now says it closed.
  - The older double-tap test sets its guard after the details pages, since those are guarded too.

### Changed after approval

- The whole sign-up now uses the app's new look (`HomeThemeProvider`), so the list matches the mockup.
- New: a lock icon, and the checklist row in `src/ui/ChecklistRow.tsx`. No new tokens.
- Contacts and Athlete details count as done only after "Done" on that page, even when everything is already on file.
- The season fee card, the "paid outside the app" line and the divisions are on the Program page; the list's bar shows the amount.
- "Same as …" is on both details pages and fills only that page's items.
- A save refused on "Done" (someone else changed it) stays on that page, as today's details step did. Only a refused sign-up or waitlist join returns to the list.
- Already registered, closed and removed-division refusals stay on the last page, as today. Papers removed by the club also says so there.

### Deferred
