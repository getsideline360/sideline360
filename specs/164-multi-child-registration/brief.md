# 164 — Multi-child registration

**Lane:** full — children's data, money, and who can read or change whose data (`docs/rules.md` risky areas; principles I, II, IV, V, VII, VIII).

**Card:** #64. Spec folder `specs/164-multi-child-registration`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** specs 136, 137, and 139 built and merged. Their briefs are on `main`; their code is not. Also spec 185 (card #85, pull request #87) merged; spec 102a (pull request #65) merged; and spec 146a (pull request #70) merged. Discount codes also need `specs/102d-discount-code-setup/` from pull request #65. Web screens also need pull requests #62 and #63. This brief does not repeat checkout, payment, hold, installment, or refund rules.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

A guardian can register more than one child in one sign-up. Today `POST /v1/registrations` and `app.register_child` take one child (`apps/api/src/routes/registrations.ts`, `supabase/migrations/20261224000097_97_waitlist_commands.sql`). The phone flow in `apps/mobile/src/features/registration/SignUpFlow.tsx` is one child at a time. Contacts is not yet its own screen on the phone. Web screens wait on the registration flow in `apps/web`.

Phone and web share five steps: Programs & Athletes, Contacts, Athlete Details, Waivers & E-Sign, Payment & Checkout. On the phone, Contacts is its own screen. Any active linked guardian can register, pay, sign the waivers, and edit emergency contacts. Discount codes are stored by `specs/102d-discount-code-setup/`. This brief applies a stored code at checkout, and the server checks it. Each child gets their own result. Whether a full division can join the new waitlist depends on that club's switch. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30. While that club's switch is off, a full child has status `full` and the apps ask the family to contact the club.

## Rules dated Dec 29, 2026

- A full division never blocks a sibling. The response is a 200 with a per-child result. Each full child has status `full` and a `clubEmail` field. The phone and web apps word the contact message. The same Pay goes ahead for the others. Product owner (via the business manager), 2026-12-29.
- The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30.
- If every child is in a full division, the response is still a 200. Each child has status `full` and a `clubEmail` field. No Stripe call is made, and nothing is charged. No place is held. The parent sees the checkout result screen, which says none of the children could be registered, with each child marked full. The apps word the contact message from `clubEmail`. The sign-up draft from the earlier steps stays saved, and the parent can come back to it. No registration is created for a full child. The club is not sent a notice. When that club's new-waitlist switch is on, each child is offered the waitlist and joins only after the parent confirms. When the switch is off, no child is offered a waitlist. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30.
- The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives. Product owner, 2026-12-29, confirmed by the CTO.

## All children full

These answers match 102a A17. They cover card #64. **Decision: Jason Anderson (owner), 2026-12-30.**

If every child is in a full division, the response is still a 200. Each child has status `full` and a `clubEmail` field. No Stripe call is made, and nothing is charged. No place is held. The parent sees the checkout result screen, which says none of the children could be registered, with each child marked full. The apps word the contact message from `clubEmail`. The sign-up draft from the earlier steps stays saved, and the parent can come back to it. No registration is created for a full child. The club is not sent a notice. When that club's new-waitlist switch is on, each child is offered the waitlist and joins only after the parent confirms. When the switch is off, no child is offered a waitlist. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions.

