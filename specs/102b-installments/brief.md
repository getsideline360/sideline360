# 102b — Registration installments

**Lane:** full — money (fees, charges, Stripe), who can read whose data, children's registration records, messages and consent, and audit (`docs/rules.md` risky areas; principles I, IV, V, VII, VIII, IX).

**Card:** #2. Spec folder `specs/102b-installments`. Index: `specs/102-registration-checkout/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. This brief is approved before any build.

**Depends on:** `specs/102a-pay-in-full/brief.md` merged, and an owner-approved ADR 0024 amendment, which allows the agreed application fee, a saved card and Customer on the club's account, and the updated rule IX list of what Stripe receives. This brief does not write that ADR.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

A family may pay a registration in two equal installments 30 days apart. Each installment is its own direct charge and carries the agreed application fee. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things. Installment 1 saves the card on the club's connected account after stored consent. Automatic off-session charges for installment 2 are waiting on counsel and stay behind a server gate, off by default.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. A family may pay in two equal installments **30 days** apart. Each installment is its own direct charge, and each carries the agreed application fee. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things. Any leftover cent from the split sits on the first installment. The two installment amounts add back to the registration total. The client never sends a total. Clients display the server amounts and do not recompute them.
- A2. These writes require a valid `Idempotency-Key`. A missing or invalid key returns 422 `validation_failed` and makes no Stripe call:
  - `POST /v1/orgs/:orgId/checkouts` when the plan is two installments
  - `POST /v1/orgs/:orgId/registrations/:registrationId/pay-balance`
  During mobile rollout, `POST /v1/children/:childId/registrations/:registrationId/payments` still accepts body `attemptId` when the header is absent. If both are present and differ, 409 `idempotency_conflict`. At most one reserved, open, or processing PaymentIntent exists per installment.
