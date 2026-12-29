# 139 — Division capacity (BE-34)

**Lane:** full — money-adjacent checkout, writes to a tenant table with RLS, audit of capacity changes, and a migration (rules I, II, IV, VIII). The owner (Juder Stidham) must approve this brief before any code or migration.

**Ticket:** BE-34. Pilot plan: core build, before registration opens.  
**Card:** #39  
**This pull request:** brief only. No app code, no migration, no tests.

Tech Lead decisions (2026-12-29): the repo wins where the attached blueprint is stale. Those calls are written into this brief.

Owner decisions approved 9:04 AM CT (2026-12-29): near-full is a client computation from `available`; checkout preview and create take a per-child intent of `register` or `waitlist`; missing club contact falls back to the primary Org Admin's email; BE-33 decline removes the child from the waitlist; sibling discounts are out. Per-child intent contract details are **pending Tech Lead contract** from the blueprint.

## What and why

A club can cap how many children a division takes. When the cap is reached, sign-up and checkout refuse a new place instead of overselling. Org Admins set the cap through E126. Two families racing for the last place must not both get it. The same count later includes waitlist offers (BE-33); this ticket builds the count so that extension is a later add, not a rewrite.

Today `app.division.place_limit` already exists (migration 96, spec 050). Sign-up and waitlist commands already lock the division and return 409 `division_full` with `{divisionId:"full"}`. What does not exist: E126, refusing a cap below current usage, hiding the live 050 waitlist, and the checkout hook. BE-18 creates `app.registration_checkout` and `app.division_capacity_hold` (with its checkout FK). BE-18 does not use the hold table. BE-34 builds on that table, so BE-34's implementation lands after BE-18.

The parent copy **This division is full, contact the club** uses the club contact email and phone from Settings (BE-17). If those fields are missing, the client falls back to the primary Org Admin's email. That UX is a dependency, not BE-34 scope.

A family can register one child and waitlist a sibling in the same checkout. Only children with intent `register` take holds, count toward capacity, or get charged. Until BE-33 ships, a `waitlist` intent returns `waitlistAvailable: false` for that child.

## Goal

- Reuse `app.division.place_limit` as the capacity: 1–999, or null for unlimited. Do not add a `capacity` column.
- Deliver E126 so an Org Admin of that club can set it. When the division is unlimited, `available` is `null`.
- Add one reusable capacity service that counts, once per child, what takes a spot: a registration with a successful payment (full, or installment 1), a completed $0 registration, and an unexpired hold. An unpaid registration with no live hold does not take a spot after BE-18.
- Check and reserve atomically under `SELECT ... FOR NO KEY UPDATE` on the division. A full division returns 409 with body `{error:"division_full", divisionId, waitlistAvailable:false}`.
- Checkout preview and create accept a per-child intent of `register` or `waitlist`. Only `register` children take holds, count toward capacity, or get charged. Full request and response keys are **pending Tech Lead contract**.
- Near full means at least 90% of the cap. The client computes that from E126 `available` and `placeLimit`. No new server field.
- Hide the live 050 waitlist for the pilot. BE-33 evaluates whether to reuse those records.
- No admin overbooking override in the pilot.
- No sibling discount.

## Non-goals

- Waitlist join, offers, expiry, emails, E117–E125, E127 (BE-33 / WEB-26 / MOB-28). BE-33 decides reuse of the hidden 050 waitlist.
- Admin capacity screens and parent checkout screens (WEB-15, WEB-5, MOB-3), except updating existing mobile clients that read today's `division_full` body.
- Club contact email and phone. BE-17 adds them to E083 Settings; public branding, join-link lookup, and checkout preview return them. If Settings has no club contact, the client falls back to the primary Org Admin's email. WEB-5 and MOB-3 use those fields for **This division is full, contact the club**. BE-34 does not add or return those fields.
- Near-full UI. The client treats a limited division as near full when used places are at least 90% of `placeLimit`, computed from `available` (`used = placeLimit - available`). Unlimited (`available` null) is never near full. No server `nearFull` field.
- Sibling discounts, including any `SIBLING25` code, in examples, tests, or checkout.
- Changing E126 payload keys (`divisionId`, `placeLimit`, `available`, `version`).
- Admin overbooking of a full division.
- Holding a database transaction across a Stripe call.
- Remote database access, staging pushes, or live Stripe keys.

