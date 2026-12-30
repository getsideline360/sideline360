# 146 — Families already on the old waitlist when the new waitlist arrives

**Lane:** full — children's personal data, who can read or change whose data, messages to guardians, and a migration that changes existing waitlist rows (`docs/rules.md`).

**Card:** #46. Spec folder `specs/146-old-waitlist-cutover`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

## What and why

Spec 050 already stores a season waitlist (`app.season_waitlist`, `app.waitlist_entry`, migrations 95–97, ADR 0032). Families can join a full division, an admin can offer a place, and a running offer is accepted by the normal sign-up. A later no-payment waitlist will replace that family path. This brief says what happens to children already on the 050 line: during the pilot, and on the day the new waitlist ships.

Today those 050 screens and routes are live. `app.open_to_families` is false when anyone is in line, or when held places are at the limit (`supabase/migrations/20261224000097_97_waitlist_commands.sql`). Spec 050 also shows a family how many children are waiting. Hiding 050 without a plan would leave a family unable to finish a running offer, and a division closed with no explanation.

## Reuse of the 050 waitlist

Keep `app.season_waitlist` and `app.waitlist_entry`. They already hold the line, one live entry per child and season, join order `(joined_at, id)`, sharing wording `waitlist.sharing.v1`, and a running offer's last day. Do not copy families onto a second line. The later waitlist brief may extend these tables and add offer and email records. This brief does not build that later waitlist.

## Rules this brief uses

- A full refund removes the child from the roster and frees the division place. Capacity usage drops by one. Once the new waitlist exists, that freed place is offered to the next waiting family.
- Capacity counts every active registration, each live checkout hold, and each running waitlist offer, once per child (ADR 0032). Withdrawn and removed registrations do not count. An ordinary checkout hold lasts 30 minutes.
- A family sees only its own child's waitlist position. It never sees another family's place, and never sees the length of the line.
- A reminder goes 12 hours before an offer expires. It is transactional. It carries no medical details.
- Confirmation and receipt emails go only to the guardian who registered and paid, not to every linked guardian.
- After the last automatic retry of a failed second installment, only the Org Admin is alerted. The child stays on the roster. Eligibility does not change.
- Team Manager sees no medical information, including completion flags, and has no waitlist access. A parent sees only their own children, with no team directory.

## Proposed defaults

Each item is a **Proposed default (Tech Lead), owner to confirm**.

1. **Proposed default (Tech Lead), owner to confirm.** During the pilot, only new family joins are hidden. Status, own position, leave and accept stay available.
2. **Proposed default (Tech Lead), owner to confirm.** After cutover, an expired 050 offer passes automatically to the next waiting family, unless an Org Admin has paused automatic offers.
3. **Proposed default (Tech Lead), owner to confirm.** At cutover, send one operational notice to each linked guardian of the child on a live entry, with no marketing content. The wording is approved before any send.
4. **Proposed default (Tech Lead), owner to confirm.** A running 050 offer keeps its original last day. A live offer is never shortened or extended at cutover. The hour-based default applies only to new offers.

## Done when

Pilot, until the new waitlist ships:

- A1. Only new family joins are hidden. Family screens and routes that join the 050 waitlist stay hidden. A new family cannot join. Existing `app.season_waitlist` and `app.waitlist_entry` rows stay. Nothing deletes or rewrites them for the hide.
- A2. Status, own position, leave and accept stay available. A family that already holds a running 050 offer can still see it and accept it by the normal sign-up, until `offer_last_day` in the club's time zone. That offer still counts in `app.places_held`. Accepting needs no new sharing wording and no card for the waitlist itself. Payment, if the season has a fee, stays the existing sign-up payment. Confirmation and receipt emails for that payment go only to the guardian who registered and paid.
- A3. A family already waiting, with no running offer, can still see that child's own position and leave. They are not asked to join again. They do not see other families or the length of the line.
- A4. A division with anyone in line stays closed to new family sign-ups (`app.open_to_families`). A new parent sees that the division is full and to contact the club. The screen does not show a join control, and it does not show how many children are waiting.
- A5. An Org Admin of that club still sees the ordered 050 line, can offer, take back and remove, and can see running offers. Coach, Team Manager, League Admin and another club cannot. Team Manager still receives no medical fields and no medical-completion flags on any waitlist or roster read this change touches.
- A6. A full refund of a registered child removes that child from the roster, frees the place, and drops capacity usage by one. During the pilot, while new 050 joins stay hidden, that place stays closed to a new family sign-up while anyone is still in line. During the pilot, a 050 offer that runs out still leaves the child in line, as ADR 0032 does today.

