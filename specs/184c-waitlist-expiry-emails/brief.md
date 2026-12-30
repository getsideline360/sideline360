# 184c — Waitlist auto-advance, expiry, and emails

**Lane:** full — messages and consent, children's data, and a timed job.

**Card:** #84. Spec folder `specs/184c-waitlist-expiry-emails`. Index: `specs/184-waitlist-offers/brief.md`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** `specs/184b-waitlist-admin-offers/brief.md` merged; the ADR 0032 amendment (#89, branch `adr-0032-waitlist-offers`) merged; and, before any email is sent, an owner ADR that lists the email provider and a recorded operational email consent. Jason Anderson (owner) approved the ADR 0032 amendment on 2026-12-30. This brief does not edit #89, and it does not write the email-provider ADR.

**Build order:** 136 → 137 → 139 → 185 → 102a → 146a → 164 → 184a → 184b → 184c.

**Build gate:** Building starts only when this brief is approved and every dependency above is merged.

## What and why

When a place frees and auto-advance is on, the next family in join order gets an offer. An offer ends when its hours run out. The ADR 0032 amendment (#89) adds automatic advance with an admin pause, an expiry job, a reminder, and an expiry email. This slice follows that amendment. Email still waits on the email-provider ADR and a recorded operational email consent.

## Done when

- A1. A job beside `startMaintenance` runs about every five minutes. It ends an offer whose time has passed, frees that place, and, when that season's auto-advance is on and that club's switch is on, offers the next waiting child in join order. The job is idempotent. Pause stops the next auto-offer and does not cancel an offer already sent.
- A2. Twelve hours before an offer ends, one reminder is queued. If the offer has already ended, the reminder is not sent.
- A3. The waitlist messages are `joined`, `offered`, `expiring_soon`, and `expired`. They are operational, not marketing. Each goes to the linked guardians of that child, after a custody check. The body may use the child's first name. It carries no medical details, and logs omit the address and the child's details.
- A4. Rule VII: nothing is sent without a matching consent. Email consent is not recorded today. ADR 0009 records push consent only. Until an operational email consent exists, and the guardian has granted it, no waitlist email is sent. An opt-out stops the next email. An in-app notice may still appear. There is no rule that an optional-email opt-out does not block these messages.
- A5. Rule IX: this repository has no ADR that lists an app email provider. ADR 0004 says hosted sign-in mail needs a later ADR. ADR 0025 leaves app-sent email out of scope until a provider and consent work exist. Sending these emails would add an outside service. 184c does not send email until the owner accepts an ADR that names that provider and what it receives.
- A6. A full refund recorded by webhook frees the place. When auto-advance is on, the next offer is queued. In-app card refunds stay behind 102c.
- A7. Decline removes the child from the line. `POST /v1/orgs/:orgId/waitlist-offers/:offerId/decline` is for a linked guardian of that child. The child may join again at the end of the line. When auto-advance is on, decline queues the next offer.
- A8. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Join: 184a. Admin offer screens: 184b. Offer checkout: 184d.
- Editing ADR 0032 or pull request #89, or writing an email-provider ADR.
- Sending email before consent and that ADR exist.

## What changes

- **Data:** offer expiry, an email outbox, and job state. RLS on. Writes only through `app.*` commands.
- **Jobs:** expiry and auto-advance; the 12-hour reminder.
- **Messages:** in-app notices now. Email only after A4 and A5 are met.

## Plan

**Approach.** The job ends expired offers and advances the line. Email stays off until consent and an owner ADR exist. In-app notices do not wait on that.

### Rules kept

- **I.** Two clubs. The job never offers a place in another club.
- **II.** A message may carry the child's first name and the club name. No medical details. Logs omit addresses and child details.
- **IV.** Expiry, auto-advance, decline, and a freed place write audit entries.
- **VII.** No email without a matching operational email consent. Opt-out is honored before the next send. Marketing consent is not used.
- **IX.** No email provider is called until an owner ADR lists it. No child data goes to a provider beyond what that ADR allows.

### Tests first

Two clubs, two families.

1. An offer past its end time is ended by the job. The place is free. A second run changes nothing.
2. With auto-advance on, the next child in join order is offered. With pause on, no next offer is made, and the active offer stays.
3. The 12-hour reminder is queued once. It is not sent if the offer already ended.
4. With no email consent, no email is sent. After consent is granted, an email may be sent only when the provider ADR exists. After opt-out, the next email is not sent.
5. Decline removes the child. Rejoin goes to the end of the line.
6. A full-refund webhook frees the place and, when auto-advance is on, queues the next offer.
7. Club B's job does not touch club A's line.

### Security review

Consent before send; no email before the provider ADR; custody check; idempotent job; two-club isolation; logs omit addresses.

## Open questions

- The email-provider ADR and operational email consent must exist before any waitlist email is sent.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written as the expiry and email slice of card #84.
- [ ] Owner approval