- A3. Installment consent uses the same text on Set 31 rev 1.4.1 screens c02, c03, c04, and c17. The checkbox reads "I authorize {club_name} to charge this card automatically for installment 2 of {installment_2_amount} on {installment_2_date} (30 days later). Installment 2 covers the registration balance only." The helper reads "Required for the 2-installment plan." When the box is unchecked on c04, the error reads "Check this box to use the 2-installment plan, or choose Pay in full." `{club_name}`, `{installment_2_amount}`, and `{installment_2_date}` are filled from server-provided values. The consent control starts unchecked. Missing consent returns 422 `off_session_consent_required`. A stale consent version or time returns 409 `off_session_consent_changed`. Neither error creates a payment. Full payment saves no card.
- A4. Installments (c02–c04, c17) show "The card processing fee ({fee_rate} per charge) comes out of the club's payout." `{fee_rate}` is filled from a server-provided value. Under Pay, the text is "Card processing fees are not refunded."
- A5. The US-card check from 102a runs at installment 1. Installment 2 reuses the saved, already-checked card and never re-collects a card. A replacement card is collected with the 102a path and checked before it is saved.
- A6. **Decision: product owner, 2026-12-29, confirmed by the CTO.** Automatic off-session charges are waiting on counsel. A server gate, off by default, controls saving a card for later charge and charging installment 2 off-session. While the gate is off, an installment checkout is refused, no card is saved for a later charge, and an attempt to turn the gate on is refused. This brief states no legal conclusion.
- A7. When the gate is cleared, installment 2 is charged automatically at day 30, then retried on days +1, +3, and +5. Before each attempt, the server reconciles with Stripe and reuses the same PaymentIntent. A permanent card decline stops automatic retries at once and sends a signed-in pay link. If the bank requires authentication, automatic charges pause and the paying guardian gets a signed-in link to complete the same PaymentIntent. After the last failure, only the Org Admin is alerted and the child stays on the roster. A succeeded installment 2 is never charged again. This supersedes `docs/registration-plan.md` decision 3 for this flow.
- A8. Any active linked guardian of the child may pay a remaining balance or a failed installment. A co-guardian cannot see the other adult's saved card or receipts. A caller who is not a guardian gets 404 `not_found`.
- A9. **Decision: product owner, 2026-12-29, confirmed by the CTO.** The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives. In a multi-child checkout, this applies per child. Failed-installment mail goes to the paying guardian. After the last retry, only the Org Admin is alerted.
- A10. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Pay in full and the checkout hold: `specs/102a-pay-in-full/brief.md`.
- Refunds, including canceling installment 2 after a refund: `specs/102c-refunds/brief.md`.
- Discount-code setup: `specs/102d-discount-code-setup/brief.md`. Spec 164 redeems a stored code at checkout.
- Club extras and sponsor amounts: spec 160. Extras and sponsor amounts, when that brief lands, are charged in full with installment 1.
- Changing `docs/adr/` or `docs/rules.md`.
- Live Stripe (card #26).

## What changes

This branch adds briefs only.

The later implementation, after approval:

- **Data:** installment rows, saved-card consent rows, and the counsel gate for automatic off-session charges, default off. New tables join the persona × table matrix.
- **API:** checkout create accepts the installment plan. Add pay-balance. The installment scheduler runs beside `startMaintenance` only when the counsel gate is on.
- **Screens:** Set 31 rev 1.4.1 installment states c02, c03, c04, and c17, and the installment receipts.
- **Reuse:** 102a's checkout, hold, US-card check, polling, and webhooks.

## Screens

Set 31 rev 1.4.1. Placeholders fill from server-provided values. Mockup text after "Example data." is not UI.

- Two installments, consent unchecked (c02), consent given (c03), consent missing (c04), second guardian (c17).
- Receipt, installment 1 of 2, and receipt, installment 2 charged.
- Installment 2 failed, with a signed-in action to update the card.

## Recorded rules

1. **Recorded before Dec 29, 2026. Decision: product owner (via the business manager), before Dec 29, 2026.** Each installment is its own direct charge, and each carries the agreed application fee. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things. ADR 0024 is amended in this pull request. The gateway unit test that asserts no application fee, and the admin wording that says the app takes nothing, change with that amendment.
2. **Recorded Dec 29, 2026. Decision: product owner (via the business manager), 2026-12-29.** Installment 2 is charged automatically at day 30, then retried on days +1, +3, and +5. After the last failure, only the Org Admin is alerted and the child stays on the roster. **Decision: product owner, 2026-12-29, confirmed by the CTO.** Automatic off-session charges stay behind the counsel gate in A6 until that gate is cleared.

## Plan

**Approach.** Reuse 102a checkout. Split the registration total into two equal parts, leftover cent on the first. Save the card on the club's connected account only after consent, and only when the counsel gate is on.

**Counsel gate.** **Decision: product owner, 2026-12-29, confirmed by the CTO.** Default off, the same way 102a A9 gates fee pass-through. While off, no automatic off-session charge runs. This brief states no legal conclusion.

**Installment 2.** When the gate is cleared, the scheduler charges the saved, already-checked card. It never re-collects. One open PaymentIntent per installment.

**Email.** Confirmation and receipt follow A9. After the last installment 2 failure, only the Org Admin is alerted.

### Rules kept

- **I.** Installment and consent tables are club-scoped, RLS on, two clubs in fixtures.
- **IV.** Consent, installment charges, and installment cancel write audit entries.
- **V.** **Decision: product owner, 2026-12-29, confirmed by the CTO.** Every active linked guardian may pay. The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- **VII.** Saving a card stores the wording version, time, and adult.
- **VIII.** Card entry stays in Stripe's components. The club remains merchant of record.
- **IX.** Stripe still receives no child data. The ADR 0024 amendment lists the saved-card fields before this build.
- **XIII.** Installment checkout works on the phone first.

### Tests first

A separate agent writes these before any payment code or migration. Two clubs, two families, two guardians. Tests assert behaviour, not wording or layout.

1. **Split.** Two equal installments; leftover cent on the first; the two parts add back to the registration total. Each installment is its own direct charge and carries the agreed application fee. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things.
2. **Idempotency.** Missing `Idempotency-Key` on checkout create and on `POST /v1/orgs/:orgId/registrations/:registrationId/pay-balance`: 422, no Stripe call. The existing pay route without the header still accepts `attemptId` during rollout.
3. **Consent.** Missing consent creates no installment checkout. Preview and checkout responses carry the server values that fill `{club_name}`, `{installment_2_amount}`, `{installment_2_date}`, and `{fee_rate}`.
4. **Counsel gate off.** Default is off. An installment checkout is refused. No card is saved for a later charge. Turning the gate on is refused.
5. **Installment 2, when the gate is cleared.** No charge before day 30. Exactly one charge when due. Retries on days +1, +3, and +5. A failed installment 2 after the last retry alerts the Org Admin only. The child stays on the roster, and eligibility is unchanged. Authentication required sends a signed-in pay link and stops automatic charges.
6. **US cards.** Installment 2 never re-collects. A replacement card is checked with the 102a path before it is saved.
7. **Messages.** The confirmation and the receipt are two separate messages, with the A9 recipients. A custody restriction limits what a restricted guardian receives. Applied per child.
8. **Access.** A co-guardian paying a balance cannot read the other guardian's saved card or receipt. Club B cannot read club A's installment.

### Security review

The implementation review checks: the counsel gate stays off until cleared; no automatic off-session charge while the gate is off; saved-card consent is required before installment 1; installment 2 reuses the saved, already-checked card and never re-collects; installment 2 cannot be charged twice; after the last failure only the Org Admin is alerted; confirmation and receipt are two separate messages with the A9 recipients; no child data sent to Stripe; RLS and the persona matrix on every new table; two-club denial. The US-card path is the 102a server confirmation. Stripe stays in test mode.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for the fees area, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

## Open questions

- Automatic off-session charges are waiting on counsel. The gate stays off.
- The ADR 0024 amendment must land before this build.
- Final installment consent wording is the A3 text. No other consent wording is open.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the installment slice of card #2.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Pay in full and holds: `specs/102a-pay-in-full/brief.md`.
- Refunds: `specs/102c-refunds/brief.md`.
- Discount-code setup: `specs/102d-discount-code-setup/brief.md`. Spec 164 redeems a stored code.
- ADR 0024 wording, in a separate owner-approved ADR change.
