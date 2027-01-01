# 102a — Pay in full and the checkout hold

**Lane:** full — money (fees, charges, Stripe), who can read whose data, children's registration records, messages and consent, and audit (`docs/rules.md` risky areas; principles I, IV, V, VII, VIII, IX).

**Card:** #2. Spec folder `specs/102a-pay-in-full`. Index: `specs/102-registration-checkout/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. This brief is approved before any build.

**Depends on:** specs 136, 137, and 139 built and merged. Their briefs are on `main`; their code is not. Also spec 185 (card #85, pull request #87), merged, so checkout can return the club's contact email; and an owner-approved ADR 0024 amendment, which allows the agreed application fee and updates the rule IX list of what Stripe receives. This brief does not write that ADR.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

A guardian pays a club's registration fee in full. Today that path is one child, one season fee, one card payment: `POST /v1/children/:childId/registrations/:registrationId/payments` in `apps/api/src/routes/fees.ts`, Stripe Payment Sheet confirming on the phone, and webhooks as the record of payment (`specs/013-registration-fees`, ADR 0024). This brief adds checkout for one or more children, a 30-minute hold on each paid place, a US-card check before any charge is confirmed, and the confirmation and receipt messages.

102a owns the checkout-hold tables. Installments are 102b. Refunds are 102c. Discount-code setup is `specs/102d-discount-code-setup/brief.md`. Club extras stay in spec 160.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. Every card charge is a Stripe Connect **direct charge** on the club's connected account. Each charge carries the agreed application fee, after the ADR 0024 amendment. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things. The club is the merchant of record. Families' money does not pass through the platform (rule VIII). Hosted onboarding stays `POST /v1/admin/orgs/:orgId/stripe/connect` and `POST /v1/admin/orgs/:orgId/stripe/sync`. A full payment saves no card. Stripe stays in test mode.
- A2. These writes require a valid `Idempotency-Key`. A missing or invalid key returns 422 `validation_failed` and makes no Stripe call:
  - `POST /v1/orgs/:orgId/checkouts`
  - `POST /v1/children/:childId/registrations/:registrationId/payments` when the `Idempotency-Key` header is present
  During mobile rollout, `POST /v1/children/:childId/registrations/:registrationId/payments` still accepts body `attemptId` when the header is absent. If both are present and differ, 409 `idempotency_conflict`. Preview, status reads, and webhook paths do not take `Idempotency-Key`. At most one reserved, open, or processing PaymentIntent exists per registration and per checkout.
- A3. The client never sends a total. Preview and checkout return server amounts. Clients display those amounts and do not recompute them. A payment request that includes a client-sent total is refused and makes no Stripe call.
- A4. Only US-issued cards are accepted, including wallet cards. The pay step shows that notice next to the card field. The client collects the card without confirming it, using Stripe's deferred-intent flow with a ConfirmationToken, or a PaymentMethod created on the client. The server reads the card country from the ConfirmationToken's `payment_method_preview`, or by retrieving the PaymentMethod on the club's connected account. A non-US country, or an unknown or missing country, returns 422 `card_country_not_supported` before any PaymentIntent is confirmed, and nothing is collected. Only a US card is confirmed by the server. The registration is not marked paid on a refused card. If Stripe then requires bank authentication, the attempt stays `processing`, the hold stays held, and the phone or web completes that authentication step on the same PaymentIntent. The registration is marked paid only after the webhook records success. A failed or abandoned authentication leaves the registration unpaid.
- A5. If the total changes between preview and checkout create, the server returns 409 `price_changed` with the new preview and does not charge until the family confirms the new total. A declined card leaves the registration unpaid and keeps the draft.
- A6. A zero-total registration completes with no card field, no refund disclosure, and no Stripe call. A replay of the same key returns the same completed result.
- A7. Any active linked guardian of every covered child may preview and pay in full. A guardian who pays another guardian's unpaid registration cannot see that other adult's receipts. A caller who is not a guardian of a covered child gets 404 `not_found`. Another club cannot read or reuse a payment.
- A8. Creating a paid checkout starts a **30-minute** hold on each covered division place, before the Stripe call. Preview creates no hold. An idempotent retry returns the original checkout and the original hold expiry. The hold is released only after the server confirms there is no successful or unresolved payment. While a pay attempt is `processing`, the hold stays held and must not expire. 102a owns the checkout-hold tables.
- A9. Passing a processing fee on to families stays off. A server gate, off by default, controls every fee-setting write, preview, and checkout calculation. While the gate is off, checkout adds no family fee, and an attempt to turn pass-through on is refused. `specs/013-registration-fees/spec.md` FR-001 currently says the platform must not add any amount to the fee. That sentence stays in force until the gated option is cleared.
- A10. Before any paid checkout, the family sees the server's refund disclosure. Under Pay on Set 31 rev 1.4.1 screens c01–c12 and c17, the text is "Card processing fees are not refunded." Pay in full (c01 and the other pay-in-full states) also shows "The card processing fee comes out of the club's payout." `{fee_rate}` is not shown on pay-in-full. The payment request stores the disclosure version and the time it was shown. A missing disclosure returns 422 `refund_disclosure_required`. An outdated version returns 409 `refund_disclosure_changed`. Neither error creates a payment. A zero-total registration needs no disclosure.
- A11. **Decision: product owner, 2026-12-29, confirmed by the CTO.** The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives. In a multi-child checkout, this applies per child. Both messages are transactional and still send when optional email is off. Duplicate completion or webhook events send no second copy. The messages carry no medical details, insurance details, document contents, or signed file links. A receipt may show card brand and last four digits, never a full card number.
- A12. Stripe webhooks stay at `POST /stripe/webhooks/payments` and `POST /stripe/webhooks/accounts`, outside `/v1`. Handlers stay signature-verified, idempotent, and tolerant of out-of-order events, by re-fetching Stripe as today (`apps/api/src/payments/webhooks.ts`).
- A13. Card numbers never reach our servers (rule VIII). What we send Stripe stays limited as ADR 0024 lists after the amendment, plus the ConfirmationToken or PaymentMethod id needed for the country check. No child data goes to Stripe. Team Manager and Coach have no access to family checkouts or club payment settings. Parents see payment records only for their own children.
- A14. After Pay, the client polls that same attempt's status: every 2 seconds for 20 seconds, then every 5 seconds up to 2 minutes, and again on tab focus or reconnect. Every poll reads the same attempt and sends no new `Idempotency-Key`. Polling is read-only. The status read is scoped to the paying guardian and to linked guardians of the checkout. Another club, or a caller who is not a linked guardian of the checkout, gets 404 `not_found`.
- A15. If the attempt is still unresolved after 2 minutes, it stays `processing` and the hold stays held. Automatic polling stops. Check status remains and reads the same attempt. The Stripe webhook settles it. A reconciliation job queries Stripe for any attempt still `processing` after 15 minutes. When it settles, the paying guardian gets the receipt, or a "you were not charged" email. Pay is offered again only after the attempt is settled as not charged. A failed status read, going offline, or reaching 2 or 15 minutes never enables Pay.
- A16. One checkout may cover more than one child. Each child has a register or waitlist intent. The response returns a result for each child. One Pay action uses one `Idempotency-Key` for the whole checkout. Only register items take a hold or a charge. A waitlisted child creates no payment. A full division never blocks a sibling. The response is a 200 with a per-child result. A full child has status `full` and a `clubEmail` field. The phone and web apps word the contact message. The same Pay goes ahead for the children whose divisions still have a place. When that club's new-waitlist switch is on, each full child is offered that division's waitlist. The child joins only after the parent confirms. Joining charges no card. When the switch is off, the full child is not offered a waitlist. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30.
- A17. **Decision: Jason Anderson (owner), 2026-12-30.** If every child is in a full division, the response is still a 200. Each child has status `full` and a `clubEmail` field. No Stripe call is made, and nothing is charged. No place is held. The parent sees the checkout result screen, which says none of the children could be registered, with each child marked full. The apps word the contact message from `clubEmail`. The sign-up draft from the earlier steps stays saved, and the parent can come back to it. No registration is created for a full child. The club is not sent a notice. When that club's new-waitlist switch is on, each child is offered the waitlist and joins only after the parent confirms. When the switch is off, no child is offered a waitlist. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions.
- A17b. `clubEmail` is the club's contact email from spec 185, or null. Brief 185 says a season cannot open without a contact email. A season that is already open may still have a null email until an admin sets one. When `clubEmail` is null, the apps show a generic contact-the-club message and no address. The API returns the status and the field. It does not return a built English sentence.
- A18. If a club extra sells out at Pay, checkout create runs the quantity-limit update in the same transaction. If that update fails, the server returns 409 `club_extra_sold_out` with the item id and refreshed totals, creates no charge, and the screen shows the sold-out-on-Pay state. Spec 160 owns extras.
- A19. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Installments, saved cards, and automatic installment 2: `specs/102b-installments/brief.md`.
- Refunds: `specs/102c-refunds/brief.md`.
- Discount-code setup: `specs/102d-discount-code-setup/brief.md`. Spec 164 redeems a stored code at checkout.
- Club extras screens, custom-name validation, sponsor amounts, sign-ups columns, CSV export, and deactivate-versus-delete: spec 160.
- The admin registrations list, document review, and waitlist join or offer flows.
- Turning on live Stripe. That is card #26.
- Pay from Home (card #49).
- Changing `docs/adr/` or `docs/rules.md`.
- Applying anything to a hosted database, staging, or production.
- Destination charges, holding funds, or a platform Stripe balance for family payments.

## What changes

This branch adds briefs only.

The later implementation, after approval:

- **Data:** reuse `app.card_payment`, `app.org_stripe_account`, `app.stripe_event`, `app.begin_card_payment`, and `app.record_card_payment`. Add checkout, hold, idempotency, and disclosure rows. 102a owns the checkout-hold tables. New tables join the persona × table matrix. RLS on, writes only through `app.*` commands.
- **API:** keep the existing guardian pay route, admin Connect and sync, and both webhook paths. Add checkout preview, checkout create, and a read-only pay-attempt status read. A full child is returned as status `full` with `clubEmail` (string or null). New organization-scoped routes use `:orgId` in the path. The server resolves the club from the resource.
- **Screens:** web and phone pay-in-full checkout, the checkout result screen, and the confirmation and receipt messages. The apps word the full-division message from status `full` and `clubEmail`. Card collection uses the deferred-intent or client PaymentMethod path in A4, not phone-side confirmation. Look follows `docs/design.md`.
- **Reuse:** `apps/api/src/payments/stripe-gateway.ts`, the fake gateway, `apps/api/src/routes/stripe.ts`, `apps/api/src/routes/fees.ts`, `packages/contracts` fee and error envelopes, and `startMaintenance` for hold expiry.

## Screens

Set 31 rev 1.4.1. Motion and feedback follow the v1.3 approved interaction spec. Amounts come from the server. The client never sends a total. Mockup text after "Example data." is not UI.

**Required wording.** Under Pay on c01–c12 and c17: "Card processing fees are not refunded." Pay in full: "The card processing fee comes out of the club's payout."

**Web checkout, step 5 (phone uses the same states).** Pay in full, non-US card, processing, checking, paid after checking, not charged, leave prompt, sold out on Pay, card declined, zero total, and multi-child results. A full child is marked full. The apps word the contact message from `clubEmail`, or show a generic contact-the-club message when that field is null. When every child is full, the result screen says none of the children could be registered.

**Messages.** The "your child is registered" confirmation and the payment receipt are two separate messages, with the recipients in A11.

### Edge states

| Id | State | This brief |
|---|---|---|
| d01 | Checking a payment | A14, A15 |
| d02 | Still checking after 30 seconds | A14, A15 |
| d03 | Offline while checking payment | A14, A15 |
| d04 | Unresolved after 2 minutes | A15 |
| d05 | Checking status after 2 minutes | A15 |
| d29 | Club extra sells out at Pay | A18, 409 `club_extra_sold_out` |

## Plan

**Approach.** Keep ADR 0024's account shape. Charges stay on the connected account. Replace phone-side PaymentIntent confirmation with server confirmation after the country check. 102a owns holds.

**US-issued cards.** The client collects the card and does not confirm. The server reads country, refuses a non-US or unknown card with 422 `card_country_not_supported`, and confirms only a US card. A PaymentMethod that belongs to another connected account returns 404 `not_found` or 422 `validation_failed`. If the confirmed US card needs bank authentication, the attempt stays `processing`, the hold stays held, and the phone or web completes that step. Nothing is marked paid until the webhook records success. The security review depends on this path. Stripe stays in test mode.

**Hold.** Checkout create locks the covered divisions, checks capacity, and writes a 30-minute hold in the same transaction, before Stripe. A full child's division takes no hold. Preview does not reserve. Hold expiry runs beside `startMaintenance`. The job never releases a hold whose payment succeeded or is still unresolved.

**Multi-child checkout.** One Pay, one `Idempotency-Key`, a result per child. Register items that can take a place share one PaymentIntent. A full division never blocks a sibling. The response is a 200 with a per-child result: a full child has status `full` and `clubEmail`, and the same Pay goes ahead for the others. The apps word the message. If every child is in a full division, A17 applies. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30.

**Idempotency.** As A2. Store the key, a fingerprint of method, path, and body, and the response, scoped to the signed-in adult and the club.

**Fee gate.** Default off, as A9. This brief states no legal conclusion.

**Email.** **Decision: product owner, 2026-12-29, confirmed by the CTO.** The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives. Apply per child.

**Not built here.** Installments. Refunds. Discount-code setup. Phone-side PaymentIntent confirmation.

### Rules kept

- **I.** New payment and hold tables are club-scoped, RLS on, two clubs in fixtures.
- **II.** Team Manager receives no medical fields. Parents see only their own children's payment records.
- **IV.** Charges, hold release, and fee-setting write audit entries.
- **V.** **Decision: product owner, 2026-12-29, confirmed by the CTO.** Every active linked guardian of the child may pay. The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- **VII.** Optional email stays off until opt-in. Confirmation and receipt mail are transactional.
- **VIII.** Card entry stays in Stripe's components. The club remains merchant of record. The platform does not hold family funds.
- **IX.** Stripe still receives no child data. The ADR 0024 amendment updates the list of what Stripe receives before this build.
- **XIII.** The pay step works on the phone first.

### Tests first

A separate agent writes these before any payment code or migration. Two clubs, two families, two guardians. Tests assert behaviour, not wording or layout.

1. **Idempotency.** Missing `Idempotency-Key` on `POST /v1/orgs/:orgId/checkouts`: 422, no Stripe call. The existing pay route without the header still accepts `attemptId` during rollout. Sequential replay returns the stored response. Concurrent duplicates: one proceeds, the other gets `idempotency_in_progress`. Same key and different body: `idempotency_conflict`.
2. **One open intent.** Two different keys for one unpaid registration or checkout produce one PaymentIntent. A paid item cannot be charged again.
3. **US cards.** A non-US card returns 422 with no confirmation call. An unknown or missing country returns 422. A US card confirms. A tampered PaymentMethod from another account returns 404 or 422. Nothing is collected on a refused card. A US card that needs bank authentication leaves the attempt `processing` and the hold held. The registration is not marked paid until the webhook records success. A failed authentication leaves the registration unpaid.
4. **Hold.** Preview creates no hold. Checkout create holds the place for 30 minutes. A retry with the same key does not hold twice. Expiry releases the place only after Stripe shows no successful or unresolved payment. While an attempt is `processing`, the hold survives past the original expiry.
5. **Zero total.** Completes with no Stripe call. Replay does not create a second registration.
6. **Price change and decline.** A changed total returns `price_changed` and does not charge. A decline leaves the registration unpaid. A client-sent total is refused and makes no Stripe call.
7. **Messages.** The confirmation and the receipt are two separate messages. The confirmation goes to all linked guardians of that child. The receipt goes only to the guardian who paid. A custody restriction limits what a restricted guardian receives. In a multi-child checkout, this is applied per child. Duplicate completion sends no second copy.
8. **Fee gate off.** Default is off. Turning pass-through on is refused. Preview and checkout add no family fee.
9. **Access.** A non-guardian gets 404 `not_found`. Coach and Team Manager cannot open family checkout. Club B cannot read club A's payment. Unauthenticated calls get 401.
10. **Webhooks.** Bad signature refused. Replay of a seen event changes nothing. Reordered events leave the stored state equal to Stripe's current state.
11. **Polling.** Status polls never create a second PaymentIntent and never send a new `Idempotency-Key`. The hold survives past expiry while the attempt is `processing`. Reconciliation settles an attempt still `processing` after 15 minutes.
12. **Multi-child.** One checkout with two children uses one `Idempotency-Key` and returns a result per child. A waitlist item creates no charge. A full division never blocks a sibling. The response is a 200 with a per-child result: the full child has status `full` and `clubEmail`, and the same Pay goes ahead for the others. The response contains no built English contact sentence. A guardian who is not linked to every covered child gets 404 `not_found`. With that club's waitlist switch off, the full child is not offered a waitlist. With the switch on, that child is offered the waitlist and is joined only after the parent confirms.
13. **All children full.** **Decision: Jason Anderson (owner), 2026-12-30.** If every child is in a full division, the response is a 200, each child has status `full` and `clubEmail`, no Stripe call is made, nothing is charged, and no hold is created. The draft stays saved. No club notice is sent. The test asserts no Stripe call is made. A null `clubEmail` is returned as null. With the club switch off, no child is offered a waitlist. With the switch on, each child is offered the waitlist and is joined only after the parent confirms.
14. **Sold out at Pay.** Two checkouts racing for the last unit of an extra: one succeeds, the other gets 409 `club_extra_sold_out`, and no PaymentIntent is created for the loser.

### Security review

The implementation review checks: direct charges only; the agreed application fee only after the ADR 0024 amendment, covering the whole charge, including club extras and the Sponsor a kid contribution, applied per installment, and never refunded; the processing fee and the application fee are different things; server confirmation only after a US-country check; a non-US or unknown card is refused before confirmation; a PaymentMethod from another account is refused; a card that needs bank authentication is not marked paid until the webhook records success; no card data on our servers; no family funds on the platform; webhook signatures; idempotency and one open intent; the hold cannot be released while a payment is successful or unresolved; status polling is read-only and scoped; the client never sends a total; confirmation and receipt are two separate messages with the A11 recipients; custody restrictions limit a restricted guardian; no child data sent to Stripe; logs omit secrets; RLS and the persona matrix on every new table; two-club denial. Stripe stays in test mode.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for the fees area, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

## Open questions

- The ADR 0024 amendment is an owner action and must land before this build. This brief does not write it.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the pay-in-full and hold slice of card #2.
- [x] Full-division result is status `full` plus `clubEmail`. Apps word the message. All-full answers for card #64 recorded. Depends on spec 185.
- [x] Jason Anderson (owner), 2026-12-30: all-full checkout, waitlist confirm, and the per-club switch recorded as decided. Bank authentication state added. Brief 185 cited for the no-email case.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Installments: `specs/102b-installments/brief.md`.
- Refunds: `specs/102c-refunds/brief.md`.
- Discount-code setup: `specs/102d-discount-code-setup/brief.md`.
- Club extras: spec 160.
- Live-money switch (card #26).
- Pay from Home (card #49).
- ADR 0024 wording, in a separate owner-approved ADR change.
