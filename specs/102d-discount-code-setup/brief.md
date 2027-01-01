# 102d — Discount-code setup

**Lane:** full — money (fees and discounts), who can read whose data, and audit (`docs/rules.md` risky areas; principles I, IV, VIII).

**Card:** #2. Spec folder `specs/102d-discount-code-setup`. Index: `specs/102-registration-checkout/brief.md`. Spec 164 points here for discount-code setup.

**This branch:** brief only. No application code, no migration, no tests. This brief is approved before any build.

**Depends on:** `specs/102a-pay-in-full/brief.md` merged. Building starts only when this brief is approved and that dependency is merged.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184. Spec 164 applies a stored code at checkout. This brief does not.

## What and why

An Org Admin creates and stores discount codes for a club. Today the app has no discount-code table and no admin API for codes. This brief adds that table and the admin API so a later checkout can apply a stored code. It does not specify the family checkout field.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. An Org Admin of that club may create, list, read, deactivate, and reactivate a discount code. Coach, Team Manager, Parent, and League Admin cannot. Another club cannot read or change the code.
- A2. Create and deactivate writes require a valid `Idempotency-Key`. A missing or invalid key returns 422 `validation_failed` and writes nothing. The routes are:
  - `GET /v1/admin/orgs/:orgId/discount-codes`
  - `POST /v1/admin/orgs/:orgId/discount-codes`
  - `GET /v1/admin/orgs/:orgId/discount-codes/:codeId`
  - `POST /v1/admin/orgs/:orgId/discount-codes/:codeId/deactivate`
  - `POST /v1/admin/orgs/:orgId/discount-codes/:codeId/reactivate`
- A3. A code belongs to one club. The stored row holds these fields:
  - the club
  - the code text
  - whether it is active
  - the discount kind: amount or percent
  - the discount value
  - which seasons or forms it applies to
  - the start and the end
  - the redemption limit
  - whether it is a sponsorship code
  A sponsorship code reduces only the registration amount. Spec 164 applies a stored code at checkout. This brief writes no discount figure and does not apply a code. The client never sends a checkout total. A missing, empty, or duplicate code for that club returns 422 `validation_failed`.
- A4. A deactivated code stays stored. It cannot be applied to a new checkout. Reactivate makes it available again. Existing paid registrations keep the discount they already received.
- A5. Code text is unique per club, compared without regard to case. A caller from another club, or a non-admin of that club, gets 404 `not_found`.
- A6. Create, deactivate, and reactivate write audit entries. Application roles cannot edit audit rows.
- A7. The admin setup works on the phone first (rule XIII). Look follows `docs/design.md`. No new shared component unless a later approved brief names it.
- A8. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Applying a code at family checkout. Spec 164 redeems a stored code. This brief only creates and stores it.
- Club extras, custom names, sponsor amounts, sign-ups columns, and CSV export: spec 160.
- Sibling-discount rules that apply without a typed code.
- Changing `docs/adr/` or `docs/rules.md`.
- Live Stripe (card #26).

## What changes

This branch adds briefs only.

The later implementation, after approval:

- **Data:** a club-scoped discount-code table with the fields in A3. RLS on, writes only through `app.*` commands. The table joins the persona × table matrix.
- **API:** the admin routes in A2. New organization-scoped routes use `:orgId` in the path. The server resolves the club from the resource.
- **Screens:** an Org Admin list and create form on phone and web. Look follows `docs/design.md`.

## Plan

**Approach.** Store codes per club, with the fields in A3. Only an Org Admin of that club can create or change them. Spec 164 redeems a stored code at checkout. This brief does not apply the code.

**Access.** Permission gate first. Not held, or another club: 404 `not_found`.

**Idempotency.** Create and deactivate require `Idempotency-Key`, as A2.

### Rules kept

- **I.** The discount-code table is club-scoped, RLS on, two clubs in fixtures. Cross-tenant reads and writes fail.
- **IV.** Create, deactivate, and reactivate write audit entries.
- **VIII.** A code changes what a family may later owe. It does not move money by itself.
- **XIII.** Admin setup works on the phone first.

### Tests first

A separate agent writes these before any code or migration. Two clubs, two Org Admins. Tests assert behaviour, not wording or layout.

1. **Create and store.** An Org Admin creates a code. The stored row keeps every A3 field: amount or percent, seasons or forms, start and end, redemption limit, and sponsorship kind. The same club can read it. A second create of the same code for that club returns 422 `validation_failed`. A sponsorship code is stored as that kind. This brief does not apply the code at checkout.
2. **Idempotency.** Missing `Idempotency-Key` on create or deactivate: 422, nothing written. Replay of the same key returns the stored result and does not create a second row.
3. **Deactivate and reactivate.** A deactivated code stays stored and is not active. Reactivate makes it active again.
4. **Access.** Coach, Team Manager, Parent, and League Admin get 404 `not_found`. Club B cannot read or change club A's code. Unauthenticated calls get 401.
5. **Audit.** Create, deactivate, and reactivate each write an audit entry. An application role cannot edit that entry.

### Security review

The implementation review checks: only an Org Admin of that club can create or change a code; another club cannot read or change it; missing `Idempotency-Key` writes nothing; deactivated codes stay stored; audit rows cannot be edited by application roles; RLS and the persona matrix on the new table; two-club denial.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

## Open questions

None. Spec 164 redeems a stored code at checkout.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the discount-code setup slice of card #2.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Applying a stored code at checkout: spec 164.
- Club extras: spec 160.
