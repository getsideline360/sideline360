# 184b — Admin waitlist queue and offers

**Lane:** full — children's data, who sees the line, and who may offer a place.

**Card:** #84. Spec folder `specs/184b-waitlist-admin-offers`. Index: `specs/184-waitlist-offers/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** `specs/184a-waitlist-join/brief.md` merged, and the ADR 0032 amendment (#89, branch `adr-0032-waitlist-offers`) merged. Jason Anderson (owner) approved that amendment on 2026-12-30. This brief does not edit #89.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184a → 184b.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

An Org Admin of that club sees the line, turns the club switch on or off, sets offer hours for a season, and can offer, resend, or revoke a place. The ADR 0032 amendment (#89) sets an offer at 24–168 hours, 48 hours by default. This slice follows that amendment.

## Done when

- A1. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30. `PUT /v1/admin/orgs/:orgId/waitlist-switch` body `{ enabled, expectedVersion }` sets that club switch. There is no per-season on/off flag for the new waitlist.
- A2. `PUT /v1/admin/orgs/:orgId/seasons/:seasonId/waitlist-settings` body `{ offerHours, autoAdvance, expectedVersion }` sets offer hours from 24 to 168 and whether auto-advance is paused. The default is 48 hours. Changing hours affects new offers only. A value outside 24–168 returns 422 `validation_failed`.
- A3. `GET /v1/admin/orgs/:orgId/seasons/:seasonId/waitlist-queue` returns the ordered queue, a capacity snapshot, and the settings, to an Org Admin of that club.
- A4. `POST /v1/admin/orgs/:orgId/seasons/:seasonId/waitlist-queue/offers` body `{ entryId, expectedVersion }` offers a place to that waiting child. No places left returns 409 `no_places_available`. A stale version returns 409 `edit_conflict`. The offer lasts the season's `offerHours`.
- A5. `POST /v1/admin/orgs/:orgId/waitlist-offers/:offerId/resend` issues a new single-use token and keeps the same expiry. `POST /v1/admin/orgs/:orgId/waitlist-offers/:offerId/revoke` body `{ expectedVersion, reason }` ends the offer. If a payment cancel is pending, revoke returns 202.
- A6. Writes require `Idempotency-Key`. A missing key returns 422 `validation_failed` and writes nothing.
- A7. Access: Coach, Team Manager, and a parent get 404 `not_found` on these club routes. Another club and an unknown id get 404 `not_found`. A League Admin is not an Org Admin of the club. Spec 137 is the source of `forbidden`. A league-area call returns 403 `forbidden` only when the caller holds a membership in that league; otherwise 404 `not_found`. `POST /v1/admin/leagues` returns 403 `forbidden` for every caller. These waitlist routes are club routes, so a League Admin who is not an Org Admin of that club gets 404 `not_found`, not `forbidden`.
- A8. Admin reads are limited to 60 a minute and 500 a day per caller, matching `PRIVATE_DETAILS_RULES`. Over the limit returns 429.
- A9. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Join and My Waitlists: 184a.
- Auto-advance, expiry job, and emails: 184c.
- Offer checkout: 184d.
- Changing ADR 0032.

## What changes

- **Data:** the club switch, default off; season `offerHours` and `autoAdvance`; offer rows with a token hash. RLS on. Writes only through `app.*` commands.
- **API:** the routes in A1–A5.
- **Screens:** the club switch on the Org page, and the season queue for an Org Admin. Look follows `docs/design.md`.

## Plan

**Approach.** The on/off switch lives on the club. Hours and pause live on the season. Only an Org Admin of that club can offer, resend, or revoke.

### Rules kept

- **I.** Two clubs. Another club cannot read or change the queue or the switch.
- **II.** The admin queue shows the waiting child's name, grade, and join time. It does not show medical fields. Logs omit child details.
- **IV.** Switch changes, offers, resend, and revoke write audit entries.
- **VII.** This slice sends no email.
- **IX.** This slice adds no outside service.

### Tests first

Two clubs, two Org Admins.

1. The switch defaults off. An Org Admin turns it on and off. Tests cover both positions. A second club is unchanged.
2. A season with no hours set uses 48. Offer hours outside 24–168 return 422. A change of hours does not move an offer already sent.
3. Offer, resend, and revoke work for that club's Org Admin. Resend replaces the token. The old token no longer views the offer.
4. Coach, Team Manager, parent, and a League Admin who is not an Org Admin of that club get 404 `not_found`. A league-area call still follows the spec 137 403 rule.
5. Missing `Idempotency-Key` returns 422 and writes nothing.
6. The admin read limit returns 429 when exceeded.

### Security review

Only an Org Admin of that club; token stored as a hash; no token in logs; two-club denial; audit on switch and offer changes.

## Open questions

None.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the admin queue and offers slice of card #84.
- [ ] Owner approval
