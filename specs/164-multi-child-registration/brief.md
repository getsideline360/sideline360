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
- A7. Waiver PDF viewer states d06–d10 behave as the table below. The row shows Read only after the waiver is marked read. Web keeps the explicit Mark as read button disabled until the end of the waiver. The server cannot verify scroll position. Mark as read requires an existing opened record; otherwise it returns 409 `waiver_not_opened`. Sign stays locked until every required waiver has been read. The typed E-Sign is the consent on both platforms.
- A8. The API lands first. Phone screens may follow the API. Web screens wait until pull requests #62 and #63 have landed.
- A9. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.
- A10. MOB: the native app has no Mark as read button. When the parent reaches the end of the PDF, the app automatically calls the same Mark as read endpoint. The server rules do not change: 409 `waiver_not_opened` if the waiver was not opened, and Sign stays locked until every required waiver has been read. If the automatic call fails, the app shows the d09 retry state. This is a phone screen rule, not a backend change.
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
- **Screens:** phone sign-up gains the five steps, a separate Contacts step, multi-child selection, and the waiver viewer states below. The native app marks a waiver read automatically at the end (A10). Web keeps an explicit Mark as read button, including when the viewer is full-screen under 768 px. Web screens use the same states after #62 and #63 land. Look follows `docs/design.md`. Reuse `apps/mobile/src/ui` and `packages/theme`. No new shared component unless a later approved brief names it. Today's `PdfViewer` is a full-screen phone viewer (`apps/mobile/src/features/waivers/PdfViewer.tsx`); automatic Mark as read on the phone is new behaviour.
- **Reuse:** `app.register_child` guardianship check (`authz.my_active_child_ids()`), `app.save_waiver_signatures`, waiver open routes in `apps/api/src/routes/waivers.ts`, details routes, ADR 0032 capacity, and spec 102 checkout.

## Screens d06–d10

Screens come from the rev 1.4.1 registration set. This brief covers the waiver PDF viewer states d06–d10. Motion follows spec v1.3: the dialog opens and closes without trapping the page behind it, loading does not jump the layout, and Reduce Motion skips non-essential movement. The v1.3 motion file is not in this repository, so timings in that file are unverified here.

Shared viewer rules: web dialog is centred; under 768 px it is full-screen. Focus is trapped. Esc or Close closes without marking the waiver read, and focus returns to the waiver row. Targets are at least 44 × 44 px. Errors use text and an icon. On error, focus moves to the first error action. The client treats a network error and any 5xx as retryable and shows Retry plus Download PDF.

| Id | State | Acceptance | Error code | Gap |
|---|---|---|---|---|
| d06 | Viewer reading, page not at the end | A7. Web keeps Mark as read disabled until the end. The native app does not call Mark as read before the end. Close does not mark the waiver read. | None while reading. Mark as read without an opened record returns 409 `waiver_not_opened`. | The server cannot verify scroll position. Reaching the end is enforced in the client. |
| d07 | End reached | A7. On web, Mark as read is enabled and records the read if the waiver was opened. On the native app, reaching the end calls the same endpoint automatically (A10). The row then shows Read. A repeat call changes nothing. | Success is 200. No opened record: 409 `waiver_not_opened`. A caller who is not an active linked guardian, or another club, gets 404 `not_found`. | The screen does not show those codes. Signing model is a separate gap: see Open questions. |
| d08 | Viewer loading | A7. The dialog shows loading. Web keeps Mark as read disabled. The native app does not call Mark as read while loading. Close still works and does not mark the waiver read. | None. Loading is not an error. | None for the loading state itself. |
| d09 | Viewer error | A7. The dialog shows the error, Retry, and Download PDF. Web keeps Mark as read disabled. If the native app's automatic Mark as read call fails, it shows this retry state. Retry loads the same waiver again. The client treats a network error and any 5xx as retryable. | A damaged file returns 409 `waiver_damaged`. A missing or foreign waiver returns 404 `not_found`. A retryable load failure returns 500 `internal`. `packages/contracts/src/errors.ts` has no 503 `unavailable`. | Download PDF must use the same access check as open. |
| d10 | Viewer reading under 768 px | On web under 768 px, the viewer goes full screen and keeps the explicit Mark as read button, disabled until the end, same as d06. Only the native app marks the waiver read automatically (A10). | Same as d06: 409 `waiver_not_opened` if Mark as read has no opened record. If the native app's automatic call fails, it shows the d09 retry state. | The phone app today opens a full-screen viewer and does not mark the waiver read. |

