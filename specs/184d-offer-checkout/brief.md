# 184d — Accept a waitlist offer and finish checkout

**Lane:** full — money, children's registration records, and who may accept an offer.

**Card:** #84. Spec folder `specs/184d-offer-checkout`. Index: `specs/184-waitlist-offers/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** `specs/184a-waitlist-join/brief.md` merged; `specs/184b-waitlist-admin-offers/brief.md` merged; spec 102a merged; and an owner-approved ADR 0032 change. This brief does not write that ADR. Do not build until that change is approved. 184c may land before or after this slice; checkout does not send the waitlist emails.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184a → 184b → 184d.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

A family with a live offer finishes the same registration checkout as 102a. Viewing the offer does not use up the link. Accepting it does. No card is charged until that checkout.

## Done when

- A1. `GET /v1/orgs/:orgId/waitlist-offers/view` with header `X-Waitlist-Offer-Token` is read-only. It does not consume the token. The response includes `clubEmail` as a string or null. The apps word the contact line. Brief 185 says a season cannot open without a contact email. A season already open may still have a null email.
- A2. `POST /v1/orgs/:orgId/waitlist-offers/accept` body `{ token }` consumes the link, creates the sign-up draft, and starts the offer hold until the offer deadline. It makes no Stripe call. A used token returns 409 `offer_already_used`. An expired, revoked, or replaced token returns 410. The write requires `Idempotency-Key`. A replay returns the same draft.
- A3. The family then completes checkout on the 102a routes, with the offer id on the checkout. The same five steps, server prices, and discount codes as 164 apply. The 30-minute checkout hold from 102a starts when checkout is created. The offer hold is not a second ordinary hold.
- A4. `POST /v1/orgs/:orgId/waitlist-offers/:offerId/checkout/abandon` leaves the offer open until its original deadline. It does not charge.
- A5. Only a linked guardian of that child may view or accept. Another guardian of a different child, another club, Coach, and Team Manager get 404 `not_found`. The token is stored as a SHA-256 hash. The raw token is not logged.
- A6. View and accept are each limited to 10 a minute and 50 a day per caller, matching `INVITE_LOOKUP_RULES` and `REGISTER_RULES` in `apps/api/src/middleware/rate-limit.ts`. Over the limit returns 429.
- A7. A mixed checkout follows spec 164. A sibling whose division has a place still checks out. A waitlist failure does not undo that sibling's payment.
- A8. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`. Offer checkout is money work.

## Out of scope

- Join: 184a. Admin offers: 184b. Expiry and emails: 184c.
- Changing 102a charge rules, except to accept an offer id.
- Changing ADR 0032.

## What changes

- **API:** view, accept, and abandon, and checkout create accepting an offer id.
- **Screens:** the offer page and the existing checkout. Look follows `docs/design.md`.
- **Reuse:** 102a checkout, hold, US-card check, and webhooks.

## Plan

**Approach.** Accept creates a draft and holds the offered place until the offer deadline. Payment uses 102a. No Stripe call happens at view or accept.

### Rules kept

- **I.** Two clubs. A token for club A cannot be used on club B.
- **II.** The offer view shows that child's name and the club email. No other family's data. Logs omit the token and child details.
- **IV.** Accept, abandon, and the paid registration write audit entries.
- **V.** Any active linked guardian of the child may accept and pay.
- **VIII.** Card entry stays in Stripe's components. Join and accept store no card.
- **IX.** Stripe still receives no child data.

### Tests first

Two clubs, two families.

1. View does not consume the token. Accept consumes it. A second accept returns 409 `offer_already_used`.
2. Accept makes no Stripe call. Checkout then follows 102a. A non-US card is still refused.
3. An expired or revoked token returns 410. A resend makes the old token fail.
4. Abandon leaves the offer open until the original deadline.
5. A non-guardian and another club get 404 `not_found`.
6. The 11th view or accept in a minute, or the 51st in a day, returns 429.
7. A mixed checkout charges the sibling who got a place. A waitlist failure does not undo that payment.
8. Missing `Idempotency-Key` on accept returns 422 and writes nothing.

### Security review

Single-use token; hash only; rate limits; no Stripe before checkout; guardianship; two-club denial; 102a charge rules unchanged.

## Open questions

- The ADR 0032 change must be approved before this build.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the offer checkout slice of card #84.
- [ ] Owner approval
