# 060 — Parent Home in the new look

**Lane:** quick

## What and why

Parent Home is rebuilt to the chosen mockup (`mockup.html` in this folder; rules in `docs/design.md`):
the sign-in look carried into the app, with far fewer words. This is the first slice. It uses only
data Home already receives, so nothing changes in the API or the database.

## Done when

- A1. Home has the navy header (emblem, bell, avatar, and the Admin chip for admins) and section
  headings in Anton capitals, with Inter for all other text.
- A2. The Next up card shows the day, child mark, big time, event name, "Arrive" time and a
  full-width place row. It has no status pill, no chat line and no side button.
- A3. A changed event shows the new time with "New time · was …" in amber and an amber edge.
- A4. A cancelled event shows "Cancelled" where the time was, the reason, a grey-blue card, and the
  next event in the bottom row.
- A5. Below the card: Changes (changed or cancelled events in the next 7 days), To do (today's
  place offers and open sign-ups), Coming up, and "Full schedule". An empty section is hidden; with
  no changes and nothing to do, one "You're all caught up" line shows.
- A6. Child marks differ by shape as well as colour.
- A7. At 2× text on a 320-wide phone nothing is cut off, and every state is announced by a screen
  reader in words.

## Out of scope

Each is its own later brief, in this order:

- **061 Pay from Home:** unpaid fees in To do with a "Pay $X" button that opens today's pay
  screen. Quick lane if it only reads and links; the owner decides.
- **062 Directions:** tapping the place row opens the phone's maps app. Places are typed text
  today, so this also needs saved addresses. Likely full lane (data leaving the app, schema).
- **063 The rest of the app:** tab bar and header on the other tabs. Until then Home keeps the
  current floating tab bar and today's tabs.
- **Bell count and club name in the header:** the app has no unread count and Home does not
  receive the club name. Needs API work.
- A Volunteers tab: the feature does not exist.

## What changes

- **Data:** none.
- **API:** none.
- **Screens:** `apps/mobile/src/features/home` (HomeScreen, HomeHeader, NextUpCard, WeekRow,
  NeedsYou, wording). New tokens in `packages/theme` for the look, each with a contrast check.
  `ui/ChildMark` gains a shape. Home tests that pin wording or layout are loosened or removed.

## Decided (approved 2026-12-28)

1. The child filter on Home is removed.
2. The header keeps today's weekday title until Home receives the club and family name.
3. Child marks keep today's six colours and gain shapes.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Tokens for the look in `packages/theme`, with contrast checks
- [x] Child mark shapes
- [x] Header, Next up card and its states
- [x] Changes, To do, Coming up, all caught up
- [x] Tests loosened or added; `scripts/verify --quick`
      (removed: Home filter and chat-line tests, `chatLineFor` tests, `cardTeamLine` tests, "Nothing else this week";
      loosened: header order, Needs you heading words. `home-015-02` flow updated, not run.)
- [ ] Review

### Changed after approval

- 2026-12-29: the look's tokens live in a new theme file, `packages/theme/src/home.ts`, beside
  `onboarding.ts`. The brief said "new tokens in `packages/theme`" without naming the file. A separate
  file keeps the values the rest of the app uses unchanged; nothing in `index.ts` or `onboarding.ts`
  already held the navy card, amber, cancelled and child-shape values.
- 2026-12-29: the board workflow reached main after this brief started. Card: #16 "Redesign Home".
  The number 060 predates the card-plus-100 rule.

- The cancelled card's bottom row is its own button and opens that next event (the mockup shows a chevron).
- Each event shows once: Next up is not in Changes; the cancelled card's next event is not in Coming up, but stays in
  Changes if it moved. Coming up is the rest of the next 7 days.
- "All caught up" also needs a Next up that is neither changed nor cancelled.
- Changes to place, arrive or end time alone read "New place", "New arrive time", "New end time".
- Header title is the weekday; no club or family line, no bell count.
- Child mark shapes show on Home only (`shaped`); Schedule, Family and the rest look as before.
- Cancelled rows keep the reason ("Cancelled · Lightning"); spoken and visible "Changed: was" is now "New time … was".
- Removed `home-week-empty`, `home-next-chat`, `home-filter-*`; added `home-changes`, `home-caught-up`,
  `home-next-following`. `e2e/flows/TESTIDS.md` not updated (outside this build's files).
- Seen on iPhone 15 and SE (375 wide; no 320 simulator used) at normal and large text, against the mockup.
- The light clock over the navy header is the screen's `statusBarStyle` option (iOS ignores the imperative call here).
- `ui/Icon` takes a theme `size` (the mark beside "Cancelled").
- Gradient drawn with `react-native-svg` (no new dependency). New theme colour role `emphasisWarning`.

### Deferred
