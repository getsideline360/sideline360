# 184 — Families join a waitlist with no card, and get an offer when a place frees

**Lane:** full — children's data, who sees whose place in line, messages to guardians, and offer checkout.

**Card:** #84. This folder is the index. The work is split into four lettered briefs, each reviewable and testable on its own.

**This branch:** briefs only. No application code, no migration, no tests. Each lettered brief is approved before its build.

**Depends on:** specs 136, 137, and 139 built and merged. Their briefs are on `main`; their code is not. Also spec 185 (card #85, pull request #87) merged; spec 102a (pull request #65) merged; spec 146a (pull request #70) merged; spec 164 (pull request #69) merged; and the ADR 0032 amendment (#89, branch `adr-0032-waitlist-offers`) merged. Jason Anderson (owner) approved that amendment on 2026-12-30. This pull request does not edit #89.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184. Inside 184: 184a, then 184b, then 184c, then 184d.

**Build gate:** Building starts only when that slice's brief is approved and every dependency it lists is merged.

## Briefs

| Brief | Path | What it covers |
|---|---|---|
| 184a | `specs/184a-waitlist-join/brief.md` | Join a full division, leave, and My Waitlists |
| 184b | `specs/184b-waitlist-admin-offers/brief.md` | Admin queue, manual offer, resend, revoke, and the club switch |
| 184c | `specs/184c-waitlist-expiry-emails/brief.md` | Auto-advance, expiry, reminder, and waitlist emails |
| 184d | `specs/184d-offer-checkout/brief.md` | Accept an offer and finish checkout |

## ADR 0032 today, and the approved amendment

ADR 0032 is what spec 050 was built on. Jason Anderson (owner) approved the amendment on 2026-12-30. It is pull request #89. These slices follow that amendment. This pull request does not edit #89.

| ADR 0032 today | This work |
|---|---|
| The club chooses whom to offer. The order of joining is shown, not enforced. | 184c auto-advances to the next family in join order, unless the club pauses that. |
| An offer lasts 1–14 days, to the end of the last day, computed when read. No job, and no message when it ends. | 184b lets the club set 24–168 hours, 48 by default. 184c runs an expiry job, a reminder, and an expiry email. |
| Someone with the link sees the length of a full division's line. | No family sees a count or the length of the line. A family sees only its own position. |

## Shared decisions

- **Switch.** The new waitlist switch is per club, off by default. It lives on the club record. An Org Admin of that club turns it on or off. Tests cover both positions. Jason Anderson (owner), 2026-12-30. Offer hours may still be set per season. The on/off switch stays on the club. There is no per-season on/off flag for the new waitlist.
- **Join only after confirm.** When a club's waitlist switch is on, each full child is offered the waitlist and joins only after the parent confirms. Jason Anderson (owner), 2026-12-30.
- **Jan 15.** Jan 15, 2027 is #84's merge cutoff. If it misses, the waitlist moves out of the test phase to the later slot. Jason Anderson (owner), 2026-12-30.
- **Pilot hide.** 146a hides the old waitlist during the pilot, while the new waitlist is off. This work uses that same hide.
- **Start empty.** The new waitlist starts empty. Staging has zero rows in `app.waitlist_entry`. No old entry is carried over.
- **No card to join.** Joining charges no card and saves no card. Stripe runs only when an accepted offer goes through 102a checkout.
- **Club email.** `clubEmail` comes from spec 185, or null. Brief 185 says a season cannot open without a contact email. A season that is already open may still have a null email. The apps word the message.

## Open questions

- 184c emails need an owner ADR that lists the email provider, and a recorded email consent. Neither exists in this repository today. Until both exist, 184c sends no email.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Split into 184a, 184b, 184c, and 184d. ADR 0032 amendment (#89) listed under Depends on. Owner decisions recorded.
- [ ] Owner approval of each lettered brief
- [ ] ADR 0032 amendment (#89) merged
