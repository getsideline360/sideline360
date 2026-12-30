# 146b — Carry the old waitlist over when the new waitlist arrives

**Lane:** full — children's personal data, who can read or change whose data, messages to guardians, and a migration that changes existing waitlist rows (`docs/rules.md`).

**Card:** #46. Spec folder `specs/146b-waitlist-cutover`. Index: `specs/146-old-waitlist-cutover/brief.md`. Pilot hide: `specs/146a-pilot-waitlist-hide/brief.md`.

**Status:** written later alongside the new-waitlist brief. Not ready to build. No application code, no migration, no tests.

## What and why

When the later no-payment waitlist ships, children already on the spec 050 line must keep their place. This brief records the cutover rules. It is not a build brief until the new-waitlist brief exists and the owner has checked whether any hosted club has live 050 rows.

## Reuse of the 050 waitlist

Keep `app.season_waitlist` and `app.waitlist_entry`. Carry live rows forward in place. Do not copy families onto a second line.

## Rules this brief uses

- A full refund removes the child from the roster and frees the division place. Capacity usage drops by one. Once the new waitlist exists, that freed place is offered to the next waiting family. Refund tests belong to spec 102c.
- Capacity counts every active registration, each live checkout hold, and each running waitlist offer, once per child (ADR 0032). Withdrawn and removed registrations do not count. An ordinary checkout hold lasts 30 minutes. Hold tables and hold tests belong to spec 102a.
- A family sees only its own child's waitlist position. It never sees another family's place, and never sees the length of the line.
- A reminder goes 12 hours before an offer expires. It is transactional. It carries no medical details.
- The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- After the last automatic retry of a failed second installment, only the Org Admin is alerted. The child stays on the roster. Eligibility does not change. That test belongs to spec 102b.
- Team Manager sees no medical information, including completion flags, and has no waitlist access. A parent sees only their own children, with no team directory.

## Decisions

**Decision dated 2026-12-29.** After cutover, an expired 050 offer passes automatically to the next waiting family, unless an Org Admin has paused automatic offers.

**Decision dated 2026-12-29.** At cutover, send one operational notice to each linked guardian of the child on a live entry, with no marketing content. The product owner approves the wording before any send. A guardian under a custody restriction gets only what the restriction allows. The notice carries the child's first name at most.

**Decision dated 2026-12-29.** A running 050 offer keeps its original last day. A live offer is never shortened or extended at cutover. The hour-based default applies only to new offers.

## Done when

These items are recorded for the later build. They are not ready to build now.

- A1. Each live `waiting` entry stays on the same row, with the same `joined_at` and the same place in line. It is not closed and not re-queued. Each linked guardian of that child gets one operational notice, with no marketing content. The product owner approves the wording before any send. A guardian under a custody restriction gets only what the restriction allows. The notice carries the child's first name at most. No new consent and no card. The family still sees only its own position.
- A2. Each running 050 offer stays honored until its original `offer_last_day`. The last day is never shortened or extended at cutover. The hour-based window applies only to new offers after cutover. The running offer still counts against capacity. If more than 12 hours remain, one reminder is queued for 12 hours before expiry. If 12 hours or fewer remain, no late reminder is sent. The reminder is transactional and carries no medical details.
- A3. Entries on a division that is closed to families stay on that division's line. They are not moved and not dropped.
- A4. Ended entries (`signed_up`, `left`, `removed`) stay as history and are not rewritten.
- A5. The Org Admin sees the carried-over line in join order, capacity counts (limit, registered, live holds, running offers, places left), and a short list of entries that need attention: a running offer on its last day, a child already registered, a missing division, an ended season, or no remaining guardian.
- A6. After cutover, an expired 050 offer passes automatically to the next waiting family in join order, unless an Org Admin has paused automatic offers. A full refund, a withdrawn or removed registration, or an expired unpaid 30-minute hold also frees a place for that next offer. A family checkout cannot take that place while the line is not empty. While automatic offers are paused, the place stays reserved for the line and a manual offer is still allowed.
- A7. After the new-waitlist brief exists, the owner has checked hosted 050 rows, and this brief is approved: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Building this cutover now.
- The pilot hide (`146a`).
- Checkout-hold tables (spec 102a). Refund tests (spec 102c). Installment last-failure tests (spec 102b).
- Changing ADR 0032, `docs/rules.md` or `docs/adr/`.
- Applying anything to a hosted database.
- Querying a hosted database from this brief.