## Done when

- A1. An Org Admin sets `placeLimit` 1–999 or null through E126. The 200 body is exactly `{divisionId, placeLimit, available, version}`. When `placeLimit` is null, `available` is null. Stale `expectedVersion` is 409 `edit_conflict`. A cap below current usage is 409 `division_capacity_below_usage`. Values outside 1–999, fractions, and unknown keys are 422 `validation_failed`.
- A2. E126 is gated by role only: the caller must be Org Admin of that club. Coach, Team Mom, a parent, and League Admin of the same club receive 403 `forbidden`. Another club's Org Admin receives 404 `not_found`. `X-Client` is not checked and is not a security boundary.
- A3. The capacity service, called under the lock, counts a spot for: a registration with a successful full payment, a registration whose installment 1 succeeded, a completed $0 registration, and an unexpired hold. Each child counts once. An unpaid registration with no live hold does not count. An expired hold does not count. Unlimited (`place_limit` null) never refuses.
- A4. With one place left, 20 concurrent reserve attempts yield exactly one success and 19 refusals of `division_full`. An idempotent retry of the winner does not reserve twice.
- A5. An in-progress hold counts until it converts, is released, or expires. Holds last 30 minutes. A hold is not released while a payment is successful or unresolved.
- A6. Lowering the cap below current usage is refused and removes nobody. A division already over its limit keeps existing registrations and refuses new holds until usage falls below the limit. Raising the cap, or setting null, makes the new places available to ordinary checkout while the waitlist is hidden.
- A7. After BE-18, checkout create calls this service before Stripe; checkout preview does not reserve. Existing sign-up and placement routes that today return `division_full` use the new body, and existing mobile clients are updated in the same implementation PR.
- A8. Live 050 waitlist join, leave, offer, and related screens are hidden for the pilot. Existing waitlist rows stay in the database. An admin cannot place or offer over the limit.
- A9. Preview and create take a per-child intent of `register` or `waitlist`. A mixed checkout can register one child and waitlist a sibling. Only `register` children take holds, count toward capacity, or get charged. A waitlist-only child takes no hold and no charge. Until BE-33 ships, a `waitlist` intent returns `waitlistAvailable: false` for that child. A `register` child on a full division gets `division_full`; the sibling's `waitlist` intent is unaffected. Exact payload keys are **pending Tech Lead contract**.
- A10. Near full is at least 90% of the cap, computed by the client from `available`. The API adds no near-full field.

## Out of scope

- Creating `app.registration_checkout` or `app.division_capacity_hold`. BE-18 creates both, including the hold table's FK to checkout. BE-34 waits for that table and then writes holds.
- Building BE-18's checkout flow, Stripe checkout, installments, or Idempotency-Key storage.
- BE-17 club contact email and phone on E083, public branding, join-link lookup, and checkout preview, including the fallback to the primary Org Admin's email when Settings has no club contact.
- ADR edits (`docs/adr/` is owner-only). The implementation PR records the capacity change to ADR 0032 for the owner to accept.
- Re-enabling the waitlist (BE-33). Declining an offer, when BE-33 ships, removes that child from the waitlist; they can rejoin at the end of the line. That behaviour is BE-33, not BE-34.
- Sibling discounts.

## What changes (after approval, and after BE-18)

