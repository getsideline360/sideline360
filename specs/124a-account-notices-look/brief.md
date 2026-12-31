# 124a — Account, Edit my profile, Activity and a notice in the new look

**Lane:** quick

Board card #24, first slice. Picture: `.leanflow/state/design/account-notices/chosen.html`, option A (git-ignored,
1.4 MB, not copied). Look only: no read, write, rule, permission, consent or message changes, so this stays on the
quick lane, as 119a–c did.

## What and why

The four pages behind Home's initials and bell (Account, Edit my profile, Activity, a single notice) are still in
the old look. They move to the look of Home and Family: navy bar with a white Back and no title in it, capitals
heading, white cards on the pale page.

## Done when

- A1. **Account** (as drawn): one card for who you are with the Edit my profile and Start a league or club rows,
  one "On this phone" card with the switches, then Sign out and Sign out everywhere. "Sign out everywhere" is the
  red-outline button, not solid red; it still acts at once.
- A2. **Edit my profile** (as drawn): the three boxes in one white card. Save floats at the bottom and the tab bar
  is hidden; with the keyboard up or at the largest text sizes Save sits at the end of the page. A failed save
  shows right above Save.
- A3. **Activity** (as drawn): notices are rows of a white card; unread urgent ones are in their own card on top.
  "Urgent" and "New" are an icon and a word above the sentence, not a pill at the side; an unread sentence is bold.
  "Nothing yet…" is plain bold text, not capitals.
- A4. **A notice** (as drawn): sentence in plain bold text, time, the extra line when there is one, and its button,
  in a white card.
- A5. Every word, button label, error message, rule, order and test id is today's. Which switches each person sees,
  that a switch moves only once the change worked, and where focus goes are today's.
- A6. At 2× text on a 320-wide phone nothing is cut off, and a switch sits under its words instead of beside them.

## Out of scope

- "Start a league or club" itself, the chat-report and chat-room pages opened from Activity, the "Discard
  changes?" question: unchanged.
- The gaps the picture lists as staying: no date on a parent's schedule notices, no error when Edit my profile
  cannot load, a notice showing only its heading while loading.
- Any new colour or size token (if one is missing I stop and ask).

## What changes

- **Data / API:** none.
- **Screens:** `home/account/index`, `home/account/edit`, `home/activity/index`, `home/activity/[noticeId]`, and
  the two layouts' bar.
- **Shared pieces:** `SwitchRow` (`ui/Choice.tsx`) drops the switch under its words at large text. It is also
  used on create account, waivers, registration questions, the chat room's info sheet, waitlist settings and the
  two schedule forms, which change the same way at large text only. `BackToHome`'s arrow turns white on the navy
  bar.
- **Tests:** existing screen and stack tests keep passing; any that pinned a pill or layout is loosened and
  listed. Nothing here writes data differently, so no new behaviour tests beyond one for the switch at large text.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Account
- [x] Edit my profile
- [x] Activity and a notice
- [x] `SwitchRow` at large text; `BackToHome` arrow
- [x] `scripts/verify --quick` (pgTAP skipped: local DB behind the branch's migrations). No test loosened; one added
  (`SwitchRow` at large text).
- [x] `/code-review`: no important findings, nothing to fix
- [ ] Phone flows (owner's Mac): none run here

### Changed after approval

- 2026-12-30: A1 said "Start a league or club" shares the first card. The picture gives it a card of its own, and
  the picture is what was chosen, so it is built as drawn. The brief's wording was my misreading.
- 2026-12-30: two small additions to shared pieces, off unless asked for: `IconButton` can be drawn white (the Back
  arrow on navy) and `SwitchRow` can have a bold label (Account).

### Deferred
