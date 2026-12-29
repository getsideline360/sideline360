# 136 — Division capacity (BE-34)

**Lane:** full — money-adjacent checkout, a new tenant table with RLS, audit of capacity changes, and a migration (rules I, II, IV, VIII). The owner (Juder Stidham) must approve this brief before any code or migration.

**Ticket:** BE-34. Pilot plan: core build, before registration opens.  
**Card:** #TBD — `scripts/board list` cannot see the board from this environment.  
**This pull request:** brief only. No app code, no migration, no tests.

## What and why

A club can cap how many children a division takes. When the cap is reached, checkout must refuse a new place instead of overselling. Org Admins set the cap through E126. Two families racing for the last place must not both get it. The same count later includes waitlist offers (BE-33); this ticket builds the count so that extension is a later add, not a rewrite.

Today `app.division.place_limit` already exists (migration 96, spec 050). Sign-up and waitlist commands already lock the division and return 409 `division_full`. What does not exist: E126, `app.division_capacity_hold`, counting paid registrations plus in-progress checkout holds, refusing a cap below current usage, and the E027 checkout hook. E027 itself is not built (BE-4, BE-5, BE-18, BE-26).

## Goal

- Keep (do not duplicate) `app.division.place_limit` as the capacity: 1–999, or null for unlimited.
- Deliver E126 so an Org Admin of that club can set it.
- Add one reusable capacity service that counts, once per child: paid active registrations (a paid first installment counts as paid), in-progress checkout holds, and any existing legacy running offers.
- Check and reserve atomically under a division row lock. A full division returns 409 `division_full`.
- Build the column (already present), E126, the hold table, and the check/reserve functions with tests now. Wire the E027 create hook after BE-4, BE-5, BE-18 and BE-26 land.

## Non-goals

- Waitlist join, offers, expiry, emails, E117–E125, E127 (BE-33 / WEB-26 / MOB-28).
- Admin and parent screens (WEB-15, WEB-5, MOB-3). Clients later show **This division is full, contact the club**.
- Changing E126 payload keys.
- Admin overbooking of a full division.
- Holding a database transaction across a Stripe call.
- Remote database access, staging pushes, or live Stripe keys.

## Done when

- A1. An Org Admin sets `placeLimit` 1–999 or null through E126. The 200 body is exactly `{divisionId, placeLimit, available, version}`. Stale `expectedVersion` is 409 `edit_conflict`. A cap below current usage is 409 `division_capacity_below_usage`. Values outside 1–999, fractions, and unknown keys are 422 `validation_failed`.
- A2. Coach, Team Mom, a parent, and League Admin cannot set capacity. Another club's Org Admin cannot read or change it.
- A3. The capacity service, called under the lock, reports used places as paid registrations + active holds + legacy running offers, each child once. Unlimited (`place_limit` null) never refuses.
- A4. With one place left, 20 concurrent reserve attempts yield exactly one success and 19 refusals of `division_full`. An idempotent retry of the winner does not reserve twice.
- A5. An in-progress hold counts until it converts, is released, or expires. Expiry is 30 minutes (schema default). A hold is not released while a payment is successful or unresolved.
- A6. Lowering the cap below current usage is refused and removes nobody. Raising the cap, or setting null, makes the new places available to ordinary checkout while the waitlist is disabled.
- A7. After BE-18 exists, E027 create calls this service before Stripe; E027 preview does not reserve. Until then the service is tested without the HTTP checkout route.

## Out of scope

- Building E024, E027, Stripe checkout, installments, or Idempotency-Key storage.
- Disabling or rewriting the live 050 waitlist in this brief's first implementation slice, except as flagged below.
- ADR edits (`docs/adr/` is owner-only). The implementation PR records the capacity change to ADR 0032 for the owner to accept.

## What changes (after approval)

- **Data:** reuse `app.division.place_limit`. New table `app.division_capacity_hold`. New command functions. Catalog guards and the persona × table matrix gain the new table.
- **API:** E126. Later: E027 create/preview `division_full` body.
- **Screens:** none in this ticket.

## Principles touched (from `docs/rules.md`)

Confirmed against the constitution:

| Principle | Touched? | Why |
| --- | --- | --- |
| **I. Tenant Isolation** | Yes | Holds and capacity writes are org data. RLS on, no client grants, commands check the same authz as RLS. Persona matrix for two clubs. |
| **II. Data Minimization** | Yes | `child_id` on a hold is personal data. Purpose: know whose place is reserved. Not sensitive-tier (no medical, address, or birth date). Holds never appear in logs or error bodies. |
| **IV. Append-Only Audit** | Yes | Setting capacity is already audited as `division.updated` with `placeLimit`. Hold create, convert, and release gate a paid place and must write an audit entry in the same transaction. Application roles cannot edit audit rows. |
| **VIII. No Card Data** | Yes (money-adjacent) | Capacity gates checkout. No card fields. Stripe is called only after the hold commits. |
| **XII. Background Checks Stored as Status Only** | **No** | This ticket stores no background-check data. Listed here because the task named XII; the implementation must not add any. |

Also kept: V (any active guardian of every child on a checkout), XI/XIII (no screens here).

## Plan

### Approach

One capacity number lives on the division: existing `place_limit`. Do not add a second `capacity` column. E126 is a dedicated PUT that writes the same column `PATCH .../divisions/:divisionId` already writes as `placeLimit`, under the same `season_setup.manage` permission (held by Org Admin).

The reusable service is three database functions, all `security definer`, `search_path = ''`:

1. `app.division_places_used(p_division uuid) returns int` — count only; no lock.
2. `app.division_capacity_available(p_division uuid) returns int` — `null` limit → a large sentinel or SQL null meaning unlimited; otherwise `greatest(place_limit - used, 0)`.
3. `app.reserve_division_places(...)` — lock, recount, insert holds or raise.

BE-33 later extends (1) to count `app.waitlist_offer` rows in `active` or `canceling`. Until that table exists, (1) counts legacy running offers via existing `app.places_offered`. Waiting entries that are not offered do **not** reserve a free place while the waitlist is disabled.

**Build now:** hold table, the three functions, E126, refuse cap-below-usage on E126 and on `update_division`'s `placeLimit` patch, tests against the functions (and E126 HTTP).  
**Wire later:** E027 create/preview, convert hold on payment or free completion, release on abandon, expiry job with Stripe reconciliation, multi-child all-or-nothing. Those need `app.registration_checkout` (BE-18) and payment idempotency (BE-26).

### Migration outline (implementation PR, not this one)

Next migration numbers after 101.

**`app.division.place_limit`:** already `smallint check (place_limit between 1 and 999)`, null = unlimited. No new column. Catalog guard `columns_are` for `app.division` already lists `place_limit`.

**New table `app.division_capacity_hold`** (schema 3.19, with the checkout FK deferred):

```sql
create table app.division_capacity_hold (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references app.organization(id) on delete restrict,
  season_id uuid not null,
  division_id uuid not null,
  child_id uuid not null references app.child(id) on delete restrict,
  checkout_id uuid, -- FK to app.registration_checkout added when BE-18 lands
  state text not null default 'active' check (state in ('active','converted','released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (division_id, season_id, organization_id)
    references app.division(id, season_id, organization_id) on delete restrict
);
create unique index division_capacity_hold_one_active
  on app.division_capacity_hold (organization_id, season_id, child_id) where state = 'active';
create index division_capacity_hold_by_division
  on app.division_capacity_hold (organization_id, division_id) where state = 'active';
create index division_capacity_hold_expires
  on app.division_capacity_hold (expires_at) where state = 'active';
```

`app.division` already has `unique (id, season_id, organization_id)` (`division_id_season_org_key`, migration 30).

**RLS / authz:** enable RLS. `revoke all` from `public`, `anon`, `authenticated`, `service_role`, `api_service`. No permissive policy: clients cannot read or write holds. All access through the security-definer commands. Add the table to `010_catalog_guards.sql` and the persona × table matrix (every persona × SELECT/INSERT/UPDATE/DELETE expects denial). Commands that write holds call `app.require_actor()` and the guardian or permission check for the operation.

**Constraints:** state machine only `active → converted` or `active → released`. Converted and released rows do not change. `expires_at` is set at insert (`now() + interval '30 minutes'`).

**E126 command:** `app.set_division_capacity(p_org, p_season, p_division, p_expected_version, p_place_limit)`  
Requires `season_setup.manage`. Locks season then division (see concurrency). Stale version → `SM022`. Archived season → `SM026`. `p_place_limit` not null and not in 1–999 → `SM009` `placeLimit`. If `p_place_limit` is not null and `division_places_used >= p_place_limit` wait: used **>** new limit → new SM for `division_capacity_below_usage`. Used **=** new limit is allowed (full, nobody removed). Audit `division.updated` with before/after `placeLimit`. Returns `{divisionId, placeLimit, available, version}`.

