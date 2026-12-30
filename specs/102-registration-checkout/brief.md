# 102 — Registration checkout payments

**Lane:** full — money (fees, charges, refunds, Stripe), who can read whose data, children's registration records, messages and consent, and audit (`docs/rules.md` risky areas; principles I, IV, V, VII, VIII, IX).

**Card:** #2. This folder is the index. The work is split into four lettered briefs, each reviewable and testable on its own.

**This branch:** briefs only. No application code, no migration, no tests. Each lettered brief is approved before its build.

**Depends on:** 102a depends on specs 136, 137, and 139 built and merged. Their briefs are on `main`; their code is not. 102a also depends on spec 185 (card #85) being merged, and on an owner-approved ADR 0024 amendment. 102b, 102c, and 102d depend on 102a. Building starts only when that brief is approved and every dependency it lists is merged.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

## Briefs

| Brief | Path | What it covers |
|---|---|---|
| 102a | `specs/102a-pay-in-full/brief.md` | Pay in full, US-card check, 30-minute checkout hold, checkout-hold tables |
| 102b | `specs/102b-installments/brief.md` | Two installments, saved card, automatic installment 2 behind a counsel gate |
| 102c | `specs/102c-refunds/brief.md` | Org-admin refunds, including one child on a shared charge. Not ready to build until counsel answers. |
| 102d | `specs/102d-discount-code-setup/brief.md` | An admin creates and stores discount codes: table and admin API |

Each lettered brief has its own test list, security review, and full `scripts/verify`. The ADR 0024 amendment is an owner action and is required before 102a. This index does not write that ADR. Build order for the group: 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184. Inside this set, 102a comes first, then 102b and 102d. 102c waits until counsel answers. 102d can be reviewed on its own. Spec 164 applies a stored code at checkout. The agreed application fee covers the whole charge, including club extras and the Sponsor a kid contribution, applies per installment, and is never refunded. The rate is in ADR 0024. The processing fee and the application fee are different things.

## Shared rules

- Direct charges stay on the club's connected account. The club is the merchant of record.
- The client never sends a total. Amounts on screens come from the server.
- Screens follow Set 31 rev 1.4.1. Mockup text after "Example data." is not UI.
- Stripe stays in test mode. Live money is card #26.
- Club extras and sponsor amounts stay in spec 160.

## Open questions

None at the index. Each lettered brief lists its own open questions.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Spec 102 split into 102a, 102b, 102c, and 102d. This file is the index.
- [ ] Owner approval of each lettered brief
