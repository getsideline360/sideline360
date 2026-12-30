# 146a — Hide new joins on the old waitlist during the pilot

**Lane:** full — children's personal data, who can read or change whose data, and messages to guardians (`docs/rules.md`).

**Card:** #46. Spec folder `specs/146a-pilot-waitlist-hide`. Index: `specs/146-old-waitlist-cutover/brief.md`. Cutover is `specs/146b-waitlist-cutover/brief.md`, not this brief.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

## What and why

Spec 050 already stores a season waitlist (`app.season_waitlist`, `app.waitlist_entry`, migrations 95–97, ADR 0032). Families can join a full division, an admin can offer a place, and a running offer is accepted by the normal sign-up. A later no-payment waitlist will replace that family path.

Today those 050 screens and routes are live. `app.open_to_families` is false when anyone is in line, or when held places are at the limit (`supabase/migrations/20261224000097_97_waitlist_commands.sql`). Spec 050 also shows a family how many children are waiting. This brief hides new family joins for the pilot, keeps the existing line usable for families already on it, and makes an empty place visible to the club's Org Admin.

## Reuse of the 050 waitlist

Keep `app.season_waitlist` and `app.waitlist_entry`. They already hold the line, one live entry per child and season, join order `(joined_at, id)`, sharing wording `waitlist.sharing.v1`, and a running offer's last day. This brief does not copy families onto a second line and does not build the later waitlist.

## Rules this brief uses

- A full refund removes the child from the roster and frees the division place. Capacity usage drops by one. The refund tests belong to spec 102c.
- Capacity counts every active registration, each live checkout hold, and each running waitlist offer, once per child (ADR 0032). Withdrawn and removed registrations do not count. An ordinary checkout hold lasts 30 minutes. Hold tables and hold tests belong to spec 102a.
- A family sees only its own child's waitlist position. It never sees another family's place, and never sees the length of the line.
- The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- After the last automatic retry of a failed second installment, only the Org Admin is alerted. The child stays on the roster. Eligibility does not change. That test belongs to spec 102b.
- Team Manager sees no medical information, including completion flags, and has no waitlist access. A parent sees only their own children, with no team directory.

## Decision

**Decision dated 2026-12-29.** During the pilot, only new family joins are hidden. Status, own position, leave and accept stay available.

## Done when

- A1. Only new family joins are hidden. Family screens and routes that join the 050 waitlist stay hidden. A new family cannot join. Existing `app.season_waitlist` and `app.waitlist_entry` rows stay. Nothing deletes or rewrites them for the hide.
- A2. Status, own position, leave and accept stay available. A family that already holds a running 050 offer can still see it and accept it by the normal sign-up, until `offer_last_day` in the club's time zone. That offer still counts in `app.places_held`. Accepting needs no new sharing wording and no card for the waitlist itself. Payment, if the season has a fee, stays the existing sign-up payment. The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- A3. A family already waiting, with no running offer, can still see that child's own position and leave. They are not asked to join again. They do not see other families or the length of the line.
- A4. A division with anyone in line stays closed to new family sign-ups (`app.open_to_families`). A new parent sees that the division is full and to contact the club. The screen does not show a join control, and it does not show how many children are waiting.
- A5. An Org Admin of that club still sees the ordered 050 line, can offer, take back and remove, and can see running offers. Coach, Team Manager, League Admin and another club cannot. Team Manager still receives no medical fields and no medical-completion flags on any waitlist or roster read this change touches.
- A6. During the pilot, a freed place is not offered automatically. It can sit empty until an admin makes a manual offer. While anyone is still in line, that place stays closed to a new family sign-up. A 050 offer that runs out still leaves the child in line, as ADR 0032 does today.
- A7. When a place is free and families are waiting, that club's Org Admin sees the line "place free, families waiting". Coach, Team Manager, League Admin, another club, and families do not see it.
- A8. After approval, tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- The cutover (`146b`) and the later no-payment waitlist.
- Checkout-hold tables (spec 102a) and the below-usage limit check (spec 139). This brief uses the 30-minute hold only as a stated capacity rule once holds exist.
- Refund behaviour and refund tests (spec 102c). Installment retry timing and the last-failure test (spec 102b).
- CSV export columns. That list belongs to the admin registrations brief.
- Changing ADR 0032, `docs/rules.md` or `docs/adr/`.
- Applying anything to a hosted database.

## What changes

When built, after approval:

- **Data:** no new waitlist table. Existing rows stay.
- **API:** hide the 050 join route from families. Keep leave, the family's own waitlist read, offer accept by sign-up, and the admin line. Family reads return that child's own position only. They do not return other children or the line's length. Cross-club and unknown ids stay 404 `not_found`. Coach and Team Manager waitlist reads stay 404 `not_found`. The admin season or waitlist read adds whether a division has a free place while families are waiting.
- **Screens:** hide `JoinWaitlist` and the family join control. Keep the child's waitlist status, own position, leave, and "finish sign-up" for a running offer. Stop showing the waiting count to families. Admin `WaitlistSection` stays and shows "place free, families waiting" to that club's Org Admin when that is true. New components, tokens, colours, fonts and images: none.

## Plan

**Approach.** Hide only new 050 joins. Keep status, own position, leave and accept for families already on the line. Capacity stays ADR 0032: an active registration or a running offer holds a place; later, a live hold from spec 102a counts too; each child once. A freed place is not offered automatically during the pilot.

**Pilot.** `POST /v1/registration-links/waitlist` refuses a new join. `JoinWaitlist` is not shown. `app.my_waitlist`, `app.my_place_offers`, leave, and `app.register_child` for a running offer stay. Family reads return own position only. Admin reads and commands stay on `registrations.read` and `registrations.manage`. A full division still returns `division_full`. Family copy says the division is full and to contact the club. `places.waiting` is not shown to families. A 050 offer that runs out during the pilot still leaves the child in line. When a place is free and the line is not empty, the Org Admin sees "place free, families waiting" and can make a manual offer.

**What this plan chooses not to build.** No second waitlist table. No close-all of waiting children. No new card capture. No new join path. No automatic offer to the next family. No cutover.

**Rules kept**

- **I.** Two clubs in tests. Other club, coach, Team Manager and League Admin get 404 `not_found` on another club's line. RLS on both 050 tables stays. Reads stay on the existing definer functions.
- **II.** No new personal field. The club still sees name, grade, age, join time and who joined, under `waitlist.sharing.v1`. A family sees only its own child's position. Team Manager receives no medical fields or completion flags. Logs keep the existing allowlist.
- **IV.** Hide writes no waitlist row. Application roles still cannot edit audit rows.
- **V.** Every active guardian can see the child's status, leave, and accept a running offer. The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- **VII.** Existing waitlist notices stay operational. They do not need a new marketing consent.
- **VIII.** Joining, waiting and accepting create no waitlist charge and store no card. A later sign-up payment stays the existing fee path.
- **XIII, XI.** Family status and admin line stay usable on the phone.

**Tests first** (separate agent, two clubs, two families, two guardians)

- New family join is refused and the 050 join screen is absent. Existing rows unchanged. Status, own position, leave and accept stay available.
- Waiting family still reads its own position and can leave. It does not receive other families or the line length. Other family's entry is 404.
- Running offer: family sees it, accepts by sign-up until the last day, and the place stays held. The "your child is registered" confirmation goes to all linked guardians. The payment receipt goes only to the guardian who paid. The two messages are separate. A restricted guardian receives only what the restriction allows.
- New parent on a division with a line sees full and contact-the-club, with no join control and no waiting count.
- Org Admin of club A sees the ordered line and running offers. Club B admin, coach, Team Manager and League Admin do not. Team Manager reads contain no medical fields and no completion flags.
- During the pilot, a 050 offer that runs out leaves the child in line. A freed place is not offered automatically.
- When a place is free and families are waiting, club A's Org Admin sees "place free, families waiting". Club B's Org Admin, coach, Team Manager, League Admin and a family do not.
- Capacity: paid, cash, pay-later and unpaid active registrations count; withdrawn and removed do not; a running offer counts; the same child counts once.
- pgTAP and API: cross-tenant denial; persona matrix still covers `app.waitlist_entry` and `app.season_waitlist`.

**`scripts/verify` plan**

- This brief: `scripts/verify --quick`. Not a full pass.
- After approval: tests first, build, `scripts/verify --quick`, slower tests for waitlist and registration, security review, one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Split from the card 46 brief. Pilot hide only.
- [ ] Owner approval

### Changed after approval

### Deferred

- Cutover: `specs/146b-waitlist-cutover/brief.md`.
- Checkout holds: spec 102a. Refunds: spec 102c. Installment last failure: spec 102b.
