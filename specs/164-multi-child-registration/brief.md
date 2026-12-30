# 164 — Multi-child registration

**Lane:** full — children's data, money, and who can read or change whose data (`docs/rules.md` risky areas; principles I, II, IV, V, VII, VIII).

**Card:** #64. Spec folder `specs/164-multi-child-registration`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** card #2 and `specs/102-registration-checkout` (branch `102-registration-checkout`) for checkout, payment, holds while paying, installments, and refunds. This brief does not repeat those rules.

## What and why

A guardian can register more than one child in one sign-up. Today `POST /v1/registrations` and `app.register_child` take one child (`apps/api/src/routes/registrations.ts`, `supabase/migrations/20261224000097_97_waitlist_commands.sql`). The phone flow in `apps/mobile/src/features/registration/SignUpFlow.tsx` is one child at a time, and Contacts is not its own sign-up step. `apps/web` is not on `main`.

Phone and web share five steps: Programs & Athletes, Contacts, Athlete Details, Waivers & E-Sign, Payment & Checkout. The phone also keeps Contacts as its own step. Any active linked guardian can register, pay, sign the waivers, and edit emergency contacts. Discount codes are checked only on the server. Each child gets a registered or waitlisted result. Until the waitlist ships on Feb 20, 2027, a full division shows that it is full and asks the family to contact the club.

## Rules dated Dec 29, 2026

- A full division does not block a sibling. Each child gets their own result. A sibling can register and pay while the child in the full division shows "full, contact the club".
- The waitlist ship date is Feb 20, 2027. Until that date, a full division does not join a waitlist.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. Phone and web use the five shared steps, in that order. The phone shows Contacts as its own step. A season with no waivers skips the waiver step. Saving an earlier step does not require payment.
- A2. One sign-up may include more than one child the caller is an active linked guardian of. Each child has a register or waitlist intent. The response returns a result for each child. A waitlisted child creates no charge. Until Feb 20, 2027, a full division does not join a waitlist: that child is not registered, the screen says the division is full and to contact the club, and a sibling who has a place can still register and pay.
- A3. Any active linked guardian of the child may start the draft, register, pay, sign the waivers, and view or edit emergency contacts. Access is not routed through another guardian. An unlinked, pending, or ended guardian, a caller from another club, and a guessed child or registration id get 404 `not_found`. The response carries no child data.
- A4. Clients send only discount code strings. The server recomputes on preview, checkout create, pay-balance, and receipt. A client-supplied amount, fee, or per-line discount returns 422 `validation_failed`. Preview never changes a redemption count. Checkout create redeems in the same transaction as the checkout write. A retry with the same `Idempotency-Key` does not redeem again. An unknown, wrong-club, wrong-season, wrong-form, or out-of-date code returns 422 `discount_code_invalid` and names the code. A sponsorship code reduces the registration fee only. There is no sibling discount. Two children with no entered code pay the listed registration fees.
- A5. Capacity follows ADR 0032. A place is counted once per child. An org admin of that club may go over the limit only after confirming. Checkout holds each covered register place for 30 minutes, as `specs/102-registration-checkout` A8. Preview creates no hold.
- A6. Parents see only their own children. Receipts and registration confirmation go only to the guardian who registered and paid, as spec 102 A14.
- A7. Waiver PDF viewer states d06–d10 behave as the table below. The row shows Read only after Mark as read. The client keeps Mark as read disabled until the end of the waiver. The server cannot verify scroll position. Mark as read requires an existing opened record; otherwise it returns 409 `waiver_not_opened`. Sign stays locked until every required waiver is marked read.
- A8. The API lands first. Phone screens may follow the API. Web screens wait until pull requests #62 and #63 have landed.
- A9. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.
- A10. MOB: under 768 px the phone uses a full-screen waiver viewer with the same Mark as read rules as d06. This is a phone screen rule, not a backend change.
- A11. Signing, option per waiver: each required waiver takes its own typed name after that waiver is marked read, as ADR 0031 and the current phone flow do. A missing name returns 422 `validation_failed`.
- A12. Signing, option one signature: one typed parent name covers every required waiver after each of those waivers is marked read. The athlete still types a name where the club asks for one. A missing parent name returns 422 `validation_failed`.

