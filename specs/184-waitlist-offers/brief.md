# 184 — Families join a waitlist with no card, and get an offer when a place frees

**Lane:** full — children's data, who sees whose place in line, messages to guardians, and offer checkout (money touches Stripe only after accept).

**Card:** #84. Spec folder `specs/184-waitlist-offers`. Ticket **BE-33** (with WEB-26 and MOB-28).

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** spec **136** (org foundation), **137** (RLS helpers and workspaces), **139** (division capacity and ADR 0032 admin override), **164** (multi-child registration and mixed `intent`), **102** on branch `102-registration-checkout` (**102a** holds and checkout, **102b** installments, **102c** refunds webhook behaviour), **146a** on branch `146-old-waitlist-cutover` (pilot hide of spec 050 when the new waitlist setting turns on), and **185** (**card #85** — club contact email on `app.organization`; families see `{club_email}` in division-full and waitlist contact copy). Target waitlist slice date **Feb 20, 2027**. **Decision: product owner, 2026-12-29.**

**Screens (product owner approved 2026-12-30):** Set 30 Waitlist rev 3; Set 29 Division Full & Capacity rev 3.

## What and why

When a division is full, a family can join a no-payment waitlist. When a place frees, the club (or automatic rules) offers it with a time limit; the family accepts via a single-use link and completes the same five-step registration checkout as spec 102. Joining never charges or saves a card; Stripe runs only after offer acceptance through normal E027 checkout.

## Owner decisions

- **Joining:** no card charged or saved to join. Stripe is touched only when an offer is accepted, via normal 102 checkout (same five steps, prices and discount codes). **Decision: product owner, 2026-12-29.**
- **Offers:** default 48 h; Org Admin may set 24–168 h per season (E125). Reminder 12 h before expiry. On expiry, auto-advance to the next family unless paused (`autoAdvance: false`). Offer links are single-use. **Decision: product owner, 2026-12-29.**
- **Declining (E129):** removes the child from the waitlist; they may rejoin at the end of the line. **Decision: product owner, 2026-12-29.**
- **Near full:** 90% of cap. Capacity follows ADR 0032, including admin override. **Decision: product owner, 2026-12-29.**
- **Hold:** the 30-minute checkout hold from 102a applies when an offer moves into checkout after accept; E120 accept starts the offer hold until the offer deadline (not a second ordinary hold). **Decision: product owner, 2026-12-29** (hold duration); **2026-12-30** (offer checkout uses 102 hold rules on create).
- **Siblings:** a sibling may register while another child is waitlisted; no sibling discounts; a full division never blocks a sibling (164). **Decision: product owner, 2026-12-29** / **2026-12-30** where 164 records the all-full case.
- **Visibility:** a family sees only its own position; Org Admin sees order and can offer, resend, revoke, pause; Coach and Team Manager have no access; parents see only their own children. **Decision: product owner, 2026-12-29.**
- **Emails:** joined, offered, expiring soon (12 h), expired. "Your child is registered" goes to all linked guardians; receipt only to the paying guardian (Rule V). Custody restrictions apply. Child's first name at most in mail. **Decision: product owner, 2026-12-29**; receipt rule confirmed by CTO.
- **Club contact:** `{club_email}` comes from **card #85 / spec 185** (`app.organization.contact_email`), not public branding. **Decision: product owner, 2026-12-30.**
- **My Waitlists** under Family on mobile. **Decision: product owner, 2026-12-30.**
- **Setting gate:** waitlist is gated on a **server setting that defaults OFF**. When off, a full division shows `This division is full, please contact the club at {club_email}` and `waitlistAvailable: false`. **Decision: product owner, 2026-12-30** (same as 164).
- **Schedule:** if BE-33 is not merged by the **Jan 15** checkpoint, launch with waitlist off and open registration on time; never shorten testing. **Decision: product owner, 2026-12-30.**
- **Cutover:** depends on **146a** hiding spec 050 family joins when the new setting turns on. **Decision: product owner, 2026-12-30.**
- **Refunds:** no in-app card refunds until counsel answers (product owner and CTO on #65). A **full** refund confirmed via webhook removes the registration, frees the place, and queues the next offer when auto-advance is on (102c / BE-5). **Decision: product owner, 2026-12-30.**

## Done when

- A1. With the server waitlist setting **on** and season waitlist **enabled** (E125), an active linked guardian joins a full division via E117 with no payment, card, or Stripe call. Errors match the contract (`division_open`, `waitlist_off`, `already_waiting`, etc.).
- A2. E118 returns only that guardian's entries; `position` only while `waiting`; no `totalCount` or other families' data.
- A3. Org Admin uses E121–E125 and E122–E124 to view the queue, offer, resend, revoke, set `offerHours` 24–168, and pause auto-advance. Coach, Team Manager, and League Admin receive 404 `not_found` (League Admin 403 where Settings rules apply).
- A4. E120 GET view does not consume the token; POST accept consumes it, creates draft + offer hold, no Stripe. Single-use link; resend rotates token; identical idempotent retry returns the same draft.
- A5. Parent completes offer checkout via E024/E027 with `waitlistOfferId`; same five steps and server-side discounts as 102. **Offer-to-checkout is money work: build and review at extra-high effort.**
- A6. Expiry job and 12 h reminder run idempotently; pause stops auto-advance but does not cancel active offers; expiry releases or advances per schema 3.19.
- A7. E129 decline removes the child; rejoin is a new entry at the end. E119 leave behaves per contract (202 when payment cancel pending).
- A8. E024/E027 extensions: `intent: waitlist` in mixed checkout (164); `division_full` includes `waitlistAvailable` when gate and season allow; gate off shows contact copy with `{club_email}`.
- A9. Near-full display uses 90% rule from `placeLimit` and `available` (Set 29). Admin override unchanged (ADR 0032).
- A10. After approval: tests first by a separate agent, security review, then build; one full `scripts/verify` when implemented.

## Out of scope

- In-app card refunds (#65 / 102c until counsel). Changing ADR 0032 text in this brief. Hosted DB apply. **146b** legacy offer migration (written with 146). E128 eligibility carryover (separate). Replacing 050 tables if reuse is impossible — the implementation plan must record the reuse decision BE-33 requires.

## What changes

When built, after approval:

- **Data:** Reuse spec 050 `app.season_waitlist` and `app.waitlist_entry` where possible; extend with `offer_hours`, `auto_advance`, status values `expired`/`declined`, and sync legacy offer columns. Add `app.waitlist_offer`, `app.waitlist_email`; reuse BE-18 `app.division_capacity_hold`. RLS on; no direct client grants; persona × table matrix updated in `supabase/tests/database/00001_helpers.sql` (`tests.matrix`) and pins in `010_catalog_guards.sql`.
- **API:** E117–E125, E127, E129; E120 view + accept; extensions to E024 and E027 documented below. Enable routes only when server setting and season settings allow.
- **Screens:** Set 30 / Set 29 behaviours on phone and web after MOB-28 / WEB-26; **My Waitlists** under Family (mobile). Reuse `apps/mobile/src/ui` and `packages/theme`. New components only if named in an approved screen brief.
- **Jobs:** In-process timer beside `startMaintenance` (same pattern as 139/BE-18): waitlist expiry/auto-advance every five minutes; 12 h reminder via `app.waitlist_email` outbox. Advisory lock or `SKIP LOCKED` per candidate row; no Stripe inside transactions.

## Plan

### Tests first (two clubs, two families, two guardians)

1. Two-club isolation on every new table and E117–E129 route.
2. Parent sees only own `position`; never queue length or another family's entry.
3. Expiry and auto-advance via job; pause prevents next offer; resume advances one queued place.
4. 12 h reminder queued once; suppressed if offer already ended.
5. Single-use token: consumed → 409 `offer_already_used`; hash only in DB; no token in logs.
6. Gate **off** vs **on**: off → no E117 join, `waitlistAvailable: false`, contact message with `{club_email}`; on → join and offers per E125.
7. Hold race: one place left — concurrent ordinary E027 checkouts and/or admin E122 offer; at most one holder; ADR 0032 count includes active offer.
8. No Stripe calls on join, offer, resend, revoke, accept before E027 create (mock).
9. Mixed checkout: sibling register + waitlist; waitlist failure does not undo payment (164).
10. Decline, leave, full refund webhook frees place and offers next when auto-advance on.
11. Access matrix rows for `waitlist_offer`, `waitlist_email`, holds.
12. Settings: `offerHours` 24–168 only; changing hours affects new offers only.

### Data (new vs reused)

| Object | Action |
| --- | --- |
| `app.season_waitlist` | Extend: `offer_hours`, `auto_advance`; legacy `is_on` / settings aligned with E125 |
| `app.waitlist_entry` | Reuse; add terminal statuses; relax `offered_by_adult_id` for auto offers; `program_id` backfill on join |
| `app.waitlist_offer` | **New** — token_hash, states, expiry, draft/checkout FKs, one live offer per entry |
| `app.waitlist_email` | **New** — outbox kinds `joined`, `offered`, `expiring_soon`, `expired` |
| `app.division_capacity_hold` | Reuse from 102a; offer accept binds hold |
| Server waitlist feature flag | **New** read in API (defaults false); not a client-visible date |

### API contract (E117–E127, E129; E024/E027 extensions)

Shared: Bearer JWT; POSTs use `Idempotency-Key`; `Cache-Control: no-store`; unknown fields 422 `validation_failed`. Cross-tenant 404 `not_found`. Parent = active guardian of child. Admin = Org Admin of `:orgId` unless noted.

| ID | Method / path | Role | Notes |
| --- | --- | --- | --- |
| E117 | `POST /v1/orgs/:orgId/seasons/:seasonId/waitlist-entries` | Parent | Body: `childId`, `divisionId`, `grade`, `sharingWordingVersion`. 201 → `entryId`, `status: waiting`, `position`. No Stripe. 409: `division_open`, `waitlist_off`, `already_waiting`, `already_registered`, `registration_closed`. |
| E118 | `GET /v1/orgs/:orgId/waitlist-entries` | Parent | Filters `childId`, `seasonId`; cursor pagination. Own children only; `position` if `waiting`; offer block without token. |
| E119 | `DELETE /v1/orgs/:orgId/waitlist-entries/:entryId` | Parent | 200 left; 202 `canceling` if Stripe pending. |
| E120 | `GET /v1/orgs/:orgId/waitlist-offers/view` | Parent | Header `X-Waitlist-Offer-Token` (fragment token). Read-only. 200 contact from `{club_email}`. |
| E120 | `POST /v1/orgs/:orgId/waitlist-offers/accept` | Parent | Body `{token}`; consumes link; 200 `draftId`, `holdId`, `holdExpiresAt`. 410 expired/revoked/replaced; 409 `offer_already_used`. |
| E121 | `GET /v1/admin/.../waitlist-queue` | Org Admin | Ordered queue, capacity snapshot, settings. |
| E122 | `POST .../waitlist-queue/offers` | Org Admin | `{entryId, expectedVersion}`; first eligible waiter. 409 `no_places_available`, `waitlist_order_conflict`, `edit_conflict`. |
| E123 | `POST /v1/admin/orgs/:orgId/waitlist-offers/:offerId/resend` | Org Admin | New token; same `expiresAt`. |
| E124 | `POST .../revoke` | Org Admin | `{expectedVersion, reason}`; 202 if canceling payment. |
| E125 | `PUT .../waitlist-settings` | Org Admin | `{enabled, offerHours, autoAdvance, expectedVersion}`; 24–168 h; pause does not cancel active offers. |
| E127 | `POST .../waitlist-offers/:offerId/checkout/abandon` | Accepting parent | Keeps offer until original deadline. |
| E129 | `POST .../waitlist-offers/:offerId/decline` | Recipient guardian | Removes child; auto-advance if on. |

**E024 / E027:** draft `items[].intent`; `division_full` error `{ code, message, divisionId, waitlistAvailable }`; preview/create `results` per child; `waitlistOfferId` on offer checkout; mixed checkout rules and partial failure as API section 12.

### Jobs

- **Expiry / auto-advance:** ~5 min; lock season → children → division → entry → offer; end expired offers; reconcile Stripe before release; queue next offer if `auto_advance`; idempotent `event_key` on emails.
- **Expiring soon:** enqueue at `expires_at - 12 hours` once per offer.

### Emails

Transactional outbox `app.waitlist_email`: `joined`, `offered`, `expiring_soon`, `expired`. Optional-email opt-out does not block. Joined → joining guardian; offer → recipient after guardian recheck. Registration confirmation and receipt follow Rule V and 164 (separate messages). Child first name only in body.

### Security review

Tenant isolation (two-club tests); RLS + matrix; no card data at join; tokens stored as SHA-256 only; rate limits on accept/view; no position enumeration; single-use accept; coach/TM denied; custody on mail; offer checkout at **extra-high** effort (money, discounts, holds).

### Build order

**136 → 137 → 139 → 185 → 164 → 102 (102a–c) → 146a → 184.** API before MOB-28 / WEB-26 screens.

## Open questions

None. If BE-33 cannot reuse 050 tables, the implementation plan records the alternative before migrations ship.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief drafted for card #84 from schema 3.19 and API E117–E129.
- [x] Owner decisions 2026-12-29 / 2026-12-30 written in.
- [x] Club contact dependency set to card #85 / spec 185.
- [ ] Owner approval
- [ ] Tests first (separate agent)
- [ ] Implementation + security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- 146b cutover narrative; E128; in-app refunds (#65).
