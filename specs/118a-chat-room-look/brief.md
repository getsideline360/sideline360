# 118a — The chat room in the new look

**Lane:** quick

Board card #18, first of two slices. Look: `docs/design.md` and the pictures "The room", "Tapping the i" and
"Other moments" in `.leanflow/state/design/chat/chosen.html` (git-ignored).

## What and why

A team's chat takes the look Home and Schedule already have, so it reads as the same app and each message
takes fewer words. Only the look changes: it uses what the room is already sent, and every action stays.

## Done when

- A1. A message shows the sender's name, a role tag and the time, then the words in a white card. No
  initials. Coaches' tags are blue, admins' teal; a parent's stays plain grey.
- A2. Your own messages sit on the right in pale blue, with only the time.
- A3. A message about an event shows a time tile, the kind of event, the day, the place and your children's
  marks. A changed event is amber with icon and words; a cancelled one is crossed out with its reason; an
  ended one is grey. Tapping it opens the event as today.
- A4. No "Next" strip at the top.
- A5. No "Reply" and "⋯" under each message. Pressing and holding opens the same menu as today (reply,
  react, edit, copy, remove, report). Reactions already given still show and can be tapped. Swipe to reply
  and the screen reader's actions stay.
- A6. The "i" sheet shows Mute first, then the people as today, then one line saying to hold a message to
  reply, react or report it.
- A7. Loading shows grey shapes; "couldn't load" and "Not sent. Tap to retry." work as today.
- A8. At 2× text on a 320-wide phone nothing is cut off; a long name wraps and the tag moves to the next line.

## Out of scope

- **118b, next:** the Chat tab opening straight on the team's chat, with the team switch and club header
  in place of the list, and the header hiding while you type. Until then the list and the Back bar stay.
- Going / Not going and "14 going" (cards #55, #57). The Team Mom tag (card #58).
- Opponent, arrival time and the old time on the event card: the chat isn't sent them.
- The tab bar, and photos.

## What changes

- **Data / API:** none.
- **Screens:** the chat room (`apps/mobile/src/features/chat`), wherever it opens: the Chat tab, Home,
  Schedule, a team page and admin mode. The admin banner, read-only bar, typing line, quotes and mentions
  stay, restyled.
- **Theme:** no new colours. Tags use the agreed `roleTag` values; your own messages use the pale blue
  Schedule already has (`#DCEBFF`; the picture's is one shade off).
- **Roles:** every team staff member is a coach today, so team staff are blue. Violet waits for card #58.
- **Tests:** those that look for the initials, "Reply", "⋯" or the Next strip are changed or removed.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Home theme on the room; tag colours and Placeholder message shapes (A1, A7)
- [x] Messages: white card, role tag, own on the right, no initials / Reply / "⋯" (A1, A2, A5)
- [x] Event card: tile, kind, day, place, marks, states (A3); Next strip removed (A4)
- [x] Info sheet: Mute, people, hint (A6); header, composer, banners restyled
- [x] Tests and e2e a11y flow updated
- [x] Review (one round), fixed: own message with an event card keeps its width; no empty tag when a role has
      no label; children's marks read again on focus; phone flows `chat-012-us1` and `chat-012-a11y` no longer
      look for a name or tag on your own message
- [ ] Phone flows not run (the plan asks for every flow on iPhone 15, because `packages/theme/src/index.ts` changed)
- [ ] A8 looked at on a 320-wide phone at 2× (no simulator used; phone flow `chat-012-a11y` not run)

Tests removed: `chat-next-strip.test.tsx` (strip gone), `chat-post-gap.test.tsx` (action row gone), the next-event
cases in `unit/chat-next-event.test.ts`. Changed: initials, Reply and "⋯" checks; own posts no longer show a
name or tag; coach rows in info are read by their spoken label; fonts compare with the Home theme.

### Changed after approval

- The card grows with its words instead of keeping one height (036 A4), so nothing is cut at 2× (A8). The line
  left for a deleted event keeps the old card's height.
- The hint in "i" is hidden in a read-only room, where replying and reacting are not possible.
- The card no longer shows a chevron (the picture has none).
- "Edited", and the time of a follow-up message, sit just under its card; on your own, above it.
- The header's child marks use the same shapes as the card's.

### Deferred

- The time tile is now drawn twice (`ScheduleRow`, `EventCardView`); move it into `src/ui` when `features/home`
  is next open.