## Plan

**Approach.** Build the API first. Keep one registration command path and extend it to several children, each with its own result. Reuse guardianship, waiver files, and child details. Do not rebuild checkout. Spec 102 owns payment. Do not add a sibling discount. Do not let the client compute a total.

**Multi-child.** The caller must be an active linked guardian of every child in the request. Each item is `register` or `waitlist`. Until Feb 20, 2027, a waitlist intent or a full division returns that the division is full and to contact the club, with `waitlistAvailable: false` on 409 `division_full`. A full division does not block a sibling: that sibling can register and pay. After the waitlist ships, a waitlist intent creates a waitlist result and no charge.

**Capacity and hold.** Count places as ADR 0032: an active registration, and a running offer when offers exist. Checkout create locks the divisions and writes the 30-minute hold in the same transaction, before payment, as spec 102. An admin override stays a confirmed admin action and writes an audit entry. Families cannot override.

**Discounts.** Store codes on the server. Preview checks them and does not redeem. Create redeems with a conditional update that succeeds only while redemptions remain, in the same transaction as the checkout. If that update fails, roll back. A replay of the same `Idempotency-Key` returns the stored result and does not redeem again. Idempotency storage and replay follow spec 102 and ADR 0014's later payment use. Sponsorship codes apply to the registration fee only.

**Waivers.** Opening a PDF still records the open, as today. Web uses an explicit Mark as read button, enabled only after the end is reached. The mobile app marks the waiver read automatically at the end. Both call the same endpoint. The server does not check scroll position. Mark as read requires an existing opened record and otherwise returns 409 `waiver_not_opened`. The row shows Read only after that record exists. Sign stays locked until every required waiver has been read. The typed E-Sign is the consent on both platforms. Any active linked guardian may open, mark read, and sign. A retryable load failure returns 500 `internal`. The client treats a network error and any 5xx as retryable. If the mobile app's automatic Mark as read call fails, it shows the d09 retry state. ADR 0031 still describes one typed name per waiver. The rev 1.4.1 waiver step shows one parent signature after the required waivers are marked read. A11 and A12 cover both answers.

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
7. **Waivers d06–d10.** Mark as read without an opened record returns 409 `waiver_not_opened`. Mark as read after open records Read. Close does not mark read. Loading and a failed load do not mark read. A damaged file returns 409 `waiver_damaged`. A retryable load failure returns 500 `internal`. A non-guardian open, mark, or download returns 404 `not_found`. Sign before the waiver has been read is refused. Web keeps Mark as read disabled until the end. The mobile app calls the same endpoint automatically at the end. The server does not test scroll position.
8. **Signing options.** If A11 is approved: each required waiver needs its own typed name. If A12 is approved: one parent name covers the required waivers, and an athlete name is required only where the club asks for one.
9. **Receipts.** Confirmation and receipt go only to the guardian who registered and paid. The other linked guardian does not receive them.
10. **Access matrix.** New tables join the persona × table matrix. Unauthenticated calls get 401 `unauthenticated`.
11. **MOB d10.** The native app has no Mark as read button. Reaching the end of the PDF calls the same Mark as read endpoint. A failed automatic call shows the d09 retry state. Web under 768 px stays full-screen and keeps the explicit button, disabled until the end. This test is a phone screen test, not an API test.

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
- [x] Mobile app marks a waiver read automatically at the end. Web keeps the explicit Mark as read button, including full-screen under 768 px. Both call the same endpoint. Typed E-Sign is the consent on both platforms.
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
