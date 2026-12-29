# 139 — Division capacity (BE-34)

**Lane:** full — the limit decides who gets a scarce place, the change writes season setup data, and a later slice adds a table and a migration (rules I, IV, VIII). The owner approves this brief before any code.

**Ticket:** BE-34.  
**Card:** #39  
**This pull request:** brief only. No app code, no migration, no tests.

Review on pull request 43 asked for six settlements. This brief answers them. Capacity counting follows ADR 0032.

## What and why

A club can cap how many children a division takes. `app.division.place_limit` already exists (migration 96). An admin already sets it with `PATCH /v1/admin/orgs/:orgId/seasons/:seasonId/divisions/:divisionId` (`placeLimit` on `DivisionUpdateRequest` in `packages/contracts/src/api/seasons.ts`; the route is `apps/api/src/routes/seasons.ts`). Today that write does not refuse a limit below the number of places already taken (`app.update_division` in `supabase/migrations/20261224000097_97_waitlist_commands.sql` writes `place_limit` with no usage check).

This brief splits the work. The first slice, on the current schema, refuses a limit below current usage and adds the error code. Holds, checkout, and any expiry job wait until the BE-18 brief exists.

## Goal

- Keep one way to set the limit: the existing division `PATCH` and `placeLimit`. Do not add a second route.
- Refuse a `placeLimit` below current usage with 409 `division_capacity_below_usage`, inside the existing error envelope.
- Leave the later hold and checkout work named, and unbuilt, until the BE-18 brief is approved.

## Non-goals

- A new `PUT .../capacity` route.
- Checkout holds, a hold table, and an expiry job, until the BE-18 brief exists.
- Changing the waitlist, or changing ADR 0032.
- Sibling discounts.
- Screens. The phone and web clients keep using the season detail they already load after a division save.

## Done when

First slice, current schema:

- A1. An admin with `season_setup.manage` lowers `placeLimit` through the existing division `PATCH`. If the new limit is below current usage, the API returns 409 and the standard envelope `{ "error": { "code": "division_capacity_below_usage", "message": "..." } }`. The division row is unchanged.
- A2. A limit equal to current usage is saved. A limit of null (no cap) is saved. Values outside 1–999 stay 422 `validation_failed`, as today.
- A3. A caller without `season_setup.manage` in that club still gets the same refusal the existing `PATCH` already returns (`requirePermission` in `apps/api/src/db/queries/authz.ts` throws `not_found`). Another club's division stays `not_found`.
- A4. Usage is the count in the rule below: every active registration, plus a live hold when holds exist, plus a running waitlist offer. Each child counts once. Payment method does not change the count.

Later slice, after the BE-18 brief:

- A5. Checkout holds, the hold expiry, and the concurrent last-place test land only after that brief names the checkout tables.

## Out of scope

- Building checkout, payments, or a hold table.
- A dedicated capacity route.
- Editing `docs/adr/`.

## What changes

- **Data:** no new table in the first slice. `app.update_division` gains the below-usage refusal. SQLSTATE `SM073` maps to `division_capacity_below_usage`.
- **API:** the existing division `PATCH` returns the new 409. No new path.
- **Screens:** none in the first slice.

## Principles touched

| Principle | Touched? | Why |
| --- | --- | --- |
| **I. Tenant Isolation** | Yes | The limit is club data. The existing `PATCH` already checks `season_setup.manage` and the division's club. The new refusal uses that same check. |
| **II. Data Minimization** | No new field | The first slice stores no new personal data. |
| **IV. Append-Only Audit** | Yes | A saved `placeLimit` change already writes `division.updated` with `placeLimit` before and after. A refused save writes nothing. |
| **VIII. No Card Data** | Later | Holds gate a later checkout. The first slice does not call Stripe. |
| **XII. Background checks** | No | This change stores no background-check data. |

## Plan

### E126 is not needed

The existing route already sets the same column:

- Request field: `placeLimit` on `DivisionUpdateRequest` (`packages/contracts/src/api/seasons.ts`).
- Handler: `PATCH .../divisions/:divisionId` calls `updateDivision` after `requirePermission(..., "season_setup.manage")` (`apps/api/src/routes/seasons.ts`).
- Command: `app.update_division` writes `place_limit` and audits `placeLimit` (`supabase/migrations/20261224000097_97_waitlist_commands.sql`).

A second `PUT` would write that column again and would need its own access answer. The first slice adds the below-usage refusal to `app.update_division` and leaves the route, the permission, and the 404 answer as they are. `available` for a later client can be read from the season detail the `PATCH` already returns, once that detail includes the count. The first slice does not add a new response shape.

### First slice: below-usage refusal

`app.update_division` already locks the season and the division (`app.division_in_org` in `supabase/migrations/20261202000029_29_commands_seasons.sql` uses `FOR UPDATE`). After the version check, if the patch sets `placeLimit` to a number and that number is below current usage, raise `SM073`. A null limit skips the check.

