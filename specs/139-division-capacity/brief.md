# 139 — Division capacity (BE-34)

**Lane:** left to the reviewer. This brief does not choose quick or full. The reviewer approves the brief before any code.

**Ticket:** BE-34.  
**Card:** #39  
**This pull request:** brief only. No app code, no migration, no tests.

Review on pull request 43 asked for the settlements below. This brief answers them. Capacity counting follows ADR 0032.

## What and why

A club can cap how many children a division takes. `app.division.place_limit` already exists (migration 96). An admin already sets it with `PATCH /v1/admin/orgs/:orgId/seasons/:seasonId/divisions/:divisionId` (`placeLimit` on `DivisionUpdateRequest` in `packages/contracts/src/api/seasons.ts`; the route is `apps/api/src/routes/seasons.ts`). Today that write does not refuse a limit below the number of places already taken (`app.update_division` in `supabase/migrations/20261224000097_97_waitlist_commands.sql` writes `place_limit` with no usage check).

This brief splits the work. The first slice, on the current schema, refuses a limit below current usage and adds the error code. Holds, checkout, and any expiry job wait until the BE-18 brief exists.

## Goal

- Keep one way to set the limit: the existing division `PATCH` and `placeLimit`. Do not add a second route.
- Refuse a `placeLimit` below current usage with 409 `division_capacity_below_usage`, inside the existing error envelope, only when the limit actually changes (`v_places is distinct from d.place_limit`).
- Show that 409 next to the limit field in `DivisionForm`.
- Leave the later hold and checkout work named, and unbuilt, until the BE-18 brief is approved.

## Non-goals

- A new `PUT .../capacity` route.
- Checkout holds, a hold table, and an expiry job, until the BE-18 brief exists.
- Hiding or changing the waitlist. Families already on the old waitlist are tracked on the Ideas card "Families already on the old waitlist are handled when the new waitlist arrives".
- Changing ADR 0032's count: an active registration and a running offer still count.
- Sibling discounts.
- The available and near-full display. That test belongs to the screen ticket.
- Other screens. The phone and web clients keep using the season detail they already load after a division save, except `DivisionForm` shows the new 409 next to the limit field.

## Done when

First slice, current schema:

- A1. An admin with `season_setup.manage` changes `placeLimit` through the existing division `PATCH`. The refusal runs only when `v_places is distinct from d.place_limit`. If the new limit is below current usage, the API returns 409 and the standard envelope `{ "error": { "code": "division_capacity_below_usage", "message": "..." } }`. The division row is unchanged. `DivisionForm` shows that 409 next to the limit field.
- A2. A save that leaves `placeLimit` unchanged succeeds even when the division already holds more children than its limit. A limit equal to current usage is saved. A limit of null (no cap) is saved. Values outside 1–999 stay 422 `validation_failed`, as today.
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
- **Screens:** `apps/mobile/src/features/seasons/DivisionForm.tsx` shows `division_capacity_below_usage` next to the limit field. No other screen change.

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

A second `PUT` would write that column again and would need its own access answer. The first slice adds the below-usage refusal to `app.update_division` and leaves the route, the permission, and the 404 answer as they are. There is no separate place-limit endpoint. Clients compute `available` from the season detail's `placeLimit` and `placesHeld` (`packages/contracts/src/api/seasons.ts`). The available and near-full (at least 90% of the cap) test belongs to the screen ticket, not this brief. The first slice does not add a new response shape.

### First slice: below-usage refusal

`app.update_division` already locks the season and the division (`app.division_in_org` in `supabase/migrations/20261202000029_29_commands_seasons.sql` uses `FOR UPDATE`). After the version check, raise `SM073` only when `v_places is distinct from d.place_limit` and the new number is below current usage. `DivisionForm` sends `placeLimit` on every save (`apps/mobile/src/features/seasons/DivisionForm.tsx`), so a rename or a grade change must not be refused just because the division is already over its limit. A null limit skips the check. `DivisionForm` shows the 409 next to the limit field, the same way it already shows a `placeLimit` validation error there.

**Count rule.** A place is taken by an active registration, a live hold, or a running waitlist offer. Every active registration counts, whether the fee is paid by card, marked cash or cheque, still unpaid, or the family chose to pay later. A live hold counts. A running offer counts. The same child counts once if more than one of those is true. Today's function `app.places_held` already counts active registrations plus running offers (`supabase/migrations/20261224000097_97_waitlist_commands.sql`). The first slice uses that function. When holds exist, the same count adds each live hold whose child is not already counted.

**Admin override.** The limit binds families. An admin may register or place a child past the limit by confirming, as `app.place_registration` and `app.offer_places` already do with `p_over_limit` (`supabase/migrations/20261224000097_97_waitlist_commands.sql`). Lowering `placeLimit` below the current count is still refused: that save would hide places already taken. Raising the limit, or clearing it, stays allowed.