- **No email.** `clubEmail` is the club's contact email from spec 185, or null. Brief 185 says a season cannot open without a contact email. A season that is already open may still have a null email until an admin sets one. When `clubEmail` is null, the apps show a generic contact-the-club message and no address. The API returns the status and the field. It does not return a built English sentence.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. Phone and web use the five shared steps, in that order. Contacts is one of those five steps on both. On the phone, Contacts is its own screen. A season with no waivers skips the waiver step. Saving an earlier step does not require payment.
- A2. One sign-up may include more than one child the caller is an active linked guardian of. Each child has a register or waitlist intent. A full division never blocks a sibling. The response is a 200 with a per-child result. Each full child has status `full` and a `clubEmail` field. The apps word the contact message. The same Pay goes ahead for the others. A waitlisted child creates no charge. While that club's switch is off, a full division does not join a waitlist. When the switch is on, each full child is offered the waitlist and joins only after the parent confirms. If every child is in a full division, A17 of 102a and "All children full" apply. **Decision: Jason Anderson (owner), 2026-12-30.**
- A3. Any active linked guardian of the child may start the draft, register, pay, sign the waivers, and view or edit emergency contacts. Access is not routed through another guardian. An unlinked, pending, or ended guardian, a caller from another club, and a guessed child or registration id get 404 `not_found`. The response carries no child data.
- A4. Discount codes are stored by `specs/102d-discount-code-setup/` (card #2). This brief applies a stored code at checkout and checks it on the server. Clients send only discount code strings. The server recomputes on preview, checkout create, pay-balance, and receipt. A client-supplied amount or per-line discount returns 422 `validation_failed`. Preview never changes a redemption count. Checkout create redeems in the same transaction as the checkout write. A retry with the same `Idempotency-Key` does not redeem again. An unknown, wrong-club, wrong-season, wrong-form, or out-of-date code returns 422 `discount_code_invalid` and names the code. A sponsorship code reduces the registration amount only. There is no sibling discount. Two children with no entered code pay the listed registration amounts.
- A5. Capacity follows ADR 0032. A place is counted once per child. An org admin of that club may go over the limit only after confirming. Checkout holds each covered register place for 30 minutes, as 102a. Preview creates no hold.
- A6. Parents see only their own children. The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives. This matches 102a A14.
- A7. Waiver PDF viewer states d06–d10 behave as the table below. The row shows Read only after the waiver is marked read. Web keeps the explicit Mark as read button disabled until the end of the waiver. The server cannot verify scroll position. Mark as read requires an existing opened record; otherwise it returns 409 `waiver_not_opened`. Sign stays locked until every required waiver has been read. The typed E-Sign is the consent on both platforms.
- A8. The API lands first. Phone screens may follow the API. Web screens wait until pull requests #62 and #63 have landed.
- A9. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.
- A10. MOB: the native app has no Mark as read button. When the parent reaches the end of the PDF, the app automatically calls the same Mark as read endpoint. The server rules do not change: 409 `waiver_not_opened` if the waiver was not opened, and Sign stays locked until every required waiver has been read. If the automatic call fails, the app shows the d09 retry state. This is a phone screen rule, not a backend change.
- A11. Signing: each required waiver takes its own typed name after that waiver is marked read, as ADR 0031 and the current phone flow do. A missing name returns 422 `validation_failed`.

## Out of scope

- Checkout charges, installments, card checks, refunds, and payment polling. Those stay in 102a, 102b, and 102c.
- Club extras and sponsor amounts (card #60).
- Creating and storing discount codes. That is `specs/102d-discount-code-setup/`.
- Shipping the new waitlist, waitlist offers, or waitlist emails. That is spec 184. 146a hides the old waitlist for the pilot. The new waitlist starts empty.
- Building `apps/web` or the shared web pieces. Those are pull requests #62 and #63.
- Changing `docs/adr/`, `docs/rules.md`, or ADR 0031 in this brief.
- Applying anything to a hosted database.

## What changes

This branch adds only this file.

The later implementation, after approval:

- **Data:** draft and per-child intent rows as needed for more than one child; a Mark as read record per guardian, waiver file, and sign-up. The per-club waitlist switch belongs to spec 184. Discount-code tables belong to `specs/102d-discount-code-setup/`. New tables join the persona × table matrix. RLS on. Writes only through `app.*` commands. Exact columns are fixed in the implementation plan after approval.
- **API:** extend registration so one request can carry several children. Add Mark as read. Preview, create, pay-balance, and receipt redeem discount codes from codes stored per `specs/102d-discount-code-setup/`. Existing child routes keep `/v1/children/:childId/...`. New club-scoped routes use `:orgId`. The API does not read organization or role headers. Reuse `GET/PUT /v1/children/:childId/details` for emergency contacts. No new error code for Mark as read or for a retryable waiver load failure. A full child is returned as status `full` with `clubEmail` (string or null). A full child is not returned as 409 `division_full`.
- **Screens:** phone sign-up gains the five steps, with Contacts as its own screen, multi-child selection, and the waiver viewer states below. The native app marks a waiver read automatically at the end (A10). Web keeps an explicit Mark as read button, including when the viewer is full-screen under 768 px. Web screens use the same states after #62 and #63 land. Look follows `docs/design.md`. Reuse `apps/mobile/src/ui` and `packages/theme`. No new shared component unless a later approved brief names it. Today's `PdfViewer` is a full-screen phone viewer (`apps/mobile/src/features/waivers/PdfViewer.tsx`); automatic Mark as read on the phone is new behaviour.
- **Reuse:** `app.register_child` guardianship check (`authz.my_active_child_ids()`), `app.save_waiver_signatures`, waiver open routes in `apps/api/src/routes/waivers.ts`, details routes, ADR 0032 capacity, 102a checkout and hold, and discount codes redeemed from codes stored per `specs/102d-discount-code-setup/`.

## Screens d06–d10

Screens come from the rev 1.4.1 registration set. This brief covers the waiver PDF viewer states d06–d10. Motion follows spec v1.3: the dialog opens and closes without trapping the page behind it, loading does not jump the layout, and Reduce Motion skips non-essential movement. The v1.3 motion file is not in this repository, so timings in that file are unverified here.

Shared viewer rules: web dialog is centred; under 768 px it is full-screen. Focus is trapped. Esc or Close closes without marking the waiver read, and focus returns to the waiver row. Targets are at least 44 × 44 px. Errors use text and an icon. On error, focus moves to the first error action. The client treats a network error and any 5xx as retryable and shows Retry plus Download PDF.

| Id | State | Acceptance | Error code | Gap |
|---|---|---|---|---|
| d06 | Viewer reading, page not at the end | A7. Web keeps Mark as read disabled until the end. The native app does not call Mark as read before the end. Close does not mark the waiver read. | None while reading. Mark as read without an opened record returns 409 `waiver_not_opened`. | The server cannot verify scroll position. Reaching the end is enforced in the client. |
| d07 | End reached | A7. On web, Mark as read is enabled and records the read if the waiver was opened. On the native app, reaching the end calls the same endpoint automatically (A10). The row then shows Read. A repeat call changes nothing. | Success is 200. No opened record: 409 `waiver_not_opened`. A caller who is not an active linked guardian, or another club, gets 404 `not_found`. | The screen does not show those codes. Signing follows A11. |
| d08 | Viewer loading | A7. The dialog shows loading. Web keeps Mark as read disabled. The native app does not call Mark as read while loading. Close still works and does not mark the waiver read. | None. Loading is not an error. | None for the loading state itself. |
| d09 | Viewer error | A7. The dialog shows the error, Retry, and Download PDF. Web keeps Mark as read disabled. If the native app's automatic Mark as read call fails, it shows this retry state. Retry loads the same waiver again. The client treats a network error and any 5xx as retryable. | A damaged file returns 409 `waiver_damaged`. A missing or foreign waiver returns 404 `not_found`. A retryable load failure returns 500 `internal`. `packages/contracts/src/errors.ts` has no 503 `unavailable`. | Download PDF must use the same access check as open. |
| d10 | Viewer reading under 768 px | On web under 768 px, the viewer goes full screen and keeps the explicit Mark as read button, disabled until the end, same as d06. Only the native app marks the waiver read automatically (A10). | Same as d06: 409 `waiver_not_opened` if Mark as read has no opened record. If the native app's automatic call fails, it shows the d09 retry state. | The phone app today opens a full-screen viewer and does not mark the waiver read. |

## Plan

**Approach.** Build the API first. Keep one registration command path and extend it to several children, each with its own result. Reuse guardianship, waiver files, and child details. Do not rebuild checkout. 102a owns pay-in-full checkout and the hold. 102b owns installments. 102c owns refunds. discount codes are redeemed from codes stored per `specs/102d-discount-code-setup/`. Do not add a sibling discount. Do not let the client compute a total.

**Multi-child.** The caller must be an active linked guardian of every child in the request. Each item is `register` or `waitlist`. A full division never blocks a sibling. The response is a 200 with a per-child result. Each full child has status `full` and `clubEmail`. The apps word the message. The same Pay goes ahead for the others. The full child is not returned as 409 `division_full`. While that club's switch is off, a full division does not join a waitlist. When the switch is on, each full child is offered the waitlist and joins only after the parent confirms. A waitlist join creates no charge. If every selected child's division is full, the response is still 200, no Stripe call and no PaymentIntent are created, and nothing is charged. The result screen, draft, club notice, and waitlist offer follow "All children full". **Decision: Jason Anderson (owner), 2026-12-30.**

**Capacity and hold.** Count places as ADR 0032: an active registration, and a running offer when offers exist. Checkout create locks the divisions and writes the 30-minute hold in the same transaction, before payment, as 102a. An admin override stays a confirmed admin action and writes an audit entry. Families cannot override.

**Discounts.** Discount codes are redeemed from codes stored per `specs/102d-discount-code-setup/`. Preview checks them and does not redeem. Create redeems with a conditional update that succeeds only while redemptions remain, in the same transaction as the checkout. If that update fails, roll back. A replay of the same `Idempotency-Key` returns the stored result and does not redeem again. Idempotency storage and replay follow 102a and ADR 0014's later payment use. Sponsorship codes apply to the registration amount only.

**Waivers.** Opening a PDF still records the open, as today. Web uses an explicit Mark as read button, enabled only after the end is reached. The mobile app marks the waiver read automatically at the end. Both call the same endpoint. The server does not check scroll position. Mark as read requires an existing opened record and otherwise returns 409 `waiver_not_opened`. The row shows Read only after that record exists. Sign stays locked until every required waiver has been read. The typed E-Sign is the consent on both platforms. The legal weight is the typed signature plus the opened record, never "Read" alone. Any active linked guardian may open, mark read, and sign. A retryable load failure returns 500 `internal`. The client treats a network error and any 5xx as retryable. If the mobile app's automatic Mark as read call fails, it shows the d09 retry state. Signing follows ADR 0031 and A11: one typed name per required waiver after that waiver is marked read.

**Receipts.** The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives. In a multi-child sign-up, this applies per child. Mail carries no medical details.

**Order of work.** API and database first, with tests. Phone screens next, with Contacts as its own screen. Web screens only after #62 and #63 land. Build order for this group: 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

### Rules kept

- **I.** New tables are club-scoped, RLS on, two clubs in fixtures. Cross-tenant reads and writes return 404 `not_found`.
- **II.** Parents see only their own children. No new sensitive field is added without a purpose. Logs omit child details.
- **IV.** Registration, waiver read, signature, discount redemption, hold, and admin capacity override write audit entries. Application roles cannot edit audit rows.
- **V.** Every active linked guardian may register, pay, sign, and edit emergency contacts. Access is not routed through another guardian's account. Product owner, 2026-12-29, confirmed by the CTO: The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- **VII.** SMS and push stay off unless that guardian already opted in. Confirmation and receipt mail are transactional.
- **VIII.** Card entry stays in Stripe's sheet, as 102a. This brief adds no card field.
- **XIII.** The phone flow works on a phone first. Web follows after the web shell lands.

### Tests first

A separate agent writes these before any registration code or migration. Two clubs, two families, two guardians. Tests assert behaviour, not wording or layout. Tests do not hard-code a date. Waitlist cases set that club's switch on or off.

1. **Several children.** One request registers two children of the same guardian. Each child has its own result. A retry does not register twice.
2. **Guardians.** The second active linked guardian can register, pay, sign, and edit emergency contacts. An unlinked, pending, or ended guardian gets 404 `not_found`. Club B cannot read club A's draft, waiver, or registration.
3. **Parents see their own children.** A guardian's sign-up list does not include another family's child.
4. **Discounts.** Codes are redeemed from codes stored per `specs/102d-discount-code-setup/`. Preview does not change the redemption count. Create redeems once. Replay of the same `Idempotency-Key` does not redeem again. An invalid code returns 422 `discount_code_invalid`. A client-supplied total returns 422 `validation_failed`. A sponsorship code reduces the registration amount only. Two children with no code get no sibling discount.
5. **Full division.** With that club's switch off, a full division never blocks a sibling. The response is a 200 with a per-child result: each full child has status `full` and `clubEmail`, and checkout create still charges only the children who got places. The response contains no built English contact sentence. The full child is not returned as 409 `division_full`. That child is not registered and no waitlist row is created. If every child is in a full division, the response is a 200, each child has status `full` and `clubEmail`, no Stripe call is made, nothing is charged, and no hold is created. The draft stays saved. No club notice is sent. A null `clubEmail` is returned as null. **Decision: Jason Anderson (owner), 2026-12-30.** With the switch on, each full child is offered the waitlist and joins only after the parent confirms. A confirmed join creates a waitlist result and no charge. Tests cover the switch on and off.
6. **Capacity.** ADR 0032 counting, including a confirmed admin override and a refused family override. Checkout create holds the place for 30 minutes, as 102a. Preview creates no hold.
7. **Waivers d06–d10.** Mark as read without an opened record returns 409 `waiver_not_opened`. Mark as read after open records Read. Close does not mark read. Loading and a failed load do not mark read. A damaged file returns 409 `waiver_damaged`. A retryable load failure returns 500 `internal`. A non-guardian open, mark, or download returns 404 `not_found`. Sign before the waiver has been read is refused. Web keeps Mark as read disabled until the end. The mobile app calls the same endpoint automatically at the end. The server does not test scroll position.
8. **Signing (A11).** Each required waiver needs its own typed name after that waiver is marked read.
9. **Messages.** The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. A restricted guardian receives only what the custody restriction allows. Duplicate completion sends no second copy of either message.
10. **Access matrix.** New tables join the persona × table matrix. Unauthenticated calls get 401 `unauthenticated`.
11. **MOB d10.** The native app has no Mark as read button. Reaching the end of the PDF calls the same Mark as read endpoint. A failed automatic call shows the d09 retry state. Web under 768 px stays full-screen and keeps the explicit button, disabled until the end. This test is a phone screen test, not an API test.

### Security review

The implementation review checks: guardianship on every child in a multi-child request; 404 `not_found` for cross-tenant and non-guardian access, with no child data in the body; parents see only their own children; Mark as read and PDF download use the same access check as open; Mark as read without an opened record is refused; discount codes are redeemed from codes stored per `specs/102d-discount-code-setup/`; discount totals are server-only; preview cannot redeem; create redeems once under retry and concurrency; no sibling discount; a full division does not block a sibling and does not return 409 `division_full` for that child; capacity cannot be exceeded by a family; the 30-minute hold follows 102a; the confirmation and the receipt are separate messages with the recipients in A6; custody restrictions limit what a restricted guardian receives; no child data sent to Stripe; logs omit child details and waiver file bytes; RLS and the persona matrix on every new table.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for registration, waivers, and fees, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Phone flows run when a simulator is available; otherwise the report says they were not run.

## Open questions

None. Jason Anderson (owner), 2026-12-30, confirmed the all-full checkout, the waitlist confirm, and the per-club switch.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, ADR 0031, ADR 0032, card #64, card #2, spec 102 on `102-registration-checkout`, current registration, waiver, and details routes, and rev 1.4.1 screens d06–d10.
- [x] Brief written for card #64. No application code, no migration, no tests.
- [x] Batched brief update: Mark as read uses `waiver_not_opened`; retryable load failure uses `500 internal`; d10 is a MOB rule; full-division sibling rule and waitlist date written as Dec 29, 2026 rules; both signing options have acceptance criteria; screens named rev 1.4.1.
- [x] Mobile app marks a waiver read automatically at the end. Web keeps the explicit Mark as read button, including full-screen under 768 px. Both call the same endpoint. Typed E-Sign is the consent on both platforms.
- [x] Review follow-up: full division returns 200 per child; waitlist follows the club switch; discount codes point at 102d; Contacts is its own phone screen; confirmation and receipt recipients split; Mark as read legal-weight sentence added; A12 depends on an owner-only ADR 0031 change; dependencies name 102a/102b/102c/102d, 146a, #62 and #63.
- [x] Owner answer (2026-12-29): one typed name per waiver (A11); removed A12, A12 tests, and the open question.
- [x] Product owner decision 2026-12-30: all-children-full returns 200, no Stripe/PaymentIntent, status `full` and `clubEmail`. Club contact dependency: **card #85 / spec 185**.
- [x] Card #64 answers recorded: result screen, draft kept, club not notified, waitlist offered per child when that club's switch is on. Apps word the message. Null email shows a generic contact message.
- [x] Jason Anderson (owner), 2026-12-30: those answers and the per-club switch recorded as decided, in the same words as 102a A17. Brief 185 cited for the no-email case. Third-pass points checked.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Checkout, payment, installments, and refunds: 102a, 102b, and 102c.
- Discount-code setup: `specs/102d-discount-code-setup/`.
- Club extras: card #60.
- New waitlist join and offers: spec 184, when that club's switch is on.
- Pilot hide of the old waitlist: 146a on branch `146-old-waitlist-cutover`.
- Web screens: after pull requests #62 and #63 land.