## What changes

When later built, after the new-waitlist brief and approval:

- **Data:** cutover updates live 050 rows in place if the new waitlist needs new columns; it does not insert a second entry for the same child and season. A running offer keeps its original `offer_last_day`. Audit each cutover change.
- **API:** family reads still return that child's own position only. The new waitlist routes belong to the later waitlist brief.
- **Screens:** family status and the admin line stay. New components, tokens, colours, fonts and images: none named here.

## Plan

**Approach.** On the day the new waitlist ships, carry live rows forward in place. Capacity stays ADR 0032, plus a live 30-minute checkout hold from spec 102a once holds exist, plus a running offer; each child once. After cutover, an expired 050 offer goes to the next waiting family unless automatic offers are paused.

**Cutover.** A migration or command walks live entries. `waiting` stays `waiting`. `offered` with a running last day stays `offered` with the same `offer_last_day`; that day is not shortened or extended. Position stays `app.line_position`, and only that family sees it. One live entry per child and season stays. Each linked guardian of a live entry gets one operational notice, after the product owner approves the wording, with no marketing content. A guardian under a custody restriction gets only what the restriction allows. The notice carries the child's first name at most. If more than 12 hours remain on a running offer, queue one reminder. After cutover, expiry of a carried-over offer offers the place to the next waiting family unless an Org Admin has paused automatic offers. No Stripe call. Attention rows are those A5 names; they are not auto-removed. New offers after cutover use the hour-based window; carried-over offers do not.

**What this plan chooses not to build now.** Nothing in this brief is built until the new-waitlist brief exists and this brief is approved.

**Rules kept**

- **I.** Two clubs in tests. Other club, coach, Team Manager and League Admin get 404 `not_found` on another club's line.
- **II.** No new personal field. A family sees only its own child's position. The cutover notice carries the child's first name at most.
- **IV.** Cutover writes an audit entry for each changed live row.
- **V.** Every active guardian can see the child's status, leave, and accept a running offer. All linked guardians of a live entry are told at cutover, subject to custody restrictions. The "your child is registered" confirmation goes to all linked guardians of that child. The payment receipt goes only to the guardian who paid. These are two separate messages, not one combined message. Custody restrictions still limit what a restricted guardian receives.
- **VII.** The cutover notice and the 12-hour offer reminder are operational, with no marketing content. Optional-email opt-out does not stop them. The product owner approves the cutover wording before any send.
- **VIII.** Carrying over and accepting create no waitlist charge and store no card.

**Tests first** (later, separate agent, two clubs, two families, two guardians)

- Cutover: waiting entries keep id, `joined_at` and order; a running offer keeps its original last day, neither shortened nor extended; the hour-based window is not applied to that live offer; a reminder is queued only when more than 12 hours remain; closed-to-families divisions keep their lines; ended rows unchanged; one operational notice per linked guardian, with no marketing content, the child's first name at most, and no send before the product owner approves the wording; a restricted guardian receives only what the restriction allows; no new consent row; no card stored.
- After cutover, an expired 050 offer passes to the next waiting family unless automatic offers are paused. While paused, the place stays reserved and a manual offer is still allowed.
- A new offer created after cutover uses the hour-based window. A carried-over live offer does not.
- Attention list shows the A5 cases and does not drop those children.
- The "your child is registered" confirmation and the payment receipt stay two separate messages, with the recipients in rule V.
- pgTAP and API: cross-tenant denial.

**`scripts/verify` plan**

- This brief: `scripts/verify --quick`. Not a full pass.
- After the later approval: tests first, build, security review, one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.

**Unverified.** Whether any hosted club already has live 050 rows. That is an owner-only check before this brief is planned. Do not query a hosted database from this work.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Split from the card 46 brief. Cutover rules recorded. Not ready to build.
- [ ] New-waitlist brief
- [ ] Owner check of hosted 050 rows
- [ ] Owner approval

### Changed after approval

### Deferred

- The later no-payment waitlist itself.
- Checkout holds: spec 102a. Refunds: spec 102c. Installment last failure: spec 102b.