A11 and A12 are the two answers to the open signing question. The build uses only the approved option. Switching later changes the sign request and the sign screen, not the viewer states or Mark as read.

## Out of scope

- Checkout charges, installments, card checks, refunds, and payment polling. Those stay in spec 102.
- Club extras and sponsor amounts (card #60).
- Discount-code admin screens, except the family rule that codes are checked on the server.
- Shipping the new waitlist, waitlist offers, or waitlist emails. Card #46 covers families already on the current waitlist.
- Building `apps/web` or the shared web pieces. Those are pull requests #62 and #63.
- Changing `docs/adr/`, `docs/rules.md`, or ADR 0031 in this brief.
- Applying anything to a hosted database.

## What changes

This branch adds only this file.

The later implementation, after approval:

- **Data:** draft and per-child intent rows as needed for more than one child; a Mark as read record per guardian, waiver file, and sign-up; discount redemption rows if spec 102 has not already added them. New tables join the persona × table matrix. RLS on. Writes only through `app.*` commands. Exact columns are fixed in the implementation plan after approval.
- **API:** extend registration so one request can carry several children. Add Mark as read. Preview, create, pay-balance, and receipt recompute discounts. Existing child routes keep `/v1/children/:childId/...`. New club-scoped routes use `:orgId`. The API does not read organization or role headers. Reuse `GET/PUT /v1/children/:childId/details` for emergency contacts. No new error code for Mark as read or for a retryable waiver load failure.
- **Screens:** phone sign-up gains the five steps, a separate Contacts step, multi-child selection, and the waiver viewer states below. Under 768 px the phone viewer is full-screen (A10). Web screens use the same states after #62 and #63 land. Look follows `docs/design.md`. Reuse `apps/mobile/src/ui` and `packages/theme`. No new shared component unless a later approved brief names it. Today's `PdfViewer` is a full-screen phone viewer (`apps/mobile/src/features/waivers/PdfViewer.tsx`); Mark as read is new behaviour.
- **Reuse:** `app.register_child` guardianship check (`authz.my_active_child_ids()`), `app.save_waiver_signatures`, waiver open routes in `apps/api/src/routes/waivers.ts`, details routes, ADR 0032 capacity, and spec 102 checkout.

## Screens d06–d10

Screens come from the rev 1.4.1 registration set. This brief covers the waiver PDF viewer states d06–d10. Motion follows spec v1.3: the dialog opens and closes without trapping the page behind it, loading does not jump the layout, and Reduce Motion skips non-essential movement. The v1.3 motion file is not in this repository, so timings in that file are unverified here.

Shared viewer rules: web dialog is centred; under 768 px it is full-screen. Focus is trapped. Esc or Close closes without marking the waiver read, and focus returns to the waiver row. Targets are at least 44 × 44 px. Errors use text and an icon. On error, focus moves to the first error action. The client treats a network error and any 5xx as retryable and shows Retry plus Download PDF.

| Id | State | Acceptance | Error code | Gap |
|---|---|---|---|---|
| d06 | Viewer reading, page not at the end | A7. The client keeps Mark as read disabled until the end. Close does not mark the waiver read. | None while reading. Mark as read without an opened record returns 409 `waiver_not_opened`. | The server cannot verify scroll position. Reaching the end is enforced in the client. |
| d07 | End reached, Mark as read enabled | A7. After the client sees the end, Mark as read records the read if the waiver was opened. The row then shows Read. A repeat Mark as read changes nothing. | Success is 200. No opened record: 409 `waiver_not_opened`. A caller who is not an active linked guardian, or another club, gets 404 `not_found`. | The screen does not show those codes. Signing model is a separate gap: see Open questions. |
| d08 | Viewer loading | A7. The dialog shows loading. Mark as read stays disabled. Close still works and does not mark the waiver read. | None. Loading is not an error. | None for the loading state itself. |
| d09 | Viewer error | A7. The dialog shows the error, Retry, and Download PDF. Mark as read stays disabled. Retry loads the same waiver again. The client treats a network error and any 5xx as retryable. | A damaged file returns 409 `waiver_damaged`. A missing or foreign waiver returns 404 `not_found`. A retryable load failure returns 500 `internal`. `packages/contracts/src/errors.ts` has no 503 `unavailable`. | Download PDF must use the same access check as open. |
| d10 | Viewer reading under 768 px | A10. MOB: the phone uses a full-screen viewer with the same Mark as read rules as d06. This is not a backend change. | Same as d06: 409 `waiver_not_opened` if Mark as read has no opened record. | The phone app today opens a full-screen viewer and does not have Mark as read. |

## Plan

**Approach.** Build the API first. Keep one registration command path and extend it to several children, each with its own result. Reuse guardianship, waiver files, and child details. Do not rebuild checkout. Spec 102 owns payment. Do not add a sibling discount. Do not let the client compute a total.

**Multi-child.** The caller must be an active linked guardian of every child in the request. Each item is `register` or `waitlist`. Until Feb 20, 2027, a waitlist intent or a full division returns that the division is full and to contact the club, with `waitlistAvailable: false` on 409 `division_full`. A full division does not block a sibling: that sibling can register and pay. After the waitlist ships, a waitlist intent creates a waitlist result and no charge.

**Capacity and hold.** Count places as ADR 0032: an active registration, and a running offer when offers exist. Checkout create locks the divisions and writes the 30-minute hold in the same transaction, before payment, as spec 102. An admin override stays a confirmed admin action and writes an audit entry. Families cannot override.

**Discounts.** Store codes on the server. Preview checks them and does not redeem. Create redeems with a conditional update that succeeds only while redemptions remain, in the same transaction as the checkout. If that update fails, roll back. A replay of the same `Idempotency-Key` returns the stored result and does not redeem again. Idempotency storage and replay follow spec 102 and ADR 0014's later payment use. Sponsorship codes apply to the registration fee only.

**Waivers.** Opening a PDF still records the open, as today. The client enables Mark as read only after the end is reached. The server does not check scroll position. Mark as read requires an existing opened record and otherwise returns 409 `waiver_not_opened`. The row shows Read only after that record exists. Sign stays locked until every required waiver is marked read. Any active linked guardian may open, mark read, and sign. A retryable load failure returns 500 `internal`. The client treats a network error and any 5xx as retryable. ADR 0031 still describes one typed name per waiver. The rev 1.4.1 waiver step shows one parent signature after the required waivers are marked read. A11 and A12 cover both answers.

**Receipts.** Confirmation and receipt mail go only to the guardian who registered and paid. Other linked guardians can still open the registration in the app. Mail carries no medical details.

**Order of work.** API and database first, with tests. Phone screens next, including the full-screen viewer under 768 px. Web screens only after #62 and #63 land.

### Rules kept

- **I.** New tables are club-scoped, RLS on, two clubs in fixtures. Cross-tenant reads and writes return 404 `not_found`.
- **II.** Parents see only their own children. No new sensitive field is added without a purpose. Logs omit child details.
- **IV.** Registration, waiver read, signature, discount redemption, hold, and admin capacity override write audit entries. Application roles cannot edit audit rows.
- **V.** Every active linked guardian may register, pay, sign, and edit emergency contacts. Access is not routed through another guardian's account.
- **VII.** SMS and push stay off unless that guardian already opted in. Confirmation and receipt mail are transactional.
- **VIII.** Card entry stays in Stripe's sheet, as spec 102. This brief adds no card field.
- **XIII.** The phone flow works on a phone first. Web follows after the web shell lands.

### Tests first

A separate agent writes these before any registration code or migration. Two clubs, two families, two guardians. Tests assert behaviour, not wording or layout.

1. **Several children.** One request registers two children of the same guardian. Each child has its own result. A retry does not register twice.
2. **Guardians.** The second active linked guardian can register, pay, sign, and edit emergency contacts. An unlinked, pending, or ended guardian gets 404 `not_found`. Club B cannot read club A's draft, waiver, or registration.
3. **Parents see their own children.** A guardian's sign-up list does not include another family's child.
4. **Discounts.** Preview does not change the redemption count. Create redeems once. Replay of the same `Idempotency-Key` does not redeem again. An invalid code returns 422 `discount_code_invalid`. A client-supplied total returns 422 `validation_failed`. A sponsorship code reduces the registration fee only. Two children with no code get no sibling discount.
5. **Full division until Feb 20, 2027.** A full division returns 409 `division_full` with `waitlistAvailable: false`. That child is not registered and no waitlist row is created. A sibling with a place can still register and pay.
6. **Capacity.** ADR 0032 counting, including a confirmed admin override and a refused family override. Checkout create holds the place for 30 minutes. Preview creates no hold.
7. **Waivers d06–d10.** Mark as read without an opened record returns 409 `waiver_not_opened`. Mark as read after open records Read. Close does not mark read. Loading and a failed load do not mark read. A damaged file returns 409 `waiver_damaged`. A retryable load failure returns 500 `internal`. A non-guardian open, mark, or download returns 404 `not_found`. Sign before Mark as read is refused. The client keeps Mark as read disabled until the end; the server does not test scroll position.
8. **Signing options.** If A11 is approved: each required waiver needs its own typed name. If A12 is approved: one parent name covers the required waivers, and an athlete name is required only where the club asks for one.
9. **Receipts.** Confirmation and receipt go only to the guardian who registered and paid. The other linked guardian does not receive them.
10. **Access matrix.** New tables join the persona × table matrix. Unauthenticated calls get 401 `unauthenticated`.
11. **MOB d10.** Under 768 px the phone viewer is full-screen and follows the d06 Mark as read rules. This test is a phone screen test, not an API test.

### Security review

The implementation review checks: guardianship on every child in a multi-child request; 404 `not_found` for cross-tenant and non-guardian access, with no child data in the body; parents see only their own children; Mark as read and PDF download use the same access check as open; Mark as read without an opened record is refused; discount totals are server-only; preview cannot redeem; create redeems once under retry and concurrency; no sibling discount; a full division does not block a sibling; capacity cannot be exceeded by a family; the 30-minute hold follows spec 102; receipts go only to the guardian who registered and paid; logs omit child details, codes' internal ids if they identify a family, and waiver file bytes; RLS and the persona matrix on every new table.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for registration, waivers, and fees, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Phone flows run when a simulator is available; otherwise the report says they were not run.

## Open questions

1. **One signature or one per waiver.** ADR 0031 and the current phone flow use a typed name per waiver (A11). The rev 1.4.1 waiver step shows one parent signature after the required waivers are marked read (A12). Which signing rule should this brief build?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, ADR 0031, ADR 0032, card #64, card #2, spec 102 on `102-registration-checkout`, current registration, waiver, and details routes, and rev 1.4.1 screens d06–d10.
- [x] Brief written for card #64. No application code, no migration, no tests.
- [x] Batched brief update: Mark as read uses `waiver_not_opened`; retryable load failure uses `500 internal`; d10 is a MOB rule; full-division sibling rule and waitlist date written as Dec 29, 2026 rules; both signing options have acceptance criteria; screens named rev 1.4.1.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Checkout, payment, installments, and refunds: spec 102.
- Club extras: card #60.
- New waitlist join and offers: after Feb 20, 2027, in the waitlist slice.
- Web screens: after pull requests #62 and #63 land.
- Current waitlist families: card #46.
