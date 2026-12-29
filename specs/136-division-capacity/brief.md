# 136 — Division capacity (BE-34)

**Lane:** full — money-adjacent checkout, a new tenant table with RLS, audit of capacity changes, and a migration (rules I, II, IV, VIII). The owner (Juder Stidham) must approve this brief before any code or migration.

**Ticket:** BE-34. Pilot plan: core build, before registration opens.  
**Card:** #TBD — `scripts/board list` cannot see the board from this environment.  
**This pull request:** brief only. No app code, no migration, no tests.

Tech Lead decisions (2026-12-29): the repo wins where the attached blueprint is stale. Those calls are written into this brief. Remaining gaps are listed at the end as **FLAG FOR TECH LEAD**.

## What and why

A club can cap how many children a division takes. When the cap is reached, sign-up and checkout refuse a new place instead of overselling. Org Admins set the cap through E126. Two families racing for the last place must not both get it. The same count later includes waitlist offers (BE-33); this ticket builds the count so that extension is a later add, not a rewrite.

Today `app.division.place_limit` already exists (migration 96, spec 050). Sign-up and waitlist commands already lock the division and return 409 `division_full` with `{divisionId:"full"}`. What does not exist: E126, `app.division_capacity_hold`, refusing a cap below current usage, hiding the live 050 waitlist, and the checkout hook. `app.registration_checkout` arrives with BE-18, so BE-34's implementation lands after BE-18.

## Goal

- Reuse `app.division.place_limit` as the capacity: 1–999, or null for unlimited. Do not add a `capacity` column.
- Deliver E126 so an Org Admin of that club can set it. When the division is unlimited, `available` is `null`.
- Add one reusable capacity service that counts, once per child: paid active registrations (a paid first installment counts as paid), in-progress checkout holds, and any existing legacy running offers.
- Check and reserve atomically under `SELECT ... FOR NO KEY UPDATE` on the division. A full division returns 409 with body `{error:"division_full", divisionId, waitlistAvailable:false}`.
- Hide the live 050 waitlist for the pilot. BE-33 evaluates whether to reuse those records.
- No admin overbooking override in the pilot.

## Non-goals

- Waitlist join, offers, expiry, emails, E117–E125, E127 (BE-33 / WEB-26 / MOB-28). BE-33 decides reuse of the hidden 050 waitlist.
- Admin capacity screens and parent checkout screens (WEB-15, WEB-5, MOB-3), except updating existing mobile clients that read today's `division_full` body.
- Changing E126 payload keys (`divisionId`, `placeLimit`, `available`, `version`).
- Admin overbooking of a full division.
- Holding a database transaction across a Stripe call.
- Remote database access, staging pushes, or live Stripe keys.

## Done when

- A1. An Org Admin sets `placeLimit` 1–999 or null through E126. The 200 body is exactly `{divisionId, placeLimit, available, version}`. When `placeLimit` is null, `available` is null. Stale `expectedVersion` is 409 `edit_conflict`. A cap below current usage is 409 `division_capacity_below_usage`. Values outside 1–999, fractions, and unknown keys are 422 `validation_failed`.
- A2. Coach, Team Mom, a parent, and League Admin of the same club receive 403 `forbidden` on E126. Another club's Org Admin receives 404 `not_found`.
- A3. The capacity service, called under the lock, reports used places as paid registrations + active holds + legacy running offers, each child once. Unlimited (`place_limit` null) never refuses.
- A4. With one place left, 20 concurrent reserve attempts yield exactly one success and 19 refusals of `division_full`. An idempotent retry of the winner does not reserve twice.
- A5. An in-progress hold counts until it converts, is released, or expires. Holds last 30 minutes. A hold is not released while a payment is successful or unresolved.
- A6. Lowering the cap below current usage is refused and removes nobody. Raising the cap, or setting null, makes the new places available to ordinary checkout while the waitlist is hidden.
- A7. After BE-18, checkout create calls this service before Stripe; checkout preview does not reserve. Existing sign-up and placement routes that today return `division_full` use the new body, and existing mobile clients are updated in the same implementation PR.
- A8. Live 050 waitlist join, leave, offer, and related screens are hidden for the pilot. Existing waitlist rows stay in the database. An admin cannot place or offer over the limit.