`available` in the E126 body is `place_limit - used`, floored at 0; when `placeLimit` is null, FLAG the numeric value (schema/contracts do not say). Recommendation: `available: null` when unlimited — **FLAG FOR TECH LEAD** because that would add a meaning to a published key without changing the key name.

### Concurrency design

**Chosen mechanism:** row lock on the division, `SELECT ... FOR NO KEY UPDATE`, after locking the season, matching schema 3.19 and the 050 waitlist commands. Not an advisory lock (the division row is the scarce resource; an advisory lock can drift from the row). Not `SERIALIZABLE` (retries on every checkout, and the rest of the API runs `READ COMMITTED`).

**Lock order for every capacity operation:** season → child rows in id order → division rows in id order (`FOR NO KEY UPDATE`) → hold / checkout / registration / payment rows. Never hold the transaction across Stripe.

**Race this prevents.** Division limit 20, used 19. Two checkouts, A and B, both for the last place:

1. Without a lock, both read `used = 19`, both decide there is room, both insert a hold. Used becomes 21.
2. With the lock, A locks the division, recounts 19, inserts a hold, commits. B waits, then recounts 20, raises `division_full`. Exactly one place is taken.

The same lock is taken by E126 when lowering the cap, so a lower cannot land between B's count and B's insert.

**Count in a new statement after the lock.** In `READ COMMITTED`, a count in the same statement that waited for the lock can still see a snapshot from before the wait. 050 already counts in a new statement after `FOR NO KEY UPDATE`.

**In-progress holds expire.** Insert sets `expires_at = now() + 30 minutes`. A hold with `state = 'active'` and `expires_at > now()` counts. At or after `expires_at`, API paths treat it as not holding a place even if the job has not run, **except** when a payment for that checkout is `succeeded` or still unresolved (`processing` / unknown). Those keep counting until convert or confirmed cancel.

**Expiry job (later slice, with BE-18/BE-26):** every five minutes, read candidate ids without locking, then lock in the common order, recheck, reconcile Stripe, then set `released`. Never release on a timer alone if Stripe might have captured. Convert (`active → converted`) happens in the same transaction that activates the paid (or free) registration.

**Idempotent retry:** unique active hold per `(organization_id, season_id, child_id)`. The same checkout retry finds the existing active hold and does not insert a second.

### E126 contract (from 02 — keys must not change)

`PUT /v1/admin/orgs/:orgId/seasons/:seasonId/divisions/:divisionId/capacity` — Org Admin.

Request:

```json
{"placeLimit":20,"expectedVersion":3}
```

200:

```json
{"divisionId":"div_1","placeLimit":20,"available":0,"version":4}
```

`placeLimit` is 1–999 or null for unlimited. Before the waitlist ships, new places are available to normal checkout. After it ships, new places stay reserved for waiting families (BE-33).

Errors named by the contract: 409 `division_capacity_below_usage`, 409 `edit_conflict`, 422 `validation_failed`. Also the usual 401, 404, 429.

Unknown body fields → 422 `validation_failed`. `Cache-Control: no-store`.

**409 `division_full` (checkout, later hook; keys must not change):**

Until the waitlist ships:

```json
{"error":{"code":"division_full","message":"This division is full, contact the club","waitlistOptions":[{"childId":"ch_1","seasonId":"seas_1","programId":"prog_1","divisionId":"div_1","canJoinWaitlist":false,"existingEntryId":null}]}}
```

Preview does not reserve. Create reserves before Stripe. If any item in a multi-child checkout is full, create no checkout, payment, or discount redemption.

### FLAG FOR TECH LEAD

Conflicts between the task wording, the attached packets, and this repository. Implementation must not guess these.

