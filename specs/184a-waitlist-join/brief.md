# 184a — Join a waitlist and see My Waitlists

**Lane:** full — children's data, who sees whose place in line, and messages to guardians.

**Card:** #84. Spec folder `specs/184a-waitlist-join`. Index: `specs/184-waitlist-offers/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** specs 136, 137, and 139 built and merged. Their briefs are on `main`; their code is not. Also spec 185 merged; spec 102a merged; spec 146a merged; spec 164 merged; and the ADR 0032 amendment (#89, branch `adr-0032-waitlist-offers`) merged. Jason Anderson (owner) approved that amendment on 2026-12-30. This brief does not edit #89.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184a.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

When a division is full and that club's waitlist switch is on, a linked guardian can join the line for their child. Joining charges no card. The family sees only their own place. My Waitlists, under Family on the phone, lists those entries.

## Done when

- A1. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30. With the switch off, join is refused with 409 `waitlist_off`, and a full child is not offered a waitlist.
- A2. With the switch on, an active linked guardian joins a full division for their child with no payment, card, or Stripe call. `POST /v1/orgs/:orgId/seasons/:seasonId/waitlist-entries` body `{ childId, divisionId, grade, sharingWordingVersion }` returns 201 with `entryId`, `status: waiting`, and `position`. Join is refused with 409 `division_open`, `waitlist_off`, `already_waiting`, `already_registered`, or `registration_closed` when that case applies. The write requires `Idempotency-Key`. A missing key returns 422 `validation_failed`.
- A3. When a club's waitlist switch is on, each full child in a multi-child checkout is offered the waitlist and joins only after the parent confirms. Jason Anderson (owner), 2026-12-30. The child is not added to the line automatically.
- A4. `GET /v1/orgs/:orgId/waitlist-entries` returns only that guardian's entries for their own children. `position` is present only while the entry is `waiting`. The response has no line length, no `totalCount`, and no other family's data.
- A5. `DELETE /v1/orgs/:orgId/waitlist-entries/:entryId` lets a linked guardian leave. Success is 200. If a payment cancel is still pending, the response is 202 `canceling`.
- A6. A caller who is not a linked guardian of that child, another club, or an unknown id gets 404 `not_found`. Unauthenticated calls get 401. Coach and Team Manager cannot join or read a family's entries.
- A7. Join is limited to 10 a minute and 50 a day per caller, the same numbers as `REGISTER_RULES` in `apps/api/src/middleware/rate-limit.ts`. Over the limit returns 429.
- A8. My Waitlists on the phone lists the guardian's own entries. Look follows `docs/design.md`. Reuse `apps/mobile/src/ui`. No new shared component unless a later approved brief names it.
- A9. 146a hides the old waitlist during the pilot, while the new waitlist is off. This slice does not turn the old join back on.
- A10. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Admin queue and manual offers: 184b.
- Auto-advance, expiry, and emails: 184c.
- Offer checkout: 184d.
- Changing ADR 0032, `docs/adr/`, or `docs/rules.md`.

## What changes

- **Data:** waitlist entry rows for the new line, club-scoped, RLS on, writes only through `app.*` commands. The persona × table matrix gains the new access. Reuse of the spec 050 tables is decided in the implementation plan before a migration ships.
- **API:** the join, list, and leave routes in A2, A4, and A5.
- **Screens:** My Waitlists under Family, and the confirm step that joins a full child only after the parent confirms.

## Plan

**Approach.** Join only after the parent confirms, and only when that club's switch is on. A family reads only its own entries. No count of the line is returned.

### Rules kept

- **I.** Two clubs. Another club cannot join, list, or leave. RLS on every new table.
- **II.** A family sees its own child's name, division, and position. No other family's child. Logs omit child details.
- **IV.** Join and leave write audit entries. Application roles cannot edit audit rows.
- **V.** Any active linked guardian of the child may join or leave. Access is not routed through another guardian.
- **VII.** This slice sends no email. In-app state only.
- **IX.** This slice adds no outside service.

### Tests first

Two clubs, two families, two guardians.

1. Switch off: join returns 409 `waitlist_off`. Switch on: join succeeds with no Stripe call. A second club with the switch off is unchanged.
2. A full child is offered the waitlist and is not joined until the parent confirms.
3. The list returns only the caller's children and their own position. It has no line length.
4. Leave succeeds. A non-guardian, another club, Coach, and Team Manager get 404 `not_found`.
5. The 11th join in a minute, or the 51st in a day, returns 429.
6. Missing `Idempotency-Key` returns 422 and writes nothing. Replay does not join twice.

### Security review

Tenant isolation; no line length; no Stripe on join; rate limit; guardianship; RLS and the persona matrix.

## Open questions

None.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the join and My Waitlists slice of card #84.
- [ ] Owner approval