## Out of scope

- Building BE-18's checkout tables, Stripe checkout, installments, or Idempotency-Key storage. BE-34 waits for those.
- ADR edits (`docs/adr/` is owner-only). The implementation PR records the capacity change to ADR 0032 for the owner to accept.
- Re-enabling the waitlist (BE-33).

## What changes (after approval, and after BE-18)

- **Data:** reuse `app.division.place_limit`. New table `app.division_capacity_hold` with FK to `app.registration_checkout`. New command functions. Catalog guards and the persona × table matrix gain the new table.
- **API:** E126. `division_full` body change on every route that returns it. `forbidden` and `division_capacity_below_usage` added to `packages/contracts`. Waitlist routes refuse while the pilot hide is on.
- **Screens:** existing mobile waitlist and placement clients updated for the new `division_full` body; waitlist entry points hidden. No new capacity screen in this ticket.

## Principles touched (from `docs/rules.md`)

| Principle | Touched? | Why |
| --- | --- | --- |
| **I. Tenant Isolation** | Yes | Holds and capacity writes are org data. RLS on, no client grants, commands check the same authz as RLS. Persona matrix for two clubs. Same-club non-admin is 403; other club is 404. |
| **II. Data Minimization** | Yes | `child_id` on a hold is personal data. Purpose: know whose place is reserved. Not sensitive-tier. Holds never appear in logs. The `division_full` body carries `divisionId` only, no child name. |
| **IV. Append-Only Audit** | Yes | Capacity changes are audited as `division.updated` with before/after `placeLimit`. Holds are tracked by `created_at`, `updated_at`, `expires_at`, and `state`, not by audit rows. Application roles cannot edit audit rows. |
| **VIII. No Card Data** | Yes (money-adjacent) | Capacity gates checkout. No card fields. Stripe is called only after the hold commits. |
| **XII. Background Checks Stored as Status Only** | No | This ticket stores no background-check data. |

Also kept: V (any active guardian of every child on a checkout), XI/XIII (client updates for the error body and hidden waitlist must remain usable on a phone).

## Plan

### Sequence

BE-34 implementation starts only after BE-18 has merged `app.registration_checkout`. The hold table is created with its checkout FK in that implementation, not as a stub. BE-4, BE-5, and BE-26 remain prerequisites of the checkout hook, as BE-18 already depends on them.

Until that implementation PR: no migration, no route, no client change.

### Approach

One capacity number lives on the division: existing `place_limit`. E126 is a dedicated PUT that writes the same column `PATCH .../divisions/:divisionId` already writes as `placeLimit`. Both paths refuse a cap below current usage.

The reusable service is three database functions, all `security definer`, `search_path = ''`:

1. `app.division_places_used(p_division uuid) returns int` — count only; no lock.
2. `app.division_capacity_available(p_division uuid) returns int` — SQL null when `place_limit` is null; otherwise `greatest(place_limit - used, 0)`.
3. `app.reserve_division_places(...)` — lock, recount, insert holds or raise.

BE-33 later extends (1) to count waitlist offers. Until then, (1) counts legacy running offers via existing `app.places_offered`. Waiting entries that are not offered do not reserve a free place while the waitlist is hidden.

**Same implementation PR:** hold table with checkout FK, the three functions, E126, cap-below-usage on E126 and on `update_division`, new `division_full` body, client updates, hide 050 waitlist, disable 050 `overLimit`, checkout create/preview hook, convert/release holds, 30-minute expiry with payment reconciliation.

### Migration outline (implementation PR, after BE-18)

Next migration numbers after whatever BE-18 adds.

**`app.division.place_limit`:** already `smallint check (place_limit between 1 and 999)`, null = unlimited. No new column.

**New table `app.division_capacity_hold`:**