- **Data:** reuse `app.division.place_limit`. Use the `app.division_capacity_hold` table BE-18 created. New command functions. BE-34 does not create the hold table.
- **API:** E126. `division_full` body change on every route that returns it. Checkout preview and create gain a per-child intent of `register` or `waitlist` (**pending Tech Lead contract** for the exact keys). `forbidden` and `division_capacity_below_usage` added to `packages/contracts`. Waitlist routes refuse while the pilot hide is on. No near-full field. No sibling-discount field.
- **Screens:** existing mobile waitlist and placement clients updated for the new `division_full` body; waitlist entry points hidden. No new capacity screen in this ticket.

## Principles touched (from `docs/rules.md`)

| Principle | Touched? | Why |
| --- | --- | --- |
| **I. Tenant Isolation** | Yes | Holds and capacity writes are org data. RLS on, no client grants, commands check the same authz as RLS. Persona matrix for two clubs. E126 is Org Admin of that club only. Same-club non-admin is 403; other club is 404. `X-Client` is not authorization. |
| **II. Data Minimization** | Yes | `child_id` on a hold is personal data. Purpose: know whose place is reserved. Not sensitive-tier. Holds never appear in logs. The `division_full` body carries `divisionId` only, no child name. |
| **IV. Append-Only Audit** | Yes | Capacity changes are audited as `division.updated` with before/after `placeLimit`. Holds are tracked by `created_at`, `updated_at`, `expires_at`, and `state`, not by audit rows. Application roles cannot edit audit rows. |
| **VIII. No Card Data** | Yes (money-adjacent) | Capacity gates checkout. No card fields. Stripe is called only after the hold commits. |
| **XII. Background Checks Stored as Status Only** | No | This ticket stores no background-check data. |

Also kept: V (any active guardian of every child on a checkout), XI/XIII (client updates for the error body and hidden waitlist must remain usable on a phone).

## Plan

### Sequence

1. BE-17 adds club contact email and phone (E083 Settings; public branding, join-link lookup, and checkout preview return them). If Settings has no club contact, clients fall back to the primary Org Admin's email. Needed for the **contact the club** UX, not for BE-34's API.
2. BE-18 creates `app.registration_checkout` and `app.division_capacity_hold`, including the hold FK to checkout. BE-18 does not write holds.
3. BE-34 implementation starts only after that hold table exists. BE-34 builds reserve, count, convert, release, and E126 on it.

BE-4, BE-5, and BE-26 remain prerequisites of the checkout hook, as BE-18 already depends on them.

Until that implementation PR: no migration, no route, no client change.

### Approach

One capacity number lives on the division: existing `place_limit`. E126 is a dedicated PUT that writes the same column `PATCH .../divisions/:divisionId` already writes as `placeLimit`. Both paths refuse a cap below current usage.

The reusable service is three database functions, all `security definer`, `search_path = ''`:

1. `app.division_places_used(p_division uuid) returns int` — count only; no lock.
2. `app.division_capacity_available(p_division uuid) returns int` — SQL null when `place_limit` is null; otherwise `greatest(place_limit - used, 0)`.
3. `app.reserve_division_places(...)` — lock, recount, insert holds or raise.

**What takes a spot** (after BE-18), each child once:

- an active registration with a successful full payment;
- an active registration whose installment 1 payment succeeded;
- a completed $0 registration;
- an unexpired hold (`state = 'active'` and `expires_at > now()`).

An unpaid registration with no live hold does **not** take a spot. An expired hold does not take a spot, unless payment reconciliation finds a successful or still-unresolved payment, in which case the place stays counted until convert or confirmed cancel. Legacy running offers do not take a spot while the waitlist is hidden. BE-33 later extends the count to waitlist offers.

**Per-child intent.** One checkout can register one child and waitlist a sibling. Preview and create take a per-child intent of `register` or `waitlist`. Only `register` children take holds, count toward capacity, or get charged. A `waitlist` child takes no hold and no charge. Until BE-33 ships, a `waitlist` intent returns `waitlistAvailable: false` for that child and does not create a waitlist entry. A `register` child on a full division gets `division_full` for that child; the sibling's `waitlist` intent is unaffected. Full request and response keys, including how a mixed result is returned, are **pending Tech Lead contract** from the blueprint. Do not invent those keys in the implementation PR before that contract lands.

