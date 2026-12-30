# 102 — Registration checkout payments

**Lane:** full — money (fees, charges, refunds, Stripe), who can read whose data, children's registration records, messages and consent, and audit (`docs/rules.md` risky areas; principles I, IV, V, VII, VIII, IX).

**Card:** #2. Spec folder `specs/102-registration-checkout`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Approval:** waiting. Items under **Owner decisions (recorded)** are settled rules for this brief.

## What and why

A guardian pays a club's registration fee in the app. Today that path is one child, one season fee, one card payment: `POST /v1/children/:childId/registrations/:registrationId/payments` in `apps/api/src/routes/fees.ts`, Stripe Payment Sheet, and webhooks as the record of payment (`specs/013-registration-fees`, ADR 0024). Card #2 asks clubs to finish the money side of sign-up, including paying in two parts.

This brief covers checkout payment: direct charges on the club's Stripe account, one open payment at a time, two installments, US-issued cards, refunds, a 30-minute checkout hold, and a server gate that keeps any added family fee off until that option is cleared. Club extras and sponsor amounts belong to a separate brief, spec 160. This brief only notes how those amounts sit on a checkout and a refund; it does not specify extras. Discount-code setup stays on card #2 unless the owner widens this slice.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. Every card charge is a Stripe Connect **direct charge** on the club's connected account (ADR 0024). Each charge carries the agreed application fee. The club is the merchant of record. Families' money does not pass through the platform (rule VIII). Hosted onboarding stays `POST /v1/admin/orgs/:orgId/stripe/connect` and `POST /v1/admin/orgs/:orgId/stripe/sync`. A full payment saves no card.
- A2. Payment, checkout, pay-balance, and refund writes require a valid `Idempotency-Key`. A missing or invalid key returns 422 `validation_failed` and makes no Stripe call. The existing pay-start in `apps/api/src/routes/fees.ts` (the `attemptId` row, Stripe idempotency key, and replay of the same PaymentIntent) is reused and extended. At most one reserved, open, or processing PaymentIntent exists per registration, per checkout, and per installment.
- A3. A family may pay in full or in two equal installments **30 days** apart. Each installment is its own direct charge, and each carries the agreed application fee. Any leftover cent from the split sits on the first installment. The two installment amounts add back to the registration total. Clients display the server amounts and do not recompute them. The client never sends a total. A full payment saves no card. Installment 1 saves the card on the club's connected account only after stored consent.
- A4. Only US-issued cards are accepted, including wallet cards. The pay step shows that notice next to the card field. The server reads `payment_method.card.country` at checkout and again before installment 2. Any other country, or a missing country, returns 422 `card_country_not_supported`. Funds are not collected and the registration is not marked paid.
- A5. If the total changes between preview and checkout create, the server returns 409 `price_changed` with the new preview and does not charge until the family confirms the new total. A declined card leaves the registration unpaid and keeps the draft.
- A6. A zero-total registration completes with no card field, no refund disclosure, and no Stripe call. A replay of the same key returns the same completed result and does not redeem a discount twice.
- A7. Any active linked guardian of every covered child may preview, pay in full, pay a remaining balance, or pay a failed installment. A guardian who pays another guardian's unpaid registration cannot see that other adult's saved cards or receipts. A caller who is not a guardian of a covered child gets 404 `not_found`. Another club cannot read or reuse a payment.
- A8. Creating a paid checkout starts a **30-minute** hold on each covered division place, before the Stripe call. Preview creates no hold. An idempotent retry returns the original checkout and the original hold expiry. The hold is released only after the server confirms there is no successful or unresolved payment. A paid first installment keeps the place counted. While a pay attempt is `processing`, the hold stays held and must not expire.
- A9. Passing a processing fee on to families stays off. A server gate, off by default, controls every fee-setting write, preview, checkout, and installment calculation. While the gate is off, checkout adds no family fee, and an attempt to turn pass-through on is refused. `specs/013-registration-fees/spec.md` FR-001 currently says the platform must not add any amount to the fee. That sentence conflicts with a later gated pass-through option. The gated option, once cleared, updates FR-001. Until then FR-001's "no extra amount on the family's charge" stays in force for the build.
- A10. Before any paid checkout or pay-balance, the family sees the server's refund disclosure. Under Pay on Set 31 rev 1.4 screens c01–c12 and c17, the text is "Card processing fees are not refunded." Pay in full (c01 and the other pay-in-full states) also shows "The card processing fee comes out of the club's payout." Installments (c02–c04, c17) show "The card processing fee ({fee_rate} per charge) comes out of the club's payout." `{fee_rate}` is filled from a server-provided value. The payment request stores the disclosure version and the time it was shown. A missing disclosure returns 422 `refund_disclosure_required`. An outdated version returns 409 `refund_disclosure_changed`. Neither error creates a payment. A zero-total registration needs no disclosure.
- A11. An org admin of that club may issue a full or partial refund. A refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. Refundable is computed per charge on the server from the saved charge record, after earlier completed and pending refunds on that charge. A request above that amount returns 422 `refund_exceeds_refundable` with `refundableCents`, without calling Stripe. A missing, zero, negative, or non-integer amount returns 422 `validation_failed`. If the charge's actual fees cannot yet be read, the server returns 409 `payment_processing`. A repeated refund with the same key returns the original result and does not refund twice. Refunds never return the agreed application fee. The server omits `refund_application_fee`.
- A12. A full refund of the paid charges cancels an unpaid installment 2, including a scheduled, retrying, or waiting-for-authentication installment, and suppresses any unsent failed-installment notice. Example: a family paid installment 1 of 2 and gets a full refund; installment 2 is cancelled. The child is removed from the roster and the division place is freed. Capacity usage drops by one. Once the new waitlist exists, that freed place is available for the next waitlist offer.
- A13. Related to spec 160, not specified here: extras and sponsor amounts are charged in full with installment 1 and refunded per ledger line. A custom name on an extra is its own order line under that item. Custom-name validation, sign-ups columns, CSV export, and deactivate-versus-delete rules belong to spec 160.
- A14. Registration confirmation and payment receipt emails go only to the guardian who registered and paid, not to every linked guardian. Those emails are transactional and still send when optional email is off. Duplicate completion or webhook events send no second copy. The emails carry no medical details, insurance details, document contents, or signed file links. A receipt may show card brand and last four digits, never a full card number. A paid-in-full receipt and an installment-1 receipt show a custom-name line under its item when that extra was ordered.
- A15. Stripe webhooks stay at `POST /stripe/webhooks/payments` and `POST /stripe/webhooks/accounts`, outside `/v1`. Handlers stay signature-verified, idempotent, and tolerant of out-of-order events, by re-fetching Stripe as today (`apps/api/src/payments/webhooks.ts`).
- A16. Card numbers never reach our servers (rule VIII). What we send Stripe stays limited as ADR 0024 lists, plus the agreed application fee on each direct charge and the saved-card fields needed for installment 2. No child data goes to Stripe. Team Manager and Coach have no access to family checkouts, balances, or club payment settings. Parents see payment records only for their own children.
- A17. Web checkout, refund, and email screens follow the states in **Screens** below. Phone checkout uses the same states. Look follows `docs/design.md`.
- A18. After Pay, the client polls that same attempt's status: every 2 seconds for 20 seconds, then every 5 seconds up to 2 minutes, and again on tab focus or reconnect. Every poll reads the same attempt and sends no new `Idempotency-Key`. Polling is read-only. The status read is scoped to the paying guardian and to linked guardians of the checkout. Another club, or a caller who is not a linked guardian of the checkout, gets 404 `not_found`.
- A19. If the attempt is still unresolved after 2 minutes, it stays `processing` and the hold stays held. Automatic polling stops. Check status remains and reads the same attempt. The Stripe webhook settles it. A reconciliation job queries Stripe for any attempt still `processing` after 15 minutes. When it settles, the paying guardian gets the receipt, or a "you were not charged" email. Pay is offered again only after the attempt is settled as not charged. A failed status read, going offline, or reaching 2 or 15 minutes never enables Pay.
- A20. After a refund returns 409 `payment_processing`, the client re-checks refund eligibility every 5 seconds for up to 2 minutes while the drawer is open, and again when the drawer is reopened. Confirm stays disabled until the server says the charge is refundable. If it is still blocked after 2 minutes, the drawer shows a pending state that asks the admin to try again shortly. The client never auto-retries a refund. A refund is sent only on an explicit admin action, with its `Idempotency-Key`.
- A21. One checkout may cover more than one child. Each child has a register or waitlist intent. The response returns a result for each child. One Pay action uses one `Idempotency-Key` for the whole checkout. Only register items take a hold or a charge. A waitlisted child creates no payment. If any register child's division is full, the checkout creates nothing.
- A22. If a club extra sells out at Pay, checkout create runs the quantity-limit update in the same transaction. If that update fails, the server returns 409 `club_extra_sold_out` with the item id and refreshed totals, creates no charge, and the screen shows the sold-out-on-Pay state.
- A23. Installment 2 is charged automatically at day 30, then retried on days +1, +3, and +5. Before each attempt, the server reconciles with Stripe and reuses the same PaymentIntent. After the last failure, only the Org Admin is alerted and the child stays on the roster. A succeeded installment 2 is never charged again.
- A24. Installment consent uses the same text on Set 31 rev 1.4 screens c02, c03, c04, and c17. The checkbox reads "I authorize {club_name} to charge this card automatically for installment 2 of {installment_2_amount} on {installment_2_date} (30 days later). Installment 2 covers the registration balance only." The helper reads "Required for the 2-installment plan." When the box is unchecked on c04, the error reads "Check this box to use the 2-installment plan, or choose Pay in full." `{club_name}`, `{installment_2_amount}`, and `{installment_2_date}` are filled from server-provided values. The consent control starts unchecked. Missing consent returns 422 `off_session_consent_required`. A stale consent version or time returns 409 `off_session_consent_changed`. Neither error creates a payment.
- A25. Refund confirm screens f07, f08, f19, and f28 show these line items, with amounts filled from server-provided values: "Card processing fee kept by {club_name} (not refundable)"; "Sponsor a kid contribution, kept by the club"; "Returned to family". f07 and f28 also show "Installment 2 {amount} canceled, won't be charged". f07 and f19 also show "The family paid {amount_paid} for installment 1." and "That charge's card processing fee is {fee_amount}." The rule line "Card processing fees are not refunded." appears on those confirm screens. f07 and f28 also show "A full refund cancels any unpaid second installment."
- A26. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Specifying club extras, custom-name validation, sponsor amounts, sign-ups columns, CSV export, deactivate-versus-delete, or discount-code admin. Those belong to spec 160 and to later work on card #2. This brief only records that extras and sponsor amounts are charged in full with installment 1, that a custom name is its own line under its item, and that a refund returns what was paid on that charge minus that charge's processing fee, and that the Sponsor a kid contribution is never refunded.
- The admin registrations list, document review, and waitlist join or offer flows. A full refund still frees the place as A12 says; offering that place waits for the waitlist slice.
- Turning on live (real-money) Stripe. That is card #26.
- Pay from Home (card #49).
- Changing `docs/adr/` or `docs/rules.md` in this brief. ADR 0024 is amended for the agreed application fee on each direct charge. That amendment is the owner's ADR change. The gateway unit test that asserts no application fee, and the admin wording that says the app takes nothing, change with it. This brief does not edit those files.
- Applying anything to a hosted database, staging, or production.
- Destination charges, holding funds, or a platform Stripe balance for family payments.
- Non-card methods. Existing cash and pay-later marks stay as they are.

## What changes

This branch adds only this file.

The later implementation, after approval:

- **Data:** reuse `app.card_payment`, `app.org_stripe_account`, `app.stripe_event`, `app.begin_card_payment`, and `app.record_card_payment`. Add checkout, hold, installment, idempotency, disclosure, and saved-card consent rows. New tables join the persona × table matrix. RLS on, writes only through `app.*` commands. Exact columns are fixed in the implementation plan after approval.
- **API:** keep the existing guardian pay route, admin Connect and sync, and both webhook paths. Add checkout preview and create, pay-balance for a remaining installment, a read-only pay-attempt status read, and an org-admin refund read and write. New organization-scoped routes use `:orgId` in the path. Existing child payment routes keep their paths. The server resolves the club from the resource. The API does not read organization or active-role headers.
- **Screens:** web and phone checkout, web refunds, and the confirmation, receipt, and refund emails, as described under **Screens**. Reuse the existing Payment Sheet path in `apps/mobile/src/features/fees`. Look follows `docs/design.md`. No new shared component unless a later approved brief names it. Refunds for this slice may be web-only; the phone still lets a guardian pay.
- **Reuse:** `apps/api/src/payments/stripe-gateway.ts`, the fake gateway, `apps/api/src/routes/stripe.ts`, `apps/api/src/routes/fees.ts`, `packages/contracts` fee and error envelopes, and `startMaintenance` in the API process for hold expiry and the installment scheduler.

## Screens

These are the checkout, refund, and email states this brief covers. The screens come from the Set 31 rev 1.4 approved screen set. Motion and feedback follow the v1.3 approved interaction spec. Amounts, rates, dates, and the club name on the screens come from the server. The client never sends a total. While fee pass-through is off, family checkout, consent, success, and receipt screens show no added fee line. A pass-through-on layout stays unused until that option is cleared. Mockup text after "Example data." is a designer note and is not UI.

**Required wording (Set 31 rev 1.4).** Placeholders are filled from server-provided values.

- Under Pay on c01–c12 and c17: "Card processing fees are not refunded."
- Pay in full (c01 and the other pay-in-full states): "The card processing fee comes out of the club's payout."
- Installments (c02–c04, c17): "The card processing fee ({fee_rate} per charge) comes out of the club's payout."
- Consent checkbox on c02, c03, c04, and c17: "I authorize {club_name} to charge this card automatically for installment 2 of {installment_2_amount} on {installment_2_date} (30 days later). Installment 2 covers the registration balance only."
- Consent helper on those same screens: "Required for the 2-installment plan."
- Consent error on c04 when the box is unchecked: "Check this box to use the 2-installment plan, or choose Pay in full."
- Refund confirm line items on f07, f08, f19, and f28: "Card processing fee kept by {club_name} (not refundable)"; "Sponsor a kid contribution, kept by the club"; "Returned to family".
- Refund confirm line on f07 and f28 only: "Installment 2 {amount} canceled, won't be charged".
- Refund confirm summary lines on f07 and f19: "The family paid {amount_paid} for installment 1."; "That charge's card processing fee is {fee_amount}."
- Refund confirm rule line: "Card processing fees are not refunded."
- Refund confirm rule line on f07 and f28 only: "A full refund cancels any unpaid second installment."

**Web checkout, step 5 (phone uses the same states).** Step labels stay Programs & Athletes, Contacts, Athlete Details, Waivers & E-Sign, Payment & Checkout.
- Pay in full (c01 and the other pay-in-full states): order summary, pay-in-full selected, US-card notice, Stripe's card field, Pay, and the pay-in-full notes in A10.
- Two installments, consent unchecked (c02): installment 1 due now, installment 2 due in 30 days, consent box empty, with the A24 checkbox and helper. Pay stays blocked until consent is given.
- Two installments, consent given (c03): the same summary with consent accepted, using the same A24 text.
- Consent missing or stale (c04): the A24 error on the consent control; no payment starts.
- Second guardian installment checkout (c17): the same A24 consent text, without the other guardian's saved card or receipts.
- Non-US card: the US-card error next to the card field; registration stays unpaid.
- Processing: Pay disables on the first tap. After a short wait the button shows that payment is processing, and a helper asks the family not to refresh or close the page. Order controls lock. The browser asks before leaving. Leaving does not cancel the payment.
- Checking: if the result is unknown, the screen says it is checking whether the payment went through, and asks the family not to pay again. Pay stays disabled. The spinner and status stay mounted between polls; an unchanged or failed poll does not restart the screen. After 30 seconds the text says it is still checking, and Check status reads the same attempt. If the browser goes offline, checking pauses and resumes on reconnect. After 2 minutes, if still unresolved, the screen says the result cannot be confirmed yet and to check email before trying again. The main spinner stops. Check status remains and shows Checking while that read runs. Pay stays disabled. Returning to checkout reads the server and opens the current state: processing, paid, or not charged.
- Paid after checking: the screen says the payment went through and offers See confirmation. It does not advance on its own.
- Not charged: the screen says no charge was made, unlocks the controls, and offers Pay again. Retrying the same amount, plan, and card reuses the same `Idempotency-Key`. Changing amount, plan, or card starts a new key.
- Leave prompt: while processing or checking, the browser leave prompt is shown. It is removed when the attempt settles.
- Sold out on Pay: checkout create returns 409 `club_extra_sold_out`. No charge. Processing stops, the leave prompt clears, and step 5 returns with a banner naming the item that sold out. Totals update from the response. Success is not shown, and payment is not retried on its own.
- Card declined, and a generic payment error: a retryable message; the draft stays.
- Card-field validation, loading, empty, generic error, and permission denied.
- Second guardian: covered by c17 above.
- Success, paid in full, and success, installments: what was paid now, and what remains due later. Confirmation replaces checkout in history rather than stacking a second page.
- Zero total: no card field, no Pay charge, a complete-registration action, and a confirmation that nothing was charged. Completing uses the same processing guard as Pay.

Club extras and sponsor amounts, when spec 160 lands, appear on this step; this brief does not specify those controls. Sold-out-on-pay still applies to any item this checkout can sell. If a custom name is turned off and on again in the same session, the typed name is kept; paying while the toggle is off does not save the name. Deactivate and Reactivate for extras belong to spec 160. Pay stays clickable so the page can check a custom Sponsor a kid amount. The server rejects an invalid contribution with 422 `validation_failed` before any Stripe call. Spec 160 owns those details.

**Admin refunds (web).** Org Admin only. Coach, Team Manager, Parent, and League Admin see permission denied.
- Refund drawer, full: each paid charge, the amount paid, the processing fee kept, any non-refundable sponsor contribution kept, and the refundable amount.
- Refund drawer, partial: the same figures, with a partial amount the admin can enter. The sponsor contribution stays kept on a partial refund.
- Confirm full refund on an installment plan (f07, f28): the A25 line items and rule lines. f07 also shows the A25 summary lines. The child is removed from the division and the place opens.
- Confirm partial refund (f08, f19): the A25 line items that apply to that charge, and what remains refundable. f19 also shows the A25 summary lines.
- Over-cap error: the entered amount is above refundable; the screen shows the remaining refundable amount and does not call Stripe. If the server later returns `refund_exceeds_refundable`, the same error uses the server's `refundableCents`.
- In flight: Confirm becomes Refunding. Close, Escape, and Back are ignored until the request settles or falls back to reading status. Repeated Confirm does nothing.
- Ten-second fallback: if the result is still unknown after 10 seconds, or the request times out, the drawer shows refund pending and reads the existing refund status once. It does not resend the refund. Unknown is not shown as failed.
- After 409 `payment_processing`: an inline banner says the payment is still processing and refunds open once it settles. Confirm stays disabled. Close stays available. Amounts stay as entered. Eligibility is re-checked as A20 says. Unchanged checks do not change the banner. Confirm is enabled only when the server says the charge is refundable, and the refund is not sent until the admin confirms. After 2 minutes still blocked, the banner asks the admin to try again shortly. Reopening always checks eligibility again and keeps Confirm disabled until that check returns.
- Dirty close: if the admin typed an amount or reason and tries to close before submitting, the drawer asks Keep editing or Discard.
- Pending, failed with retry, completed full (installment 2 cancelled, child removed), and completed partial. Reopening the drawer shows the current status.

**Emails.** One primary action per email. Header names the club first. Footer has the club contact. Confirmation and receipts go only to the guardian who registered and paid.
- Registration confirmation, with a way to view the registration.
- Receipt, paid in full. When a custom name was ordered, that name is its own line under its item.
- Receipt, installment 1 of 2, including the later installment amount and date. When a custom name was ordered, that name is its own line under its item. A text link may offer to manage the payment method; the primary action stays View receipt.
- Receipt, installment 2 charged.
- Installment 2 failed, with a signed-in action to update the card.
- Partial refund issued, and full refund issued. Both show the processing fee kept and not refunded, and any sponsor contribution kept. The full-refund email says the child is removed and the place opens, and that an unpaid second installment is cancelled.

Waitlist emails are out of this brief.

### Edge states in this brief

The rev 1.4 approved screen set adds edge states. This table maps the ones that belong to checkout, refunds, or emails. Other states belong to spec 160 or to the registration brief.

| Id | State | This brief |
|---|---|---|
| d01 | Checking a payment | A18, A19 |
| d02 | Still checking after 30 seconds | A18, A19 |
| d03 | Offline while checking payment | A18, A19 |
| d04 | Unresolved after 2 minutes | A19 |
| d05 | Checking status after 2 minutes | A19 |
| d14 | Refunding a full refund | A11, A20 |
| d15 | Refunding a partial refund | A11, A20 |
| d16 | Refund refused because the payment is still processing | A20, 409 `payment_processing` |
| d17 | Refund timeout, pending | A11, A20 |
| d29 | Club extra sells out at Pay | A22, 409 `club_extra_sold_out` |

## Owner decisions (recorded)

These are settled rules for this brief. The build still waits for brief approval.

1. **Recorded before Dec 29, 2026.** Each installment is its own direct charge, and each carries the agreed application fee. ADR 0024 is amended accordingly. That amendment is the owner's ADR change. `apps/api/test/unit/stripe-gateway-requests.test.ts` currently asserts that no application fee is sent, and `apps/mobile/src/features/fees/adminWording.ts` currently tells admins the app takes nothing. Both change with the ADR amendment. FR-001 of spec 013 also says the platform must not take an application fee; that sentence changes with the same implementation.

2. **Recorded Dec 29, 2026.** Installment 2 is charged automatically at day 30, then retried on days +1, +3, and +5. After the last failure, only the Org Admin is alerted and the child stays on the roster. This supersedes `docs/registration-plan.md` decision 3 for this flow.

   At installment 1, the card is saved on the club's connected account with stored consent (`setup_future_usage: off_session`). The consent control starts unchecked and uses the A24 text, with `{club_name}`, `{installment_2_amount}`, and `{installment_2_date}` filled from server-provided values. It must be accepted before payment. Missing consent returns 422 `off_session_consent_required`. A stale consent version or time returns 409 `off_session_consent_changed`. Neither error creates a payment. Full payment saves no card.

   Installment 2 is charged off-session from an idempotent scheduler in the API process beside `startMaintenance`, using the same one-open-PaymentIntent guard.
   - Before each attempt, reconcile with Stripe and reuse the same PaymentIntent.
   - A permanent card decline stops automatic retries at once and sends a signed-in pay link.
   - If the bank requires authentication, pause automatic charges and send the paying guardian a signed-in link to complete the same PaymentIntent. The link grants no access without sign-in.
   - After the last retry fails, alert the Org Admin only. The child stays on the roster. Eligibility does not change. The manual pay-balance flow stays available.
   - A succeeded installment 2 is never charged again, including after a scheduler rerun or a duplicate webhook.

3. **Recorded Dec 29, 2026.** A refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. This holds even while fee pass-through is off. Refundable is computed per charge on the server from the saved charge record, after earlier completed and pending refunds on that charge. Example: a family paid installment 1 of 2 and gets a full refund; they get installment 1 back minus its processing fee and minus the sponsor contribution, and installment 2 is cancelled. A request above the refundable amount returns 422 `refund_exceeds_refundable` with `refundableCents`. Refunds never return the agreed application fee. The server omits `refund_application_fee` and does not refund that fee separately. A client field that tries to change this returns 422 `validation_failed`. Spec 160 owns the sponsor-contribution ledger line; this brief only uses that structure on refunds.

## Plan

**Approach.** Keep ADR 0024's account shape: one connected account per club, `dashboard: "full"`, Stripe collects fees and owns losses, hosted onboarding. Charges stay on the connected account. Reuse the existing pay-start, webhook re-fetch, and Connect routes. Extend the same payment reservation to checkout and to each installment. Do not rebuild webhooks or onboarding. Do not add a second payment stack.

**Direct charges.** `createPaymentIntent` already sets `stripeAccount` to the club's account. Checkout and installment charges use that same call, and each charge carries the agreed application fee. The platform does not receive the family's payment into its own account.

**Hold.** Checkout create locks the covered divisions, checks capacity, and writes a 30-minute hold in the same transaction, before Stripe. Preview does not reserve. Hold expiry runs in the API process beside `startMaintenance`. The job never releases a hold whose payment succeeded or is still unresolved; it reconciles with Stripe first. While an attempt is `processing`, the hold stays held even after the original 30 minutes. A paid first installment keeps counting.

**Multi-child checkout.** One checkout may cover more than one child. Each item is register or waitlist. Preview and create return a result per child. One Pay action uses one `Idempotency-Key`. Register items share one PaymentIntent. Waitlist items create no charge. The one-open-PaymentIntent rule covers every registration in that checkout.

**Sold out at Pay.** Inside checkout create, the server updates the extra's remaining quantity with a conditional update that succeeds only while stock remains. If that update fails, the transaction rolls back, no PaymentIntent is created, and the API returns 409 `club_extra_sold_out` with `itemId` and the refreshed totals. The client shows the sold-out-on-Pay state.

**Pay-attempt polling.** Add a read-only status endpoint for the attempt. The client polls that same attempt on the schedule in A18. No poll, Check status, focus, reconnect, or reload creates a PaymentIntent or a new idempotency key. After 2 minutes unresolved, automatic polling stops; Check status remains; the attempt stays `processing`. The webhook settles it. After 15 minutes still `processing`, the reconciliation job queries Stripe, settles the attempt, and sends exactly one receipt or one not-charged email. Pay returns only after not charged.

**Idempotency and one open PaymentIntent.** Require `Idempotency-Key` on payment, checkout, pay-balance, and refund writes. Store the key, a fingerprint of method, path, and body, and the response, scoped to the signed-in adult and the club, and re-check authorization before a replay. The same key and the same request return the stored response; the client secret is read again from Stripe. The same key with a different request returns 409 `idempotency_conflict` and does nothing. A duplicate while the first request is still running returns 409 `idempotency_in_progress` with `Retry-After`. During mobile rollout, the existing pay route may still accept body `attemptId` when the header is absent; if both are present and differ, 409 `idempotency_conflict`. Both paths use the same guard.

At most one reserved, open, or processing PaymentIntent exists per registration, checkout, or installment. A different key for the same unpaid item returns the existing PaymentIntent. If Stripe reports it paid, 409 `already_paid` (today's `fee_already_paid` stays on the existing route until that route is aligned). If it is processing, 409 `payment_processing`. If an overlapping checkout, amount, or plan differs, 409 `payment_in_progress`, with no other family's data. Only a guardian of every covered registration may receive a reused client secret. If Stripe reports the previous intent canceled, release the reservation and create a replacement only if payment is still owed. If the Stripe result is unknown, retry or reconcile the same reservation; do not open a second intent. Paying installment 1 releases that reservation so installment 2 can open its own.

**Installments.** After discounts that this slice actually applies, split the registration total into two equal parts, leftover cent on the first. Each installment is its own direct charge and carries the agreed application fee. The server stores the split. Changing a club setting later does not rewrite a saved plan. The client never sends a total. Installment 2 is charged automatically at day 30, then retried on days +1, +3, and +5, as recorded above. Consent and checkout notes use the Set 31 rev 1.4 strings in A10 and A24.

**US-issued cards.** Show that only US-issued cards are accepted, next to the card field. The server checks country at checkout and again for installment 2, including a replacement card. A rejected card returns 422 `card_country_not_supported`. A client-only check is not enough.

**Fee gate.** Add a club flag for passing a fee to families, default false, plus a server gate that starts off. While the gate is off, preview, checkout, installment amounts, and receipts add no family fee, and an attempt to turn pass-through on is refused. FR-001 is updated only as A9 describes, and only when that option is cleared. This brief states no legal conclusion.

**Refunds.** Org admin of that club only. A refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. Refundable is computed per charge on the server from the saved charge record. A request above that amount returns 422 `refund_exceeds_refundable` with `refundableCents`. Full refund of installment 1 cancels unpaid installment 2, removes the child from the roster, frees the division place, and drops capacity usage by one. Repeated refund requests with the same key do not create another refund. Webhook refund state still comes from the re-fetched charge, as ADR 0024 already requires. Confirm screens use the Set 31 rev 1.4 strings in A25, filled from server-provided values. Extras and sponsor amounts, when spec 160 lands, are charged in full with installment 1 and refunded per ledger line; this brief does not specify those lines.

**Spec 160 server rules this checkout depends on.** Spec 160 owns these; they are stated here so checkout and refunds stay consistent.
- Deactivate and Reactivate apply only to an extra that already has orders. Deactivate hides it from new sign-ups. Existing orders, receipts, refunds, and the extras export keep it. Reactivate shows it to families again.
- An extra with no orders is removed. The remove response includes an undo token. Undo restores that same item. If restore fails, the item stays removed and the client may retry restore once. A second failure leaves it removed; the admin adds it again. Restore of an already restored item succeeds and changes nothing. Restore of an unknown or foreign item returns 404 `not_found`.
- The extras CSV export is Org Admin only. A bad filter returns 422 `validation_failed`. Another club or a non-admin returns 404 `not_found`. If the file cannot be created, the API returns 500 `internal` and the client keeps the filters and offers Retry. Fully refunded orders stay out of the bag-order export.

**Email.** Confirmation and receipt mail goes only to the guardian who registered and paid. Failed-installment mail goes to the paying guardian on each failed attempt. After the last retry, only the Org Admin is alerted.

**Webhooks.** Keep both host-root paths. Verify the signature on the raw body. Store each event id. Re-fetch current Stripe state under the payment or account lock so order does not matter. Unknown accounts or payments are acknowledged and recorded as ignored.

**Not built here.** A second webhook tree under `/v1`. Destination charges. Card fields in our forms. Logging of card data, client secrets, or webhook bodies.

### Rules kept

- **I.** New payment tables are club-scoped, RLS on, two clubs in fixtures. Cross-tenant reads and writes fail.
- **II.** Team Manager receives no medical fields from this change. Parents see only their own children's payment records. No team directory is added.
- **IV.** Charges, refunds, fee-setting, hold release, roster removal after a full refund, consent for a saved card, and installment cancel write audit entries. Application roles cannot edit audit rows.
- **V.** Every active linked guardian of the child may pay. Access is not routed through another guardian's saved card or receipt. Confirmation and receipt mail still go only to the guardian who registered and paid.
- **VII.** Saving a card for installment 2 stores the wording version, time, and adult. Optional email stays off until opt-in. Confirmation, receipt, refund, and failed-installment mail are transactional.
- **VIII.** Card entry stays in Stripe's sheet. The club remains merchant of record. The platform does not hold family funds.
- **IX.** Stripe still receives no child data. ADR 0024's list is updated in the implementation for the agreed application fee and the saved-card fields installment 2 needs.
- **XIII.** The pay step works on the phone first.

### Tests first

A separate agent writes these before any payment code or migration. Two clubs, two families, two guardians. Tests assert behaviour, not wording or layout.

1. **Split.** Two equal installments; leftover cent on the first; the two parts add back to the registration total. Each installment is its own direct charge and carries the agreed application fee.
2. **Idempotency.** Missing key: 422, no Stripe call. Sequential replay of the same key returns the stored response and creates no second PaymentIntent. Concurrent duplicates: one proceeds, the other gets `idempotency_in_progress`. Same key and different body: `idempotency_conflict`, no charge. Replay after a Stripe timeout recovers the same intent.
3. **One open intent.** Two different keys for one unpaid registration, checkout, or installment produce one PaymentIntent. A paid item cannot be charged again. Overlapping checkouts do not open a second charge. Another club cannot read or reuse the stored response. Only a guardian of every covered registration receives a reused secret.
4. **US cards.** A US card succeeds. A non-US card, unknown country, and a non-US wallet card are refused at checkout with `card_country_not_supported`, without completing registration. Repeat the country check before installment 2, including a replacement card.
5. **Hold.** Preview creates no hold. Checkout create holds the place for 30 minutes. A retry with the same key does not hold twice. Expiry releases the place only after Stripe shows no successful or unresolved payment. A paid first installment keeps the place counted. While an attempt is `processing`, the hold survives past the original expiry.
6. **Zero total.** Completes with no Stripe call. Replay does not create a second registration.
7. **Price change and decline.** A changed total returns `price_changed` and does not charge. A decline leaves the registration unpaid and keeps the draft. A payment request that includes a client-sent total is refused and makes no Stripe call.
8. **Refunds.** A refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. This holds even while fee pass-through is off. Refundable is computed per charge from the saved charge record. A request above that amount returns 422 `refund_exceeds_refundable` with `refundableCents` and makes no Stripe call. `refund_application_fee` is not sent. A full refund after installment 1 cancels unpaid installment 2, removes the child from the roster, frees the division place, and drops capacity usage by one. A later scheduler run, retry, or pay-link does not charge a canceled installment. Duplicate refund events do not refund twice. Refund eligibility carries the server values that fill `{club_name}`, `{amount}`, `{amount_paid}`, and `{fee_amount}`. When spec 160 exists, extras and sponsor amounts refund per ledger line; those tests belong to that brief.
9. **Email.** Confirmation and receipt go only to the guardian who registered and paid. The other linked guardian does not receive them. Duplicate completion sends no second email.
10. **Fee gate off.** Default is off. Turning pass-through on is refused. Preview, checkout, installments, and receipts add no family fee. A separate test asserts each direct charge sends the agreed application fee. The existing "never sends `application_fee_amount`" test changes with the ADR 0024 amendment.
11. **Access.** A non-guardian, including an admin of the same club on a family pay route, gets 404 `not_found`. A co-guardian paying a balance cannot read the other guardian's saved card or receipt. Coach and Team Manager cannot open family checkout or club payment settings. Club B cannot refund or read club A's payment. Unauthenticated calls get 401.
12. **Webhooks.** Bad signature refused. Replay of a seen event changes nothing. Reordered events leave the stored state equal to Stripe's current state.
13. **Installment 2.** No charge before day 30. Exactly one charge when due. Retries on days +1, +3, and +5. After the last failure, only the Org Admin is alerted, the child stays on the roster, and eligibility is unchanged. Authentication required sends a signed-in pay link and stops automatic charges. Missing consent creates no installment checkout. Preview and checkout responses carry the server values that fill `{club_name}`, `{installment_2_amount}`, `{installment_2_date}`, and `{fee_rate}`.
14. **Polling.** Status polls never create a second PaymentIntent and never send a new `Idempotency-Key`. Cross-tenant and non-guardian reads of the attempt return 404 `not_found`. The hold survives past expiry while the attempt is `processing`. Reconciliation settles an attempt still `processing` after 15 minutes and sends exactly one receipt or one not-charged email. Pay is offered again only after not charged.
15. **Refund 409.** After `payment_processing`, the drawer re-checks eligibility and does not auto-retry the refund. Confirm enables only when the server says the charge is refundable. Reopening checks again. A later refund still needs an explicit admin action and its own `Idempotency-Key`.
16. **Multi-child.** One checkout with two children uses one `Idempotency-Key` and returns a result per child. A waitlist item creates no charge. A full register division creates no checkout. A guardian who is not linked to every covered child gets 404 `not_found`.
17. **Sold out at Pay.** Two checkouts racing for the last unit of an extra: one succeeds, the other gets 409 `club_extra_sold_out` with the item id and refreshed totals, and no PaymentIntent is created for the loser.

### Security review

The implementation review checks: direct charges only; each charge carries the agreed application fee; no card data on our servers; no family funds on the platform; webhook signatures; idempotency and one open intent under concurrency; US-card check on the server at both points; the hold cannot be released while a payment is successful or unresolved, including past the original 30 minutes while an attempt is `processing`; status polling is read-only and scoped to the paying or linked guardians; reconciliation cannot settle the same attempt twice or send two receipts; refunds cannot exceed the server cap; a refund returns what was paid on that charge minus that charge's processing fee; the Sponsor a kid contribution is never refunded; a 409 on refund does not auto-retry; a full refund removes the child and frees the place; installment 2 cannot be charged after a full refund; installment 2 is charged automatically at day 30 and retried on days +1, +3, and +5; saved-card consent is required before installment 1; the client never sends a total; confirmation and receipt mail go only to the paying guardian; no child data sent to Stripe; logs omit secrets, client secrets, and card details; RLS and the persona matrix on every new table; two-club denial.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for the fees area, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Phone flows for paying a fee run when a simulator is available; otherwise the report says they were not run.

## Open questions

Spec 160 is the related club-extras brief.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, ADR 0024, ADR 0014, spec 013 FR-001, `docs/registration-plan.md`, card #2, and the existing pay, Connect, and webhook code.
- [x] Brief written for card #2. No application code, no migration, no tests.
- [x] Full refund frees the roster place; confirmation and receipt mail go only to the guardian who registered and paid; 30-minute checkout hold; installment 2 retry and admin alert kept inside the open owner decision.
- [x] Refundable is per charge from the saved charge record; the paid-minus-processing-fee rule is the owner-decision proposal; spec 160 noted for extras and sponsor amounts.
- [x] Web checkout, refund, and email states written in plain words from the approved screen notes.
- [x] Later screen revision: custom-name line on paid-in-full and installment-1 receipts; refund structure is paid minus that charge's processing fee minus the non-refundable sponsor contribution.
- [x] Pay-attempt polling, hold held while processing, reconciliation after 15 minutes, and refund 409 eligibility recheck without auto-retry.
- [x] Multi-child checkout is a rule; owner decision 4 removed. Rev 1.3 receipt and refund lines kept. Checkout and refund states aligned with the v1.3 approved interaction spec.
- [x] Rev 1.4 edge-state table for checkout and refunds; sold-out-at-Pay returns 409 `club_extra_sold_out`; spec 160 undo and CSV error responses noted.
- [x] Motion and feedback now follow the v1.3 approved interaction spec. Pay stays clickable for a custom Sponsor a kid amount; an invalid contribution is 422 `validation_failed` before Stripe.
- [x] Owner decisions recorded: agreed application fee on each installment charge; automatic installment 2 at day 30 with retries on +1, +3, and +5; refund returns paid minus that charge's processing fee; Sponsor a kid contribution is never refunded.
- [x] Refund disclosure and installment consent wording closed with the Set 31 rev 1.4 strings. Placeholders fill from server-provided values. The client never sends a total.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Club extras screens, custom-name validation, sponsor amounts, sign-ups columns, CSV export UI, deactivate-versus-delete UI, and discount-code admin: spec 160. Server rules those screens need are noted above.
- Waitlist join and offer, and the 12-hour offer reminder: later slices. A full refund still frees the place.
- Live-money switch (card #26).
- Pay from Home (card #49).
- ADR 0024 wording. The amendment for the agreed application fee is the owner's ADR change and is not edited in this brief.