1. **Column name.** The task says "capacity column on division". Schema 3.19, BE-34 AC, and E126 all reuse existing `app.division.place_limit` / JSON `placeLimit`. Recommendation: reuse `place_limit`; do not add `capacity`.
2. **E126 `available` when unlimited.** Contract shows a number (`0`). Unlimited has no remainder. Recommendation: `null`. Confirm before coding.
3. **Who is denied, and with which status.** Contract §12: Coach, Team Mom, League Admin → 403 `forbidden`; other org → 404. This API today: missing `season_setup.manage` in the path org → **404** `not_found` (`requirePermission`). E126 must pick one. Recommendation: keep this repo's 404 for "no permission in this org" unless the owner wants the blueprint's 403 on this new route only.
4. **`division_full` body.** Live API maps SM064 to `{divisionId:"full"}` and message `This division is full.` Blueprint checkout body uses `waitlistOptions` and message `This division is full, contact the club`. Changing the live 050 body would break current mobile waitlist clients. Recommendation: keep the 050 body on existing sign-up/waitlist routes; use the blueprint body only on E024/E027 when those routes exist.
5. **Lowering below usage.** Spec 050 A1 and current tests allow lowering `placeLimit` below `placesHeld` ("removes nobody"). BE-34 / E126 refuse with 409 `division_capacity_below_usage`. Recommendation: refuse on E126 **and** on the existing PATCH `placeLimit` path, and update 050 tests. Owner must accept the behaviour change.
6. **What "paid" means before BE-18.** Today an active `season_registration` is created at sign-up and may still be unpaid; `app.places_held` counts every active registration. BE-34 counts **paid** registrations plus in-progress holds. Until checkout exists, counting only paid rows would free places held by unpaid sign-ups. Recommendation: until E027 ships, keep counting active registrations (paid or not) plus holds; switch to paid-only when checkout create is the only path onto a roster.
7. **Hold table vs missing checkout.** `division_capacity_hold.checkout_id` references `app.registration_checkout`, which BE-18 has not created. Recommendation: create the hold table now with nullable `checkout_id` and no FK; add the composite FK in the BE-18/hook PR.
8. **`programId` in `waitlistOptions`.** BE-4 (programs) is not built. `app.division` has no `program_id` yet. The later checkout error cannot fill `programId` until BE-4 lands.
9. **Disable live waitlist.** BE-34 AC: disable legacy waitlist entry points so they cannot bypass capacity; freed places go to ordinary checkout. 050 waitlist is live in this repo (routes, tests, phone). Disabling it is a product change. This brief's first slice does not disable it; the hook slice must, if the owner confirms.
10. **Overbooking override.** 050 lets an admin place over the limit with `overLimit`. Schema 3.19 disables that for the pilot. Confirm 050 `place_registration(..., p_over_limit)` is refused in the implementation PR.
11. **Already over the limit at migration.** Schema: keep existing registrations, accept no new holds until usage falls. Confirm that rule for clubs that already lowered a 050 limit below usage.
12. **Lock mode.** 050 `division_in_org` uses `FOR UPDATE` on season and division. Schema 3.19 asks `FOR NO KEY UPDATE` on division. Recommendation: new capacity commands use `FOR NO KEY UPDATE`; do not rewrite 050 locks in this ticket unless a deadlock test fails.
13. **New SQLSTATE** for `division_capacity_below_usage` is unassigned (SM064–SM071 are taken). Implementation picks the next free SM code and adds it to `packages/contracts` `SM_MAPPING`.
14. **`X-Client: web`.** Contract §12 says admin waitlist routes are web only. E126 is in that table. This API does not implement `web_only` today. Confirm whether E126 is web-only.
15. **Audit of holds.** Rule IV lists money. Holds are not a charge, but they gate one. Recommendation: audit create/convert/release with ids only, no child name in logs.
16. **30-minute hold TTL** is a schema "implementation default", not a Jason decision. Confirm 30.

### Tests first (separate agent; two clubs, two families)

The test agent writes these before the builder. Fixtures: org A and org B, each with an Org Admin; org A also has Coach, Team Mom, a parent guardian, and a League Admin persona.

**E126**

- Org Admin A sets 20, then null, then 1. 200 keys exactly `divisionId`, `placeLimit`, `available`, `version`. Version increments.
- Stale `expectedVersion` → 409 `edit_conflict`; row unchanged.
- `placeLimit` 0, 1000, 1.5, `"20"`, extra key → 422.
- Cap lowered below current usage → 409 `division_capacity_below_usage`; usage unchanged; nobody removed.
- Cap set equal to usage → 200; division full; next reserve fails.
- Coach, Team Mom, parent, League Admin of org A denied. Org B admin PUT on org A's division denied. Direct table writes denied.

**Capacity service**

