# 102c — Registration refunds

**Lane:** full — money (refunds, Stripe), who can read whose data, children's registration records, messages, and audit (`docs/rules.md` risky areas; principles I, IV, V, VIII, IX).

**Card:** #2. Spec folder `specs/102c-refunds`. Index: `specs/102-registration-checkout/brief.md`.

**Status:** not ready to build until counsel answers. No application code, no migration, no tests.

**Depends on:** `specs/102a-pay-in-full/brief.md` merged. Installment cancel after a refund also depends on `specs/102b-installments/brief.md` merged. Web-only refunds depend on #61 (ADR 0035) being accepted. This brief does not edit `docs/adr/`.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

**Build gate:** Building starts only when this brief is approved, counsel has answered, and every dependency above is merged.

## What and why

An Org Admin of that club may refund a paid registration charge after counsel clears the refund gate. Until then, the app offers no card refund. A club that must refund uses Stripe's own dashboard. A refund for one child returns that child's share of a shared charge. Keeping the processing fee on a refund is waiting on counsel and stays behind a server gate, off by default.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. After the counsel gate is cleared, an Org Admin of that club may issue a full or partial refund. Coach, Team Manager, Parent, and League Admin cannot. Another club cannot refund or read the payment. While the gate is off, A3 applies.
- A2. Refund writes require a valid `Idempotency-Key`. A missing or invalid key returns 422 `validation_failed` and makes no Stripe call. The refund write is `POST /v1/admin/orgs/:orgId/payments/:paymentId/refunds`. The eligibility read does not take `Idempotency-Key`. A repeated refund with the same key returns the original result and does not refund twice.
- A3. **Decision: product owner and CTO, 2026-12-29/30.** No card refunds in the app yet. Keeping the processing fee on a refund is waiting on counsel. A server gate, off by default, controls card refunds in the app. While the gate is off, the refund write is refused for every card refund, not only for ones that would keep a fee, and an attempt to turn the gate on is refused. The admin sees a short "refunds aren't available yet" state, not an error. A club that must refund uses Stripe's own dashboard. The webhook still records a refund made in Stripe's dashboard, as ADR 0024 already requires, including freeing the place on a full refund. This brief states no legal conclusion. Test 2 covers the gate while it is off.
- A4. When the gate is cleared, a refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. Refunds never return the agreed application fee. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things. The server omits `refund_application_fee`. A client field that tries to change this returns 422 `validation_failed`. This holds even while fee pass-through is off.
- A5. A refund for one child returns that child's share of the shared charge. The processing fee kept is pro-rated by that child's share, with any odd cent on the first child, matching the installment rule. That child's part of installment 2 is canceled, and installment 2 is reduced for the others. The Sponsor a kid contribution stays never refunded. The agreed application fee is never refunded. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, and applies per installment. The processing fee and the application fee are different things.
- A6. Refundable is computed on the server from the saved charge record, after earlier completed and pending refunds. A request above that amount returns 422 `refund_exceeds_refundable` with `refundableCents`, without calling Stripe. A missing, zero, negative, or non-integer amount returns 422 `validation_failed`. If the charge's actual fees cannot yet be read, the server returns 409 `payment_processing`.
- A7. A full refund of a child's paid charges cancels that child's unpaid installment 2, including a scheduled, retrying, or waiting-for-authentication installment, and suppresses any unsent failed-installment notice. The child is removed from the roster and the division place is freed. Capacity usage drops by one. Once the new waitlist exists, that freed place is available for the next waitlist offer.
- A8. After a refund returns 409 `payment_processing`, the client re-checks refund eligibility every 5 seconds for up to 2 minutes while the drawer is open, and again when the drawer is reopened. Confirm stays disabled until the server says the charge is refundable. The client never auto-retries a refund.
- A9. Refund confirm screens f07, f08, f19, and f28 from Set 31 rev 1.4.1 show these line items, with amounts filled from server-provided values: "Card processing fee kept by {club_name} (not refundable)"; "Sponsor a kid contribution, kept by the club"; "Returned to family". f07 and f28 also show "Installment 2 {amount} canceled, won't be charged". f07 and f19 also show "The family paid {amount_paid} for installment 1." and "That charge's card processing fee is {fee_amount}." The rule line "Card processing fees are not refunded." appears on those confirm screens. f07 and f28 also show "A full refund cancels any unpaid second installment."
- A10. Refund messages go to the guardian who paid. They show the processing fee kept and not refunded, and any sponsor contribution kept. A full-refund message says the child is removed and the place opens, and that an unpaid second installment is cancelled. The "your child is registered" confirmation is not resent as a refund message.
- A11. Refunds for this slice may be web-only only after #61 (ADR 0035) is accepted. Until then, rule XIII requires a phone path for the same admin task, or a named exception with its reason.
- A12. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Pay in full and the checkout hold: `specs/102a-pay-in-full/brief.md`.
- Collecting installments: `specs/102b-installments/brief.md`.
- Discount-code setup: `specs/102d-discount-code-setup/brief.md`.
- Club extras and sponsor-amount ledger lines: spec 160. This brief only uses the rule that the Sponsor a kid contribution is never refunded.
- Waitlist join or offer flows. A full refund still frees the place.
- Changing `docs/adr/` or `docs/rules.md`.
- Live Stripe (card #26).

## What changes

This branch adds briefs only.

The later implementation, after approval:

- **Data:** refund rows and the counsel gate for keeping the processing fee, default off. New tables join the persona × table matrix.
- **API:** org-admin refund eligibility read and refund write, as A2.
- **Screens:** Set 31 rev 1.4.1 refund drawer and confirm states. Web-only refunds wait on #61 (ADR 0035).
- **Reuse:** webhook re-fetch of refund state, as ADR 0024 already requires.

## Screens

Set 31 rev 1.4.1. Placeholders fill from server-provided values. Mockup text after "Example data." is not UI.

**Admin refunds.** Org Admin only. While the counsel gate is off, the admin sees "refunds aren't available yet". That state is not an error, and Confirm is not offered.
- Refund drawer, full and partial, only after the gate is cleared.
- Confirm full refund on an installment plan (f07, f28): the A9 line items and rule lines. f07 also shows the A9 summary lines.
- Confirm partial refund (f08, f19): the A9 line items that apply. f19 also shows the A9 summary lines.
- Over-cap, in flight, 10-second fallback, 409 `payment_processing`, dirty close, pending, failed, completed.

### Edge states

| Id | State | This brief |
|---|---|---|
| d14 | Refunding a full refund | A4, A8 |
| d15 | Refunding a partial refund | A4, A8 |
| d16 | Refund refused because the payment is still processing | A8, 409 `payment_processing` |
| d17 | Refund timeout, pending | A2, A8 |

## Recorded rules

**Recorded Dec 29, 2026. Decision: product owner (via the business manager), 2026-12-29.** A refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. **Decision: product owner, 2026-12-29, confirmed by the CTO.** Keeping the processing fee stays behind the counsel gate in A3 until that gate is cleared.

## Plan

**Approach.** Org Admin of that club only. Compute refundable on the server. For a shared charge, refund one child's share and pro-rate the processing fee kept, odd cent on the first child.

**Counsel gate.** **Decision: product owner and CTO, 2026-12-29/30.** Default off, the same way 102a A9 gates fee pass-through. While off, every card refund write is refused. The admin sees "refunds aren't available yet", not an error. A club that must refund uses Stripe's own dashboard. The webhook still records that dashboard refund, including freeing the place on a full refund. This brief states no legal conclusion. The build waits until counsel answers.

**Multi-child refund.** One child's share is returned. That child's part of installment 2 is canceled. Installment 2 is reduced for the others. Sponsor contribution never refunded. Application fee never refunded.

**Rule XIII.** Web-only refunds depend on #61 (ADR 0035) being accepted.

### Rules kept

- **I.** Refund tables are club-scoped, RLS on, two clubs in fixtures.
- **IV.** Refunds and roster removal after a full refund write audit entries.
- **V.** Refund mail goes to the guardian who paid. Custody restrictions still limit what a restricted guardian receives.
- **VIII.** The club remains merchant of record. The platform does not hold family funds.
- **IX.** Stripe still receives no child data.
- **XIII.** Web-only refunds wait on #61 (ADR 0035). The phone still lets a guardian pay.

### Tests first

A separate agent writes these before any refund code or migration. Two clubs, two families, two guardians. Tests assert behaviour, not wording or layout.

1. **Idempotency.** Missing `Idempotency-Key` on `POST /v1/admin/orgs/:orgId/payments/:paymentId/refunds`: 422, no Stripe call. Replay of the same key does not refund twice.
2. **Counsel gate off.** Default is off. Every card refund write is refused, including a refund that would keep a processing fee and one that would not. No Stripe refund call is made. The admin sees "refunds aren't available yet", not an error. Turning the gate on is refused. A refund made in Stripe's dashboard is recorded by the webhook. A full dashboard refund frees the place.
3. **Refund amount, when the gate is cleared.** A refund returns what was paid on that charge, minus that charge's processing fee. The Sponsor a kid contribution is never refunded. The agreed application fee is never refunded. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The processing fee and the application fee are different things. `refund_application_fee` is not sent. A request above refundable returns 422 `refund_exceeds_refundable` with `refundableCents` and makes no Stripe call.
4. **Full refund.** A full refund after installment 1 cancels unpaid installment 2, removes the child from the roster, frees the division place, and drops capacity usage by one. A later scheduler run, retry, or pay-link does not charge a canceled installment. Duplicate refund events do not refund twice.
5. **One child on a shared charge.** A refund for one child returns that child's share. The processing fee kept is pro-rated by that child's share, with any odd cent on the first child. That child's part of installment 2 is canceled, and installment 2 is reduced for the others. The Sponsor a kid contribution is never refunded. The agreed application fee is never refunded. The rate is in ADR 0024. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, and applies per installment. The processing fee and the application fee are different things.
6. **Refund 409.** After `payment_processing`, the drawer re-checks eligibility and does not auto-retry the refund.
7. **Access.** Coach, Team Manager, Parent, and League Admin cannot refund. Club B cannot refund club A's payment. Unauthenticated calls get 401.
8. **Eligibility values.** Refund eligibility carries the server values that fill `{club_name}`, `{amount}`, `{amount_paid}`, and `{fee_amount}`.

### Security review

The implementation review checks: the counsel gate stays off until cleared; while it is off, every card refund write is refused and the admin sees "refunds aren't available yet"; a dashboard refund is still recorded by the webhook, including freeing the place on a full refund; refunds cannot exceed the server cap; a one-child refund returns only that child's share; the processing fee kept is pro-rated with any odd cent on the first child; the Sponsor a kid contribution is never refunded; the agreed application fee is never refunded, covers the whole charge, including club extras and the Sponsor a kid contribution, and applies per installment; the rate is in ADR 0024; the processing fee and the application fee are different things; a 409 on refund does not auto-retry; a full refund removes the child and frees the place; installment 2 cannot be charged after that child's full refund; only an Org Admin of that club can refund; two-club denial; RLS and the persona matrix on every new table. Stripe stays in test mode.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for the fees area, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

## Open questions

- Counsel has not cleared card refunds in the app, or keeping the processing fee on a refund. The gate stays off, and this brief is not ready to build.
- Web-only refunds wait on #61 (ADR 0035) being accepted.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the refund slice of card #2.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Pay in full and holds: `specs/102a-pay-in-full/brief.md`.
- Installments: `specs/102b-installments/brief.md`.
- Discount-code setup: `specs/102d-discount-code-setup/brief.md`.
- Club extras refund lines: spec 160.
- #61 (ADR 0035), before web-only refunds.