Cutover, the day the new waitlist ships:

- A7. Each live `waiting` entry stays on the same row, with the same `joined_at` and the same place in line. It is not closed and not re-queued. Each linked guardian of that child gets one operational notice, with no marketing content. The wording is approved before any send. No new consent and no card. The family still sees only its own position.
- A8. Each running 050 offer stays honored until its original `offer_last_day`. The last day is never shortened or extended at cutover. The hour-based window applies only to new offers after cutover. The running offer still counts against capacity. If more than 12 hours remain, one reminder is queued for 12 hours before expiry. If 12 hours or fewer remain, no late reminder is sent. The reminder is transactional and carries no medical details.
- A9. Entries on a division that is closed to families stay on that division's line. They are not moved and not dropped.
- A10. Ended entries (`signed_up`, `left`, `removed`) stay as history and are not rewritten.
- A11. The Org Admin sees the carried-over line in join order, capacity counts (limit, registered, live holds, running offers, places left), and a short list of entries that need attention: a running offer on its last day, a child already registered, a missing division, an ended season, or no remaining guardian.
- A12. After cutover, an expired 050 offer passes automatically to the next waiting family in join order, unless an Org Admin has paused automatic offers. A full refund, a withdrawn or removed registration, or an expired unpaid 30-minute hold also frees a place for that next offer. A family checkout cannot take that place while the line is not empty. While automatic offers are paused, the place stays reserved for the line and a manual offer is still allowed.
- A13. After approval, tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Building the later no-payment waitlist join, mixed checkout, offer links, resend, revoke, decline, or the hour-based offer window, except the cutover rules above for children already on the 050 line.
- Checkout-hold tables and the below-usage limit check (spec 139). This brief uses the 30-minute hold only as a capacity rule once holds exist.
- Changing installment retry timing. After the last retry fails, the child stays on the roster and eligibility does not change; that rule is recorded here and built with payments.
- CSV export columns. That list belongs to the admin registrations brief.
- Changing ADR 0032 in this brief. The owner records any ADR change before a later waitlist build.
- Editing `docs/rules.md` or `docs/adr/`.
- Applying anything to a hosted database.

## What changes

When built, after approval:

- **Data:** no new waitlist table in the pilot hide. Cutover updates live 050 rows in place if a later waitlist needs new columns; it does not insert a second entry for the same child and season. A running offer keeps its original `offer_last_day`. Audit each cutover change. A full refund writes the roster removal and the freed place in the same transaction as the refund.
- **API:** hide the 050 join route from families. Keep leave, the family's own waitlist read, offer accept by sign-up, and the admin line. Family reads return that child's own position only. They do not return other children or the line's length. Cross-club and unknown ids stay 404 `not_found`. Coach and Team Manager waitlist reads stay 404 `not_found`.
- **Screens:** hide `JoinWaitlist` and the family join control. Keep the child's waitlist status, own position, leave, and "finish sign-up" for a running offer. Stop showing the waiting count to families. Admin `WaitlistSection` stays. New components, tokens, colours, fonts and images: none.

## Plan

**Approach.** Two steps. First, hide only new 050 joins and keep status, own position, leave and accept for families already on the line. Second, on the day the new waitlist ships, carry live rows forward in place. Capacity stays ADR 0032, plus a live 30-minute checkout hold once holds exist, plus a running offer; each child once. A full refund frees a place. After cutover, an expired 050 offer goes to the next waiting family unless automatic offers are paused.

**Pilot.** `POST /v1/registration-links/waitlist` refuses a new join. `JoinWaitlist` is not shown. `app.my_waitlist`, `app.my_place_offers`, leave, and `app.register_child` for a running offer stay. Family reads return own position only. Admin reads and commands stay on `registrations.read` and `registrations.manage`. A full division still returns `division_full`. Family copy says the division is full and to contact the club. `places.waiting` is not shown to families. A 050 offer that runs out during the pilot still leaves the child in line.

**Cutover.** A migration or command walks live entries. `waiting` stays `waiting`. `offered` with a running last day stays `offered` with the same `offer_last_day`; that day is not shortened or extended. Position stays `app.line_position`, and only that family sees it. One live entry per child and season stays. Each linked guardian of a live entry gets one operational notice, after the wording is approved, with no marketing content. If more than 12 hours remain on a running offer, queue one reminder. After cutover, expiry of a carried-over offer offers the place to the next waiting family unless an Org Admin has paused automatic offers. No Stripe call. Attention rows are those A11 names; they are not auto-removed. New offers after cutover use the hour-based window; carried-over offers do not.