```sql
create table app.division_capacity_hold (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references app.organization(id) on delete restrict,
  season_id uuid not null,
  division_id uuid not null,
  child_id uuid not null references app.child(id) on delete restrict,
  checkout_id uuid,
  state text not null default 'active' check (state in ('active','converted','released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (division_id, season_id, organization_id)
    references app.division(id, season_id, organization_id) on delete restrict,
  foreign key (checkout_id, organization_id)
    references app.registration_checkout(id, organization_id) on delete restrict
);
create unique index division_capacity_hold_one_active
  on app.division_capacity_hold (organization_id, season_id, child_id) where state = 'active';
create index division_capacity_hold_by_division
  on app.division_capacity_hold (organization_id, division_id) where state = 'active';
create index division_capacity_hold_expires
  on app.division_capacity_hold (expires_at) where state = 'active';
```

`app.division` already has `unique (id, season_id, organization_id)`. The checkout composite unique key is BE-18's to provide; BE-34's FK uses it.

**RLS / authz:** enable RLS. `revoke all` from `public`, `anon`, `authenticated`, `service_role`, `api_service`. No permissive policy. All access through security-definer commands. Add the table to `010_catalog_guards.sql` and the persona × table matrix (every persona × SELECT/INSERT/UPDATE/DELETE expects denial).

**Constraints:** state machine only `active → converted` or `active → released`. Converted and released rows do not change. `expires_at` is set at insert to `now() + interval '30 minutes'`. Hold lifecycle is read from `state` and the three timestamps.

**E126 command:** `app.set_division_capacity(p_org, p_season, p_division, p_expected_version, p_place_limit)`  
Org Admin of that club (`season_setup.manage`). Same-club caller without that permission: 403 `forbidden`. Other club or unknown ids: 404 `not_found`. Locks season then division with `FOR NO KEY UPDATE`. Stale version → `SM022`. Archived season → `SM026`. `p_place_limit` not null and not in 1–999 → `SM009` `placeLimit`. Used **>** new limit → **SM073** `division_capacity_below_usage` (409). Used **=** new limit is allowed. Audit `division.updated` with before/after `placeLimit`. Returns `{divisionId, placeLimit, available, version}` with `available: null` when unlimited.

**SQLSTATE proposal:** repo convention is `SM` plus the next unused three-digit code. Highest mapped code today is `SM072` (`already_approved`). Propose **SM073** for `division_capacity_below_usage`, 409, added to `SM_CODES` and `SM_MAPPING`.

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

Errors: 409 `division_capacity_below_usage`, 409 `edit_conflict`, 422 `validation_failed`, 403 `forbidden` (same club, not Org Admin), 404 `not_found` (other club or unknown id). Also 401 and 429.

Unknown body fields → 422 `validation_failed`. `Cache-Control: no-store`.

### `division_full` body (Tech Lead; replaces both the live 050 body and the stale blueprint `waitlistOptions` body)

```json
{"error":"division_full","divisionId":"div_1","waitlistAvailable":false}
```

HTTP status remains 409. `waitlistAvailable` is false for the whole pilot hide. The implementation PR updates:

- `apps/api/src/db/errors.ts` (today SM064 → `{divisionId:"full"}`)
- `packages/contracts` error envelope if the new shape cannot pass `ApiErrorSchema` as it stands
- existing mobile readers (`isApiError(..., "division_full")` and screens in registration, place sheet, sign-up, waitlist admin)
- API integration tests that assert `division_full`

Preview does not reserve. Create reserves before Stripe. If any item in a multi-child checkout is full, create no checkout, payment, or discount redemption.

### Pilot hide and overbooking

- Hide 050 waitlist join, leave, offer, take-back, remove, and parent/admin waitlist reads for the pilot. Keep the tables and rows. BE-33 evaluates reuse.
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
- Used count: paid registration, paid first installment, active hold, legacy running offer; same child in two of those counts once.
- Waiting (not offered) legacy entry does not consume a free place while the waitlist is hidden.
- Hold younger than 30 minutes counts. Hold at or past `expires_at` does not count, unless a succeeded or unresolved payment is attached.
- Idempotent second reserve for the same child/checkout does not increment used.
- **Concurrent last spot:** limit N, used N-1, 20 concurrent `reserve` calls: one success, 19 `division_full`. Repeat with E126 lowering the cap racing a reserve.
- Cross-tenant: org B cannot reserve org A's division; composite FK rejects a hold whose `division_id` belongs to another org.
- Admin placement with `overLimit` is refused.