**Near full.** At least 90% of the cap. The client computes it from `available`: for a limited division, near full when `(placeLimit - available) / placeLimit >= 0.9`. Unlimited (`available` null) is never near full. The server adds no field.

**Same implementation PR:** the three functions, E126, cap-below-usage on E126 and on `update_division`, new `division_full` body, per-child intent once the Tech Lead contract is published, client updates, hide 050 waitlist, disable 050 `overLimit`, checkout create/preview hook, convert/release holds, 30-minute expiry with payment reconciliation. No `CREATE TABLE` for holds. No sibling discount.

### Migration outline (implementation PR, after BE-18)

Next migration numbers after whatever BE-18 adds. BE-34 does **not** create `app.division_capacity_hold`.

**`app.division.place_limit`:** already `smallint check (place_limit between 1 and 999)`, null = unlimited. No new column.

**Hold table (created by BE-18, used by BE-34):** BE-18's migration owns this shape, including the checkout FK. BE-34's implementation starts only if the live table matches:

```sql
-- Created by BE-18, not by BE-34. Shown so BE-34 can check the table it builds on.
-- app.division_capacity_hold (
--   id, organization_id, season_id, division_id, child_id, checkout_id,
--   state active|converted|released, expires_at, created_at, updated_at,
--   FK (division_id, season_id, organization_id) -> app.division,
--   FK (checkout_id, organization_id) -> app.registration_checkout
-- )
-- unique active hold per (organization_id, season_id, child_id)
-- index active holds by (organization_id, division_id)
-- index active holds by expires_at
```

`app.division` already has `unique (id, season_id, organization_id)`. BE-18 also provides `app.registration_checkout (id, organization_id)` for the hold FK.

**RLS / authz:** BE-18 enables RLS on the hold table, revokes client grants, and adds it to the catalog guards and persona × table matrix. BE-34 does not recreate those. BE-34 commands that write holds are `security definer`, `search_path = ''`, and enforce guardian or Org Admin checks. If BE-18 left the table without RLS or matrix rows, BE-34 stops and does not ship.

**Constraints BE-34 relies on:** state machine only `active → converted` or `active → released`. Converted and released rows do not change. `expires_at` is set at insert to `now() + interval '30 minutes'`. Hold lifecycle is read from `state` and the three timestamps.

**BE-34 migration contents:** command functions, SM073, grants on those functions, and any check BE-34 needs that BE-18 did not add. No second hold table.

**E126 command:** `app.set_division_capacity(p_org, p_season, p_division, p_expected_version, p_place_limit)`  
Org Admin of that club (`season_setup.manage`). Role is the gate; `X-Client` is ignored. Same-club caller without that permission: 403 `forbidden`. Other club or unknown ids: 404 `not_found`. Locks season then division with `FOR NO KEY UPDATE`. Stale version → `SM022`. Archived season → `SM026`. `p_place_limit` not null and not in 1–999 → `SM009` `placeLimit`. Used **>** new limit → **SM073** `division_capacity_below_usage` (409). Used **=** new limit is allowed. A division already over its limit keeps existing registrations and refuses new holds. Audit `division.updated` with before/after `placeLimit`. Returns `{divisionId, placeLimit, available, version}` with `available: null` when unlimited.

**SQLSTATE:** **SM073** for `division_capacity_below_usage`, 409, added to `SM_CODES` and `SM_MAPPING`. Highest mapped code today is `SM072`. Tech Lead confirmed SM073.

**403 `forbidden`:** not in `API_ERROR_CODES` today (`not_admin` is the existing 403 for some admin refusals). Implementation adds `forbidden` to `packages/contracts` (`API_ERROR_CODES`, status 403, message) and maps E126 same-tenant non-admin denial to it. Cross-tenant stays `not_found`.

### Concurrency design