On the day the below-usage check ships, a child who is already registered and unpaid keeps the place, because every active registration already counts. A running offer still counts against the limit.

`SM073` is the next code after `SM072` in `packages/contracts/src/errors.ts`. Map it to 409 `division_capacity_below_usage`. The body stays the existing envelope in `ApiErrorSchema`.

### Error envelope

`division_full` keeps `{ "error": { "code", "message" } }`. If a later slice needs the division id or whether a waitlist is available, those values are optional fields inside `error`, the same way `teamCount` is already optional on `ApiErrorSchema` (`packages/contracts/src/errors.ts`). `error` stays an object. This brief does not introduce a second error shape.

### Later slice: holds and checkout

Checkout holds wait for the BE-18 brief that creates the checkout tables. This brief does not guess that table's columns. When that slice is written:

- Per-child checkout intent, if that checkout brief keeps it: each item is `register` or `waitlist`. Only `register` items take a hold or a charge. Each child gets its own result. A failed waitlist join does not undo a sibling's completed payment.
- Contact shown with "contact the club" comes from club settings. If the settings email is empty, use the club creator if still an active Org Admin, else the longest-standing active Org Admin. That lookup belongs to the settings work, not to this first slice.
- Decline of a later offer is a separate waitlist change, not this brief.

### Expiry job (later slice only)

The first slice has no job. ADR 0032 counts a running offer by reading the clock, with no job.

If the later hold slice needs a job, it runs in the API process on Render, started from `apps/api/src/index.ts` beside `startMaintenance` (`apps/api/src/admin/maintenance.ts`), which already runs an in-process timer. The timer calls one database function. It does not hold a transaction open across a Stripe call.

If that job is behind, a parent who opens checkout still sees the hold: the API treats a hold as live only while `expires_at` is in the future, and it does not release a hold whose payment is still successful or unresolved. The job catches up on the next pass. The parent is not asked to wait for the job.

### Concurrency

The below-usage check runs under the division lock `app.update_division` already takes. The "20 checkouts at once" test belongs to the later checkout slice, and it is an API integration test. pgTAP uses one session, so it cannot run that race. pgTAP in the first slice covers the refusal, the audit row, and the access check.

## Open questions

None. Counting and the admin override follow ADR 0032, as stated in the count rule. The reviewer chooses the lane.

## Tests first (separate agent)

First slice. Two clubs.

- Admin of club A changes `placeLimit` to a number below current usage: 409 `division_capacity_below_usage`, standard envelope, row unchanged.
- A division already over its limit can be renamed, or have its grades changed, when the save sends the same `placeLimit`. No `division_capacity_below_usage`.
- Same admin sets the limit equal to usage, and sets null: saved.
- `DivisionForm` shows the 409 next to the limit field.
- **Paid card registration** counts.
- **Cash or cheque mark** counts.
- **Pay-later registration** counts.
- **Unpaid active registration** counts.
- **Running waitlist offer** counts.
- The same child with both an active registration and a running offer counts once.
- A withdrawn or removed registration does not count.
- A family sign-up on a full division is refused. An admin placement with the override confirmed succeeds and the count may exceed the limit.
- Admin of club B, and a club A member without `season_setup.manage`: the same `not_found` the existing `PATCH` returns today.
- The available and near-full test belongs to the screen ticket, not this brief.
- pgTAP: `SM073`, no audit row on refusal, one audit row on a saved change.
- The concurrent last-place test is not in this slice. When the checkout slice exists, that test is an API integration test with separate sessions, not pgTAP. A live hold then counts, and the same child is still counted once.

No test uses a sibling discount.

## `scripts/verify` plan

This pull request changes only this brief. `scripts/verify --quick` is the check. It is not a full pass.

The first implementation slice runs the tests above, `scripts/verify --quick`, and the slower tests for seasons and divisions. Any further check is the reviewer's call with the lane.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read the review on pull request 43 and the code it cites
- [x] Brief rewritten to that review
- [x] Counting rule and admin override written to follow ADR 0032
- [ ] Owner approval
- [x] Second review: refuse only when the limit changes; waitlist hide removed; near-full test left to the screen ticket; DivisionForm shows the 409; lane left to the reviewer
- [ ] First slice: below-usage refusal on the existing division update, and the 409 next to the limit field

### Changed after approval

### Deferred

- Holds, checkout intent, contact lookup, and the expiry job: after the BE-18 brief.
- Families already on the old waitlist: Ideas card "Families already on the old waitlist are handled when the new waitlist arrives".
- Available and near-full display: the screen ticket.