**Checkout hook and clients (same implementation PR, after BE-18)**

- Checkout preview on a full division returns 409 and inserts no hold.
- Checkout create on a full division returns `{error:"division_full", divisionId, waitlistAvailable:false}`; no Stripe call.
- Multi-child checkout with one full division creates nothing.
- Successful payment converts the hold; abandon/expiry releases only after payment is confirmed not successful.
- 20 concurrent HTTP checkouts, one place left: one success, nineteen 409.
- Existing mobile `division_full` handlers still recognise the refusal after the body change.
- Hidden waitlist routes create no entries; a freed place can be taken by ordinary checkout.

pgTAP owns RLS, grants, catalog, lock/count, and command errors. API integration owns E126 authz and the 409 bodies.

### Security-review checklist (implementation PR)

- [ ] RLS enabled on `app.division_capacity_hold`; no grants to `anon` / `authenticated` / `api_service`; catalog guard and persona matrix updated; two orgs in fixtures.
- [ ] E126: same-club non-admin → 403 `forbidden`; other club → 404 `not_found`; division and season ids must belong to the path org.
- [ ] Coach, Team Mom, parent, League Admin cannot set capacity.
- [ ] Commands are `SECURITY DEFINER` with `search_path = ''`; execute granted only to the roles that need them.
- [ ] Hold rows store `child_id` only; logs contain no child name, birth date, or payment secret.
- [ ] No card data; no Stripe call inside the capacity transaction.
- [ ] Audit entry on capacity change only; holds carry timestamps and state; application roles cannot update or delete audit rows.
- [ ] Cap-below-usage cannot drop a paid or held place.
- [ ] Concurrent last-spot test is in CI, not only a manual race.
- [ ] `division_full` body has `waitlistAvailable: false` and no queue length.
- [ ] Hidden waitlist routes cannot create entries or bypass the cap.
- [ ] No admin overbooking path remains reachable.
- [ ] No new outbound service. No secrets in the diff.

### `scripts/verify` plan

This brief PR changes only `specs/136-division-capacity/brief.md`. `scripts/verify --quick` is the check for this PR. It is not a full pass.

Implementation PR (after approval and after BE-18), full lane:

1. Separate agent writes the tests above; they fail because the route, functions, and new error body are missing.
2. Builder implements migration, commands, E126, error body, client updates, waitlist hide, overLimit removal, checkout hook.
3. `scripts/verify --quick` during the work.
4. After review fixes: one full `scripts/verify`. Report the tier that ran.

## Open questions

None left for the owner from the first brief's flags. Remaining items are listed below for the Tech Lead.

## FLAG FOR TECH LEAD

1. **What counts as used before every registration is paid through checkout.** BE-34 counts paid registrations plus in-progress holds. Today's sign-up creates an active `season_registration` that may still be unpaid, and `app.places_held` counts every active registration. After BE-18, confirm whether unpaid active registrations still occupy a place until checkout is the only path onto a roster.
2. **Divisions already over the limit.** If a 050 club already lowered `placeLimit` below usage, schema 3.19 keeps existing registrations and accepts no new holds until usage falls. Confirm that rule for the implementation.
3. **E126 and `X-Client: web`.** The attached contracts mark admin waitlist routes web-only. This API does not implement `web_only`. Confirm whether E126 is web-only.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, spec 050, ADR 0032, live `place_limit` / waitlist / E126 packets, BE-34 AC
- [x] Brief written; no code
- [x] Tech Lead resolutions worked in (2026-12-29)
- [ ] Owner approval
- [ ] BE-18 merged (`app.registration_checkout`)
- [ ] Tests first (separate agent)
- [ ] Implementation (holds with checkout FK, E126, check functions, error body, clients, waitlist hide)

### Changed after approval

### Deferred

- BE-33 waitlist reuse evaluation and offer counting.
- ADR 0032 capacity amendment: owner-only file, implementation PR.
- WEB-15 capacity control, WEB-5 / MOB-3 full-division copy.