**Chosen mechanism:** `SELECT ... FOR NO KEY UPDATE` on the division, after locking the season. Not an advisory lock. Not `SERIALIZABLE`.

**Lock order:** season → child rows in id order → division rows in id order (`FOR NO KEY UPDATE`) → hold / checkout / registration / payment rows. Never hold the transaction across Stripe. New capacity commands use `FOR NO KEY UPDATE`. Existing 050 commands that still run during the pilot take the same division lock mode when they count places.

**Race this prevents.** Division limit 20, used 19. Two checkouts, A and B, both for the last place:

1. Without a lock, both read `used = 19`, both decide there is room, both insert a hold. Used becomes 21.
2. With `FOR NO KEY UPDATE`, A locks the division, recounts 19, inserts a hold, commits. B waits, then recounts 20, raises `division_full`. Exactly one place is taken.

E126 takes the same lock when lowering the cap, so a lower cannot land between B's count and B's insert.

**Count in a new statement after the lock.** In `READ COMMITTED`, a count in the same statement that waited for the lock can still see a snapshot from before the wait.

**In-progress holds last 30 minutes.** Insert sets `expires_at = now() + 30 minutes`. A hold with `state = 'active'` and `expires_at > now()` counts. At or after `expires_at`, API paths treat it as not holding a place even if the job has not run, except when a payment for that checkout is succeeded or still unresolved. Those keep counting until convert or confirmed cancel.

**Expiry job:** every five minutes, read candidate ids without locking, then lock in the common order, recheck, reconcile Stripe, then set `released` and `updated_at`. Never release on a timer alone if Stripe might have captured. Convert happens in the same transaction that activates the paid or free registration.

**Idempotent retry:** unique active hold per `(organization_id, season_id, child_id)`. The same checkout retry finds the existing active hold and does not insert a second.

### E126 contract (keys must not change)

`PUT /v1/admin/orgs/:orgId/seasons/:seasonId/divisions/:divisionId/capacity` — Org Admin.

Request:

```json
{"placeLimit":20,"expectedVersion":3}
```

200 when limited:

```json
{"divisionId":"div_1","placeLimit":20,"available":0,"version":4}
```

200 when unlimited:

```json
{"divisionId":"div_1","placeLimit":null,"available":null,"version":5}
```

`placeLimit` is 1–999 or null. While the waitlist is hidden, new places are available to normal checkout.

E126 is gated by Org Admin role only. Do not require or trust `X-Client`.

Errors: 409 `division_capacity_below_usage`, 409 `edit_conflict`, 422 `validation_failed`, 403 `forbidden` (same club, not Org Admin), 404 `not_found` (other club or unknown id). Also 401 and 429.

Unknown body fields → 422 `validation_failed`. `Cache-Control: no-store`.

### `division_full` body (Tech Lead; replaces both the live 050 body and the stale blueprint `waitlistOptions` body)

```json
{"error":"division_full","divisionId":"div_1","waitlistAvailable":false}
```

HTTP status remains 409. `waitlistAvailable` is false for the whole pilot hide. Clients show **This division is full, contact the club** and read the club contact email and phone from Settings (BE-17: public branding, join-link lookup, or checkout preview). If those fields are missing, the client falls back to the primary Org Admin's email. BE-34 does not put those contact fields on the `division_full` body. The implementation PR updates:

- `apps/api/src/db/errors.ts` (today SM064 → `{divisionId:"full"}`)
- `packages/contracts` error envelope if the new shape cannot pass `ApiErrorSchema` as it stands
- existing mobile readers (`isApiError(..., "division_full")` and screens in registration, place sheet, sign-up, waitlist admin)
- API integration tests that assert `division_full`

Preview does not reserve. Create reserves before Stripe, and only for children whose intent is `register`. A `waitlist` child does not reserve and is not charged. If a `register` child is on a full division, that child gets `division_full`; a sibling with intent `waitlist` is unaffected. Until BE-33 ships, the waitlist child's result carries `waitlistAvailable: false`. Mixed-result payload keys are **pending Tech Lead contract**.