**What this plan chooses not to build.** No second waitlist table. No close-all of waiting children. No new card capture. No new join path in this brief.

**Rules kept**

- **I.** Two clubs in tests. Other club, coach, Team Manager and League Admin get 404 `not_found` on another club's line. RLS on both 050 tables stays. Reads stay on the existing definer functions.
- **II.** No new personal field. The club still sees name, grade, age, join time and who joined, under `waitlist.sharing.v1`. A family sees only its own child's position. Team Manager receives no medical fields or completion flags. Logs keep the existing allowlist.
- **IV.** Hide writes no waitlist row. Cutover writes an audit entry for each changed live row. A full refund that frees a place is audited. Application roles still cannot edit audit rows.
- **V.** Every active guardian can see the child's status, leave, and accept a running offer. All linked guardians of a live entry are told at cutover. Payment confirmation and receipt emails go only to the guardian who registered and paid.
- **VII.** The cutover notice and the 12-hour offer reminder are operational, with no marketing content. They use today's channels. They do not need a new marketing consent. Optional-email opt-out does not stop them. The cutover wording is approved before any send.
- **VIII.** Joining, waiting, carrying over and accepting create no waitlist charge and store no card. A later sign-up payment stays the existing fee path.
- **XIII, XI.** Family status and admin line stay usable on the phone.

**Tests first** (separate agent, two clubs, two families, two guardians)

- New family join is refused and the 050 join screen is absent. Existing rows unchanged. Status, own position, leave and accept stay available.
- Waiting family still reads its own position and can leave. It does not receive other families or the line length. Other family's entry is 404.
- Running offer: family sees it, accepts by sign-up until the last day, and the place stays held. Confirmation and receipt emails go only to the guardian who registered and paid.
- New parent on a division with a line sees full and contact-the-club, with no join control and no waiting count.
- Org Admin of club A sees the ordered line and running offers. Club B admin, coach, Team Manager and League Admin do not. Team Manager reads contain no medical fields and no completion flags.
- During the pilot, a 050 offer that runs out leaves the child in line.
- Full refund: child leaves the roster, place is freed, capacity drops by one. After the new waitlist exists, the next waiting family is offered that place unless automatic offers are paused.
- A live 30-minute hold counts. An expired unpaid hold stops counting. The same child with a registration, hold or offer counts once.
- Cutover: waiting entries keep id, `joined_at` and order; a running offer keeps its original last day, neither shortened nor extended; the hour-based window is not applied to that live offer; a reminder is queued only when more than 12 hours remain; closed-to-families divisions keep their lines; ended rows unchanged; one operational notice per linked guardian, with no marketing content, and no send before the wording is approved; no new consent row; no card stored.
- After cutover, an expired 050 offer passes to the next waiting family unless automatic offers are paused. While paused, the place stays reserved and a manual offer is still allowed.
- A new offer created after cutover uses the hour-based window. A carried-over live offer does not.
- Attention list shows the A11 cases and does not drop those children.
- Capacity: paid, cash, pay-later and unpaid active registrations count; withdrawn and removed do not; a running offer counts.
- A failed second installment after the last retry alerts the Org Admin only; the child stays on the roster.
- pgTAP and API: cross-tenant denial; persona matrix still covers `app.waitlist_entry` and `app.season_waitlist`.

**`scripts/verify` plan**

- This brief: `scripts/verify --quick`. Not a full pass.
- After approval: tests first, build, `scripts/verify --quick`, slower tests for waitlist and registration, security review, one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

**Unverified.** Whether any hosted club already has live 050 rows. Count that on the local seed, not on a hosted database.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Card #46 confirmed. Spec 050, ADR 0032, migrations 95–97 and the live waitlist routes read.
- [x] Brief written. No code, no migration, no tests.
- [x] Brief updated with full-refund place release, own-position only, 12-hour offer reminder, and the 30-minute checkout hold.
- [x] The four open questions rewritten as proposed defaults, and the acceptance criteria and tests updated to match.
- [ ] Owner approval

### Changed after approval

### Deferred

- The later no-payment waitlist itself, except the cutover rules in this brief.
- Checkout holds (after the checkout brief).
- ADR 0032 wording, if the later waitlist changes offer length or expiry.
- CSV export columns, with the admin registrations brief.
