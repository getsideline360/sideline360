# 214 — Web admin portal: payment viewing (pilot)

**Lane:** full — money records and children's payment data.

**Card:** #117 (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 merged on `main`. Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

Club admins see which sign-ups are paid, open one payment, and record or undo a cash or cheque payment made to the club. No in-app card refunds: they wait on counsel. Scope comes from the approved web mockups and the test portal.

**Mockups:** Web Portal Review 06 Finances (rev 3.4): Transactions list and transaction drawer. Desktop Admin Finance 22 (screens 1 and 3). Test portal route `#/finance`.

## Done when

- A1. Finances & Payouts opens on a payments list for the chosen season, with summary counts (paid, unpaid, refunded), search and status filters.
- A2. A row opens the payment drawer with the player, division, status, fee and payment history.
- A3. Mark paid (cash or cheque, optional note) and Undo mark work when the API allows them (`can.markPaid`, `can.undoMark`), and errors are shown.
- A4. No refund control is shown.
- A5. Only Org Admins (`staff.manage`) reach the screen; other roles see "no access"; club B data never loads for a club A admin (138 rules 4 and 14).
- A6. Loading, empty, error and denied states are shown.

## Out of scope

Card refunds (counsel), Stripe connection on web, payouts, payout settings, reports, installments (102b), discounts (102d), exports, processing-fee settings.

## Portal rules (every PR)

- Match the approved mockups in layout, spacing, type and component states (tokens 1.5, `docs/design.md`). The test portal is a scope source only; do not copy its code.
- Every drawer is the Volunteers drawer pattern: `apps/web/src/ui/Drawer.tsx`, right slide-out, eyebrow + title + close, scrolling body, footer actions, 448px.
- Each PR includes a screenshot of each built screen beside its mockup, plus a differences list with a reason for each difference.
- Each PR ticks its own line in the Work log below.
- Each PR runs `scripts/checks/pr-brief-required.sh` locally before sending a SHA, and `scripts/verify --quick`.
- Web-only: `apps/web` plus `e2e` (and `e2e/selection/areas.ts`). No change to `apps/api`, `packages`, `supabase/migrations` or `apps/mobile`. If a pilot control turns out to need such a change, stop and report it; do not work around it.

## Children's data (spec 138)

- **Who may see child fields:** only an Org Admin of that club, through the existing admin routes. The portal gate is `staff.manage` (`apps/web/src/lib/portal-gate.ts`), so Coach, Team Manager, Office Staff with only `registrations.manage`, and Parent never reach these screens (138 rules 15, 18, 29).
- **Limited admin views:** Org Admin reads children only through the limited admin views, never through child routes, which answer 404 to every non-guardian (138 rule 29).
- **Minimum fields:** show only the fields the screen needs and the API already returns for admins. Medical, health, insurance, doctor and address values are not shown in these pilot screens.
- **No child data in URLs or logs:** URLs carry only opaque ids (org, season, registration, team). No child name, birth date, phone or email in a query string, browser storage, console output or analytics. Request logs keep the 138 allowlist.
- **No exports:** no CSV, download or print of children's data in the pilot. 138 rule 17 allows exports only for club admins and only with the approved fields, and that field list is not settled.
- **Denial clears data:** a permission-denied page offers a way back, and previously loaded child data is cleared (138 rule 18).
- **Two clubs:** an admin of club A who opens a club B link sees "no access" and club B data is never fetched or shown.

## Controls