### Pilot hide and overbooking

- Hide 050 waitlist join, leave, offer, take-back, remove, and parent/admin waitlist reads for the pilot. Keep the tables and rows. BE-33 evaluates reuse.
- BE-33 note (not built here): declining an offer removes that child from the waitlist; they can rejoin at the end.
- Remove or refuse the 050 `overLimit` / `p_over_limit` path on placement and offers. A full division stays full for admins too.
- Existing 050 tests that expect over-limit placement or a live waitlist change in the same implementation PR.

### Tests first (separate agent; two clubs, two families)

The test agent writes these before the builder. Fixtures: org A and org B, each with an Org Admin; org A also has Coach, Team Mom, a parent guardian, and a League Admin persona.

**E126**

- Org Admin A sets 20, then null, then 1. 200 keys exactly `divisionId`, `placeLimit`, `available`, `version`. When `placeLimit` is null, `available` is null. Version increments.
- Stale `expectedVersion` → 409 `edit_conflict`; row unchanged.
- `placeLimit` 0, 1000, 1.5, `"20"`, extra key → 422.
- Cap lowered below current usage → 409 `division_capacity_below_usage` (SM073); usage unchanged; nobody removed.
- Cap set equal to usage → 200; division full; next reserve fails.
- Coach, Team Mom, parent, League Admin of org A → 403 `forbidden`. Org B admin PUT on org A's division → 404 `not_found`. Direct table writes denied.

**Capacity service**

- Unlimited division: reserve always succeeds; `available` is null.
- **$0 registration:** a completed $0 registration takes a spot.
- **Installment 1 paid:** a registration whose installment 1 succeeded takes a spot; installment 2 unpaid does not free it.
- **Full payment succeeded:** takes a spot.
- **Unpaid without hold:** an unpaid registration with no live hold does not take a spot; another family can reserve that place.
- **Unexpired hold:** a hold younger than 30 minutes takes a spot.
- **Expired hold:** a hold at or past `expires_at` does not take a spot, unless a succeeded or unresolved payment is attached.
- Same child in two counting states counts once.
- Waiting or offered legacy waitlist rows do not take a spot while the waitlist is hidden.
- Idempotent second reserve for the same child/checkout does not increment used.
- **Concurrent last spot:** limit N, used N-1, 20 concurrent `reserve` calls: one success, 19 `division_full`. Repeat with E126 lowering the cap racing a reserve.
- Cross-tenant: org B cannot reserve org A's division; composite FK rejects a hold whose `division_id` belongs to another org.
- Admin placement with `overLimit` is refused.
- Division already over its limit: existing registrations stay; a new hold is refused.

**Checkout hook and clients (same implementation PR, after BE-18 created the hold table)**

- Checkout preview on a full division returns 409 and inserts no hold.
- Checkout create on a full division returns `{error:"division_full", divisionId, waitlistAvailable:false}`; no Stripe call.
- Multi-child checkout with one full division creates nothing.
- Successful payment converts the hold; abandon/expiry releases only after payment is confirmed not successful.
- 20 concurrent HTTP checkouts, one place left: one success, nineteen 409.
- Existing mobile `division_full` handlers still recognise the refusal after the body change.
- Hidden waitlist routes create no entries; a freed place can be taken by ordinary checkout.
- **Near full:** with `placeLimit` 20 and `available` 2, the client treats the division as near full (18/20 = 90%). With `available` 3, it does not (17/20). Unlimited (`available` null) is never near full. No server near-full field is asserted.
- **Mixed register + waitlist checkout:** one child `register`, sibling `waitlist`. The register child takes a hold and is charged; the waitlist child takes no hold and no charge. Exact keys **pending Tech Lead contract**.
- **Waitlist-only child:** intent `waitlist` takes no hold and no charge; until BE-33, that child gets `waitlistAvailable: false`.
- **Register on a full division, sibling waitlists:** the register child gets `division_full`; the sibling's `waitlist` intent is unaffected (no hold, no charge, `waitlistAvailable: false` until BE-33).
- No test or fixture uses a sibling discount or `SIBLING25`.

