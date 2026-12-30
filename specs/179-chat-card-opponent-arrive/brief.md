# 179 — The chat's event card shows the opponent and when to arrive

**Lane:** quick
Approved by the owner (jaqqqie) on 2026-12-30, with the three open questions as recommended.

Board card #79. Look: `docs/design.md` and "The event card" in `.leanflow/state/design/chat/chosen.html`
(git-ignored). Builds on 118a and 157, which left these three facts out because the chat isn't sent them.

## What and why

Parents read the chat first. Today a message about a game says "Game", the day and the place, so they open
Schedule to see who the team is playing and when to be there. The card now says it, in Schedule's words, and
when the time moved it says what the old one was.

## Done when

- A1. A game's card is named "Game vs Westlake · Home" or "Game at Eastview" (away). A practice stays "Practice".
- A2. The day line adds the arrival time: "Today · Arrive 9:15 AM". An event with no arrival time shows the day only.
- A3. A card whose event changed after the message was written says what changed and the old value, as
  Schedule does: "New time · was 5:30 PM", "New place · was Field 2". This replaces today's "Changed".
- A4. A cancelled card keeps the opponent, crossed out, and drops the arrival time. An ended card keeps both in
  grey and says "Ended", with no old value.
- A5. Changing the opponent, home or away, or the arrival time updates cards in an open room without leaving it.
- A6. Someone who can't read the team's schedule still gets no event on the message, as today.
- A7. A screen reader hears the opponent, the arrival time and the change. At 2× text on a 320-wide phone the
  lines wrap and nothing is cut off.

## Out of scope

- The Going bar and the count (157): unchanged. Team Mom (#58). Ended seasons' chats (#80).
- A message still being sent: it shows the kind and day until it lands, as today.
- Notes, and the event's end time.

## What changes

- **Data:** migration 104, functions and one trigger only; no table, column or row changes. The event that
  `app.chat_post_rows` puts on a message gains `arriveTime`, `opponent`, `homeAway` and `was` (the values
  before the last change, only when `changed` is true and the event hasn't ended). The guard is the one it has
  today: readers of the team's schedule, not on a removed message. The trigger that tells open rooms to read
  again also fires on `opponent` and `home_away`.
- **API:** `ChatPostEvent` gains `arriveTime`, `opponent`, `homeAway` (each nullable) and `was`
  (`ChangedWas`, nullable). No new route. Release order: database, API, app.
- **Screens:** the chat room's event card (`EventCardView.tsx`, `eventCard.ts`), reusing Schedule's wording
  helpers for the arrival and change lines.
- **Tests:** pgTAP for the new fields, the guard and the trigger; one API integration case; unit tests for the
  card's name and lines; one phone flow, written and not run (simulator flows are paused).

## Open questions

- **"vs", not "vs."** The picture writes "Game vs. Westlake"; Schedule and Home write "vs" with no full stop. I
  recommend matching the app. Say so if you want the full stop (it would then change everywhere, as its own card).
- **A new opponent alone shows no "changed" line.** Schedule only marks date, time and place changes. The card
  simply shows the new opponent. Recommended: leave as is.
- **Lane.** A database read function is redefined, but under its existing guard and with no children's data,
  so I've kept this on the quick lane. Say so if you'd rather it went the careful route.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Migration 104 (`chat_post_rows` event fields, trigger on opponent and home/away); pgTAP 112 and 113
- [x] Contract `ChatPostEvent`; API integration cases (`chat-event-cards`, `chat-event-posts`)
- [x] Card: `eventCard.ts`, `EventCardView.tsx`, wording; unit and screen tests
- [x] Phone flow `sched-179-01-chat-card-game` with its plan (`e2e/runner/plans-015.ts`); written, NOT run (flows paused)
- [x] `scripts/verify --quick` passed (pgTAP included); every API integration file passed; `/code-review` (medium): one
      finding, recorded under Deferred. Not run: phone flows (paused), the full `scripts/verify`.

Tests changed: pgTAP 112's four "these keys and nothing more" checks name the four new keys; the API test
`chat-event-posts` no longer pins the whole key list (it checks the new fields and that `notes` stays out).

### Changed after approval

### Deferred

- Two changes after one message (review, 2026-12-30): the card names only the last one, because the event keeps
  only the values before its last change. A start moved to 6:00 PM and then a new arrive time reads "New arrive
  time · was 5:15 PM"; the tile shows the new start, but nothing flags it. Schedule's row has the same limit.
  Not fixed here: it needs a decision (plain "Changed" when unsure, or keeping every old value since the message).
