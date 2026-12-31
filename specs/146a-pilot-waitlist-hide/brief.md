# 146a — Hide the old waitlist during the pilot

**Lane:** full — children's personal data, who can read or change whose data, and messages to guardians (`docs/rules.md`).

**Card:** #46. Spec folder `specs/146a-pilot-waitlist-hide`. Index: `specs/146-old-waitlist-cutover/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** specs 136, 137, and 139 built and merged. Their briefs are on `main`; their code is not. Also spec 185 (card #85, pull request #87) merged; and spec 102a (pull request #65) merged.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

Spec 050 already stores a season waitlist (`app.season_waitlist`, `app.waitlist_entry`, migrations 95–97, ADR 0032). Families can join a full division from `JoinWaitlist`, and an admin can offer a place. Staging has zero rows in `app.waitlist_entry`. Nobody is on that line.

This brief hides the old waitlist during the pilot, while the new waitlist is off. A full division uses the checkout result from 102a: status `full` and `clubEmail`. Brief 185 says a season cannot open without a contact email. A season that is already open may still have a null email. The new waitlist (spec 184) starts empty. No old entry is carried over or migrated. The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30. This hide stays in place for the pilot while that switch is off.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. Family screens and routes that join the spec 050 waitlist are hidden. `POST /v1/registration-links/waitlist` refuses a new join. `JoinWaitlist` is not shown.
- A2. Family waitlist status, position, leave, and offer-accept screens for the old line are hidden. There is no live row to show.
- A3. The old admin waitlist line, offer, take-back, and remove controls are hidden for the pilot. Spec 184 brings the new admin queue.
- A4. A full division does not offer the old waitlist. The hide applies during the pilot, while the new waitlist is off. Checkout follows 102a: the full child has status `full` and `clubEmail`. The apps word the contact message. When `clubEmail` is null, the apps show a generic contact-the-club message and no address. Brief 185 says a season cannot open without a contact email.
- A5. Existing `app.season_waitlist` and `app.waitlist_entry` tables stay. This brief writes no waitlist row, deletes no row, and copies no row onto a new line.
- A6. The new waitlist starts empty. This brief does not carry over, re-queue, or notify anyone from the old waitlist.
- A7. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- The new waitlist, offers, and waitlist emails. That is spec 184.
- Carrying old entries forward. Staging has zero `app.waitlist_entry` rows, so there is nothing to carry.
- Checkout charges, holds, and the `full` status contract. Those stay in 102a.
- Club contact email storage. That is spec 185.
- Changing ADR 0032, `docs/rules.md`, or `docs/adr/`.
- Applying anything to a hosted database.

## What changes

This branch adds briefs only.

When built, after approval:

- **Data:** no new waitlist table. No row migration. Existing empty tables stay until spec 184 decides reuse.
- **API:** hide the spec 050 family join. Hide the old family waitlist reads and the old admin line for the pilot. A full division is not returned as a waitlist join. Cross-club and unknown ids stay 404 `not_found`.
- **Screens:** hide `JoinWaitlist`, the family old-waitlist status, and the old admin `WaitlistSection`. A full division shows the 102a result. New components, tokens, colours, fonts, and images: none.

## Plan

**Approach.** Hide the old waitlist for the pilot. Do not keep offer acceptance or the admin line: those existed for live rows, and staging has none. Capacity for a full division stays with 102a and ADR 0032. The new waitlist starts empty.

**Pilot.** The old waitlist is hidden during the pilot, while the new waitlist is off. `POST /v1/registration-links/waitlist` refuses a new join. Family and admin screens for the old line are not shown. Checkout returns status `full` and `clubEmail` as 102a. The apps word the message. Spec 184 uses the same hide: the old join stays hidden during the pilot while the new waitlist is off.

**What this plan chooses not to build.** No carry-over. No cutover notice. No offer acceptance for an old running offer. No admin view of an empty old line. No second waitlist table.

### Rules kept

- **I.** Two clubs in tests. Another club, a coach, Team Manager, and League Admin get 404 `not_found` on another club's old waitlist routes while those routes still exist. RLS on both 050 tables stays.
- **II.** No new personal field. Logs keep the existing allowlist.
- **IV.** The hide writes no waitlist row. Application roles still cannot edit audit rows.
- **V.** A parent sees only their own children. No old-waitlist notice is sent, because there is no live entry.
- **VII.** This brief sends no new message.
- **VIII.** Hiding the old waitlist creates no charge and stores no card.
- **XIII.** The hide works on the phone first.

### Tests first

A separate agent writes these before any code. Two clubs, two families.

1. A new family join is refused and the spec 050 join screen is absent.
2. Family old-waitlist status, leave, and offer-accept screens are absent.
3. The old admin waitlist line is absent for the pilot.
4. A full division follows 102a: status `full` and `clubEmail`, with no waitlist join. A null `clubEmail` stays null.
5. The hide inserts, updates, and deletes no `app.waitlist_entry` row.
6. pgTAP and API: cross-tenant denial. The persona matrix still covers `app.waitlist_entry` and `app.season_waitlist`.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

## Open questions

None. Staging has zero rows in `app.waitlist_entry`.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Split from the card 46 brief. Pilot hide only.
- [x] Shrunk to the pilot hide. Staging has zero `app.waitlist_entry` rows. The new waitlist starts empty. No carry-over.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- New waitlist: spec 184.
- Checkout full status: spec 102a.
- Club contact email: spec 185.