pgTAP owns RLS, grants, catalog, lock/count, and command errors. API integration owns E126 authz and the 409 bodies.

### Security-review checklist (implementation PR)

- [ ] BE-18's `app.division_capacity_hold` has RLS on, no grants to `anon` / `authenticated` / `api_service`, catalog guard and persona matrix rows; two orgs in fixtures. BE-34 does not recreate the table.
- [ ] E126: Org Admin role only; `X-Client` is not a security boundary; same-club non-admin → 403 `forbidden`; other club → 404 `not_found`; division and season ids must belong to the path org.
- [ ] Coach, Team Mom, parent, League Admin cannot set capacity.
- [ ] Unpaid registration with no live hold does not occupy a spot; $0 and installment-1-paid registrations do.
- [ ] Commands are `SECURITY DEFINER` with `search_path = ''`; execute granted only to the roles that need them.
- [ ] Hold rows store `child_id` only; logs contain no child name, birth date, or payment secret.
- [ ] No card data; no Stripe call inside the capacity transaction.
- [ ] Audit entry on capacity change only; holds carry timestamps and state; application roles cannot update or delete audit rows.
- [ ] Cap-below-usage cannot drop a paid or held place.
- [ ] Concurrent last-spot test is in CI, not only a manual race.
- [ ] `division_full` body has `waitlistAvailable: false` and no queue length.
- [ ] Only `register` children take holds or charges; a `waitlist` child cannot reserve a place or be charged.
- [ ] Hidden waitlist routes cannot create entries or bypass the cap.
- [ ] No admin overbooking path remains reachable.
- [ ] No new outbound service. No secrets in the diff.

### `scripts/verify` plan

This brief PR changes only `specs/139-division-capacity/brief.md`. `scripts/verify --quick` is the check for this PR. It is not a full pass.

Implementation PR (after approval and after BE-18 has created the hold table), full lane:

1. Separate agent writes the tests above; they fail because the route, functions, and new error body are missing.
2. Builder implements commands, E126, error body, client updates, waitlist hide, overLimit removal, checkout hook. No hold-table create.
3. `scripts/verify --quick` during the work.
4. After review fixes: one full `scripts/verify`. Report the tier that ran.

## Open questions

Per-child intent request and response keys are **pending Tech Lead contract** from the blueprint. Implementation waits for that contract before adding those keys.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, spec 050, ADR 0032, live `place_limit` / waitlist / E126 packets, BE-34 AC
- [x] Brief written; no code
- [x] Tech Lead resolutions worked in (2026-12-29)
- [x] Remaining flags closed: counting, over-limit divisions, E126 role gate, SM073 (2026-12-29)
- [x] Spec renumbered to 139 for card #39
- [x] Owner decisions of 9:04 AM CT worked in (near full, per-child intent, contact fallback, BE-33 decline, no sibling discounts)
- [ ] Owner approval
- [ ] BE-17 merged (club contact email and phone; needed for contact-the-club UX, not for BE-34 API)
- [ ] BE-18 merged (`app.registration_checkout` and `app.division_capacity_hold` with checkout FK)
- [ ] Tests first (separate agent)
- [ ] Implementation (use BE-18 hold table; E126, check functions, error body, clients, waitlist hide)

### Changed after approval

### Deferred

- BE-33 waitlist reuse evaluation and offer counting. Declining an offer removes that child from the waitlist; they can rejoin at the end.
- ADR 0032 capacity amendment: owner-only file, implementation PR.
- WEB-15 capacity control, WEB-5 / MOB-3 full-division copy (those screens read Settings contact email and phone, or the primary Org Admin's email if Settings has none). Near-full display is a client computation from `available`.
- Per-child intent contract keys: pending Tech Lead contract from the blueprint.
