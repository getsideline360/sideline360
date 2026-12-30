# 146 — Hide the old waitlist during the pilot

**Card:** #46. This folder is the index for card 46.

**Depends on:** spec 102a (pull request #65) merged, and spec 185 (card #85, pull request #87) merged.

**Build gate:** Building starts only when the 146a brief is approved and every dependency above is merged.

This card is one brief:

- **146a** `specs/146a-pilot-waitlist-hide/brief.md` — hide the old waitlist for the pilot.

Staging has zero rows in `app.waitlist_entry`. The new waitlist starts empty. No carry-over or cutover of old entries is needed. The earlier cutover brief is withdrawn.

The branch stays `146-old-waitlist-cutover`. This index is not itself a build brief.