### Payments list (Review 06 Transactions; Desktop 22 screen 3; test portal `#/finance`)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Title, subtitle, season selector | all | **pilot** | shell season menu; `GET S/payments` (`apps/api/src/routes/fees.ts`) |
| Export CSV / QuickBooks Online menu | all | **later** | 138 rule 17; accounting sync is finance scope |
| Tabs Overview / Transactions / Payouts / Reports / Refunds / Installments / Settings | Review 06, test portal | Transactions **pilot**; others **later** | payouts, reports, refunds and installments have no pilot API or wait on counsel |
| Finance overview cards (collected, net, next payout, outstanding) | Desktop 22, test portal | paid / unpaid / refunded summary **pilot**; payout and net cards **later** | `SeasonPayments.summary`; no payout API |
| Revenue by source rows | Desktop 22, test portal | **later** | ads and sponsorships are not in the API |
| Search family, source or status | Review 06, test portal | **pilot** for player name and status | `PaymentRow.child`; payer name is not returned |
| Source chips (Football, Cheer, Sponsorships, Program Ads) | Review 06 | **later** | one registration source per season |
| Status filter: All, Paid, Unpaid, Refunded | Review 06 | **pilot** | `PaymentRow.status` |
| Status chips Payment plans, Partially refunded | Review 06 | **later** | installments not built; partial refunds are not a list status |
| Column Family / Payer | Review 06 | player name and division **pilot**; payer name **later** | `PaymentRow` has no payer |
| Column Source | Review 06 | **later** | one source |
| Column Status | all | **pilot** | `PaymentRow.status`, `paidVia`, `refundedOn` |
| Column Amount | Review 06 | **later** | `PaymentRow` has no amount; season fee from `SeasonPayments.feeCents` shown in the drawer |
| Column date | Desktop 22 | **pilot** | `paidOn`, `registeredOn` |
| Registration status (withdrawn, removed) | API | **pilot** | `PaymentRow.registrationStatus` |
| Pagination Previous / Next, "Showing n of m" | Review 06 | **pilot** | client paging |
| Empty, loading, error + Retry, denied | states | **pilot** | states |

### Payment drawer (Review 06 transaction drawer; test portal transaction drawer)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Header: player, status chip | **pilot** | `GET S/payments/:registrationId` (`fees.ts`) |
| Payer / Family | **later** | not returned by the payment detail |
| Athlete and team | division **pilot**; team **later** | `RegistrationPayment.divisionName` |
| Payment: source, date, method | **pilot** | `history` items |
| Card brand and last digits | **later** | not returned |
| Amounts: collected, processing fee, net, refundable | season fee **pilot**; the others **later** | `RegistrationPayment.feeCents`; amounts per payment are not returned |
| Paid twice notice | **pilot** | `RegistrationPayment.paidTwice` (shown as information only) |
| History: card payments, refunds, marks and undone marks | **pilot** | `RegistrationPayment.history` |
| Mark paid (cash / cheque) with note | **pilot** | `POST S/payments/:registrationId/mark` (`fees.ts`) |
| Undo mark | **pilot** | `POST S/payments/:registrationId/undo-mark` |
| Issue Refund, refund form | **later** | no in-app card refunds until counsel answers |
| Download receipt | **later** | no receipt API; 138 rule 17 |
| Send payment reminder, Apply credit or discount | **later** | no API |
| Family balance tabs (Players, Payment history, Receipts) | Payment history **pilot**; others **later** | installments and receipts not built |
| Close | **pilot** | drawer |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Payer / family name on payment rows | payer name in `PaymentRow` | later |
| Amount per payment row | amount in `PaymentRow` and detail | later |
| Payout history and reports | payout endpoints | later |
| Installments | 102b | later |

## Pull requests (estimate)

**1 PR:** payments list, payment drawer, manual marks and undo.

## Open questions

- None that block the pilot. Card refunds stay out until counsel answers.

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens Finances & Payouts, filters Unpaid, opens a payment, marks it paid by cash with a note, then undoes the mark.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [x] PR 1: payments list, detail and manual marks

### Changed after approval

- View only for this build: Mark paid and Undo mark stay off the screen. No refund, charge, void or other money-moving control is shown. Totals and amounts are rendered from the API; the client does not add, subtract or compute fees.

### Deferred

- Items marked later above; tracked in the web portal planning table.
- Manual cash or cheque marks and undo, until a later change asks for them.