- Unlimited division: reserve always succeeds.
- Used count: paid registration, paid first installment, active hold, legacy running offer; same child in two of those counts once.
- Waiting (not offered) legacy entry does not consume a free place while waitlist is disabled.
- Expired hold (`expires_at <= now()`) does not count, unless a succeeded or unresolved payment is attached (later, when payment rows exist; until then, unit-test the clock rule on the hold row).
- Idempotent second reserve for the same child/checkout does not increment used.
- **Concurrent last spot:** limit N, used N-1, 20 concurrent `reserve` calls: one success, 19 `division_full`. Repeat with E126 lowering the cap racing a reserve.
- Cross-tenant: org B cannot reserve org A's division; composite FK rejects a hold whose `division_id` belongs to another org.

**Later, with the checkout hook**

- E027 preview on a full division returns 409 and inserts no hold.
- E027 create on a full division returns the waitlist-disabled `division_full` body; no Stripe call.
- Multi-child checkout with one full division creates nothing.
- Successful payment converts the hold; abandon/expiry releases only after payment is confirmed not successful.
- 20 concurrent HTTP checkouts, one place left: one 201, nineteen 409.

pgTAP owns RLS, grants, catalog, lock/count, and command errors. API integration owns E126 authz and the 409 bodies. Existing 050 waitlist tests stay green until FLAG 5 and FLAG 9 are decided; if the owner accepts FLAG 5, those tests change in the same implementation PR.

### Security-review checklist (implementation PR)

- [ ] RLS enabled on `app.division_capacity_hold`; no grants to `anon` / `authenticated` / `api_service`; catalog guard and persona matrix updated; two orgs in fixtures.
- [ ] E126 checks `season_setup.manage` in the path org; division and season ids must belong to that org; cross-org ids do not leak existence beyond the chosen 404/403 rule.
- [ ] Coach, Team Mom, parent, League Admin cannot set capacity.
- [ ] Commands are `SECURITY DEFINER` with `search_path = ''`; execute granted only to the roles that need them.
- [ ] Hold rows store `child_id` only; error bodies and logs contain no child name, birth date, or payment secret.
- [ ] No card data; no Stripe call inside the capacity transaction.
- [ ] Audit entry on capacity change and on hold state change; application roles cannot update or delete audit rows.
- [ ] Cap-below-usage cannot drop a paid or held place.
- [ ] Concurrent last-spot test is in CI, not only a manual race.
- [ ] Waitlist-disabled `division_full` body has `canJoinWaitlist: false` and no queue length.
- [ ] No new outbound service. No secrets in the diff.

### `scripts/verify` plan

This brief PR changes only `specs/136-division-capacity/brief.md`. `scripts/verify --quick` is the check for this PR. It is not a full pass.

Implementation PR (after approval), full lane:

1. Separate agent writes the tests above; they fail because the route and functions are missing.
2. Builder implements migration, commands, E126.
3. `scripts/verify --quick` during the work.
4. After review fixes: one full `scripts/verify` (Docker; phone flows as selected). Report the tier that ran.
5. Checkout-hook PR later repeats the concurrent last-spot test over HTTP.

## Open questions

Only the owner can close these. Recommendations are in **FLAG FOR TECH LEAD**.

1. Reuse `place_limit`, or add a new `capacity` column?
2. E126 `available` when `placeLimit` is null: `null`, or a number?
3. E126 denial: keep this API's 404, or blueprint 403 `forbidden` for Coach / Team Mom / League Admin?
4. Apply cap-below-usage refusal to the existing PATCH `placeLimit` path (behaviour change from 050)?
5. Until checkout exists, count unpaid active registrations toward the cap?
6. Disable the live 050 waitlist in the BE-34 hook slice?
7. Hold TTL 30 minutes?
8. Is E126 web-only (`X-Client: web`)?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, spec 050, ADR 0032, live `place_limit` / waitlist / E126 packets, BE-34 AC
- [x] Brief written; no code
- [ ] Owner approval
- [ ] Tests first (separate agent)
- [ ] Implementation (column already present; holds, E126, check functions)
- [ ] Checkout hook after BE-4, BE-5, BE-18, BE-26

### Changed after approval

### Deferred

- E027/E024 hook, hold convert/release, expiry job with Stripe reconciliation: after BE-18 and BE-26.
- BE-33 offer counting.
- ADR 0032 capacity amendment: owner-only file, implementation PR.
- WEB-15 capacity control, WEB-5 / MOB-3 full-division copy.