**Count rule.** A place is taken by an active registration, a live hold, or a running waitlist offer. Every active registration counts, whether the fee is paid by card, marked cash or cheque, still unpaid, or the family chose to pay later. A live hold counts. A running offer counts. The same child counts once if more than one of those is true. Today's function `app.places_held` already counts active registrations plus running offers (`supabase/migrations/20261224000097_97_waitlist_commands.sql`). The first slice uses that function. When holds exist, the same count adds each live hold whose child is not already counted.

**Admin override.** The limit binds families. An admin may register or place a child past the limit by confirming, as `app.place_registration` and `app.offer_places` already do with `p_over_limit` (`supabase/migrations/20261224000097_97_waitlist_commands.sql`). Lowering `placeLimit` below the current count is still refused: that save would hide places already taken. Raising the limit, or clearing it, stays allowed.

On the day the below-usage check ships, a child who is already registered and unpaid keeps the place, because every active registration already counts. A family already waiting still sees the waitlist. A family holding a running offer still holds that place, and the offer still counts.

`SM073` is the next code after `SM072` in `packages/contracts/src/errors.ts`. Map it to 409 `division_capacity_below_usage`. The body stays the existing envelope in `ApiErrorSchema`.

### Error envelope

`division_full` keeps `{ "error": { "code", "message" } }`. If a later slice needs the division id or whether a waitlist is available, those values are optional fields inside `error`, the same way `teamCount` is already optional on `ApiErrorSchema` (`packages/contracts/src/errors.ts`). `error` stays an object. This brief does not introduce a second error shape.

### Later slice: holds and checkout

Checkout holds wait for the BE-18 brief that creates the checkout tables. This brief does not guess that table's columns. When that slice is written:

- Per-child checkout intent, if that checkout brief keeps it: each item is `register` or `waitlist`. Only `register` items take a hold or a charge. Each child gets its own result. A failed waitlist join does not undo a sibling's completed payment.
- Contact shown with "contact the club" comes from club settings. If the settings email is empty, use the club's `created_by_adult_id` (`supabase/migrations/20261225000099_99_approval_schema.sql`) while that adult is still an active admin of the club; otherwise the active admin membership with the earliest `started_at`, then the membership id (`supabase/migrations/20261201000015_15_orgs_memberships.sql`). That lookup belongs to the settings work, not to this first slice.
- Decline of a later offer is a separate waitlist change, not this brief.

### Expiry job (later slice only)

The first slice has no job. ADR 0032 counts a running offer by reading the clock, with no job.

If the later hold slice needs a job, it runs in the API process on Render, started from `apps/api/src/index.ts` beside `startMaintenance` (`apps/api/src/admin/maintenance.ts`), which already runs an in-process timer. The timer calls one database function. It does not hold a transaction open across a Stripe call.

If that job is behind, a parent who opens checkout still sees the hold: the API treats a hold as live only while `expires_at` is in the future, and it does not release a hold whose payment is still successful or unresolved. The job catches up on the next pass. The parent is not asked to wait for the job.

### Concurrency

The below-usage check runs under the division lock `app.update_division` already takes. The "20 checkouts at once" test belongs to the later checkout slice, and it is an API integration test. pgTAP uses one session, so it cannot run that race. pgTAP in the first slice covers the refusal, the audit row, and the access check.

## Open questions

None. Counting and the admin override follow ADR 0032, as stated in the count rule.

## Tests first (separate agent)

First slice. Two clubs.

- Admin of club A sets `placeLimit` below current usage: 409 `division_capacity_below_usage`, standard envelope, row unchanged.
- Same admin sets the limit equal to usage, and sets null: saved.
- **Paid card registration** counts.
- **Cash or cheque mark** counts.
- **Pay-later registration** counts.
- **Unpaid active registration** counts.
- **Running waitlist offer** counts.
- The same child with both an active registration and a running offer counts once.
- A withdrawn or removed registration does not count.
- A family sign-up on a full division is refused. An admin placement with the override confirmed succeeds and the count may exceed the limit.
- Admin of club B, and a club A member without `season_setup.manage`: the same `not_found` the existing `PATCH` returns today.
- pgTAP: `SM073`, no audit row on refusal, one audit row on a saved change.
- The concurrent last-place test is not in this slice. When the checkout slice exists, that test is an API integration test with separate sessions, not pgTAP. A live hold then counts, and the same child is still counted once.

No test uses a sibling discount.

## `scripts/verify` plan

This pull request changes only this brief. `scripts/verify --quick` is the check. It is not a full pass.

The first implementation slice runs the tests above, `scripts/verify --quick`, and the slower tests for seasons and divisions. The full check waits for the full lane after review.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read the review on pull request 43 and the code it cites
- [x] Brief rewritten to that review
- [x] Counting rule and admin override written to follow ADR 0032
- [ ] Owner approval
- [ ] First slice: below-usage refusal on the existing division update

### Changed after approval

### Deferred

- Holds, checkout intent, contact lookup, and the expiry job: after the BE-18 brief.
- Waitlist behaviour stays as it is. Running offers keep counting.
