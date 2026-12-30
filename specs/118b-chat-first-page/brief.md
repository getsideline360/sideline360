# 118b — Chat's first page in the new look

**Lane:** quick

Board card #18, second slice (118a, the room's look, is merged). Look: `docs/design.md`, Home and
`.leanflow/state/design/chat-list/chosen.html` (git-ignored). The owner
chose on 2026-12-30 to keep the list of chats, so the team switch in
`.leanflow/state/design/chat/chosen.html` is not built.

## What and why

The Chat tab's first page takes the look Home has, so the whole tab reads as one app. People with several
teams still find their chats in a list, as they are used to; people with one team skip the list. Ended
seasons' chats leave the tab.

## Done when

- A1. With two or more current teams, Chat opens on the list of chats, as today: newest message first,
  each row with the team, the children's marks, the last message and the unread count.
- A2. With one current team, Chat opens straight in that team's chat, with no Back button and the team's
  name as the heading. Re-pressing the tab stays there.
- A3. The first page (the list, or the one team's chat) has the navy club header, as on Home: the emblem,
  the Admin chip for admins, the bell and your initials, each opening what it opens on Home. Its title is
  the club's name when all your chats are in one club, otherwise "Chat".
- A4. The list is in the new look, as that picture (option B, chosen 2026-12-30): Home's background and
  one white card per chat, with the team's name large and up to two lines of the last message. Rows keep
  everything they show today.
- A5. In the one team's chat, the club header steps aside while the keyboard is up and comes back after;
  the team's name stays. The tab bar is covered by the keyboard, as today.
- A6. A chat opened from the list keeps its Back button and header from 118a, with no club header.
- A7. Chats of an archived team or season are not on the Chat tab: no "Archived" heading, and they don't
  count towards A1 and A2. With none left, the page says "No chats yet."; an admin keeps today's sentence
  about admin mode.
- A8. A notification still opens its team's chat, with Back leading to Chat's first page.
- A9. At 2× text on a 320-wide phone nothing on the list or the header is cut off.

## Out of scope

- The team switch (two side by side, three or more as a list).
- Closing archived chats altogether. They can still be read from an admin team page, a notification or a
  link, read-only. Changing who can read them is a risky area: its own card.
- Admins see the same teams as today.
- Going / Not going (cards #55, #57), Team Mom (card #58), opponent and arrival time on the event card,
  the Volunteers tab, the tab bar's look (card #52).

## What changes

- **Data / API:** none. The app leaves out the archived chats it is sent.
- **Screens:** `ChatListScreen`, `ChatRoomRowView`, `(tabs)/chat/index.tsx`; `RoomScreen` and `RoomHeader`
  gain a "first page" form (no Back, club header). `HomeHeader` is shared with Chat.
- **Theme:** no new colours or sizes.
- **Tests:** list tests that look for the "Archived" heading or the old look are changed or removed. New:
  one team or several, archived left out, header hiding with the keyboard, the stack after a notification.
- **Checks:** `scripts/verify --quick`; the four chat phone flows (`chat-012-*`), which 118a never ran;
  2× text on a 320-wide simulator for the list and the room (118a's open A8).

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Archived chats left out; one team or several decides the first page (A1, A2, A7)
- [x] Navy club header on the first page, shared with Home (A3)
- [x] List in option B's cards, loading shapes, empty wording (A4, A7)
- [x] Room's first-page form: no Back, club header, header hides with the keyboard (A2, A5, A6)
- [x] Stack after a notification and after losing a chat (A8); tests
- [x] `scripts/verify --quick`
- [x] Review (one round), fixed: repeat taps on Account or Activity leave one copy; a notification for the one chat
      opens in the first page, not a second room; every lost-access path waits while the room is covered; an unreadable
      installation id no longer leaves loading shapes; on coming back, nothing is read live until the consent asks have
      answered; Back after a notification that arrived while away no longer re-chooses the page
- [x] Chat phone flows `chat-012-*` run (2026-12-30, `--flows`-style runs, never a full pass): `us1-post-and-reply`,
      `us6-report` and `nav-01-push-opens-room` pass on iPhone 15 (light); `a11y` passes on iPhone 15 (dark) and on the
      SE at the largest text. Flow fixes: nav-01 no longer taps Back (one chat is the first page); a11y brings the post
      to the list's middle before the long press (the press landed on the header and opened room info). The SE run
      passed 2 of 4 times: once the fit check failed for Kendra's two-line post (about 200 pt of list under the two
      headers at 2x), once "Not now" on the notification question sat under the tab bar. Every other phone flow (the
      plan asks for all of them on iPhone 15, because `ui/Placeholder.tsx` changed) is not run.
- [ ] A9 and 118a's A8 on a 320-wide phone at 2x: not possible here (no 320-wide simulator on iOS 17 or 26; the small
      phone is the 375-wide SE). Looked at on the SE at the largest text: the one-team room, its menu and "i" sheet show
      nothing cut off. The list of chats (two or more teams) has not been seen on a phone at any size: no flow user has
      two teams.

### Changed after approval

- The page is chosen (list or one room) when it is first in front and again on arriving from another tab, not on every
  read of the rooms and not on Back, so it never swaps under the user. A change in the number of chats shows on the next
  visit.
- A lost chat always leaves the list on show (even with one chat left), so the sentence about it has its place.
- With one chat, the room waits for the notification question's read before it opens (the list still doesn't), so
  messages are not marked read behind that question.
- A list card stacks and shows the whole message above 1.5x text, the room's own threshold.
- Phone flows: with one team each flow lands in the room, so the a11y flow no longer walks the list at large text.
  `e2e/flows/TESTIDS.md` still names the Archived heading (not in this slice's files).

### Deferred

- A phone flow with a two-team parent, so the list is walked on a phone and at large text.
- At 2x on the SE the club header and the team heading leave about one message in view in the one-team chat: owner's
  call whether the club header should step aside at large text too.
- Closing archived chats to parents and coaches altogether (owner's wish, 2026-12-30): a risky-area card.
- `e2e/flows/TESTIDS.md` still names the Archived heading.
