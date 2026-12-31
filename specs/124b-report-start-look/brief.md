# 124b — The chat report page and "Start a league or club" in the new look

**Lane:** quick

Board card #24, second slice. No picture: both pages follow the look chosen for 124a
(`.leanflow/state/design/account-notices/chosen.html`), and neither has a real choice of its own, so no design
step. Look only: no read, write, rule, permission, consent or message changes, so this stays on the quick lane.

## What and why

After 124a, two pages reached from Account and Activity are still in the old look: the report page an admin opens
from a "message reported" notice, and "Start a league or club". Going from a new-look page into an old-look one
and back is jarring. Both move to the navy bar with a white Back and no title, a capitals heading, and white
cards on the pale page.

## Done when

- A1. **Reported message:** capitals heading, then the team and season line. The message (sender, role and time,
  text) is one white card. "Earlier text" and "Removed text", when there are any, are each a small capitals
  heading over a white card; several earlier texts are rows of one card with a line between them. "Reported by…",
  the reporter's note and "Closed by…" share one white card. The buttons stay below, in today's order and kinds
  (red Remove message, outlined Open in chat, solid Close report).
- A2. The report page's Back arrow is white on the navy bar, both the usual Back and "Back to Activity". "This
  report isn't available any more." and the could-not-load message sit under the heading, as today.
- A3. **Start a league or club, from Account:** capitals heading; the two choices and the name box in one white
  card; the "You can set things up right away…" line, any error and Create below it.
- A4. **The same form at the end of first sign-in** keeps today's look, like the other first-sign-in pages
  around it (see the question below).
- A5. Every word, button label, error message, rule, order and test id is today's, and so is where focus goes,
  what each button does and who sees which button.
- A6. At 2× text on a 320-wide phone nothing is cut off on either page.

## Out of scope

- The chat room opened by "Open in chat", the "Remove this message?" question, and the pages after Create (new
  season, Add your clubs, the waiting-for-our-check card): unchanged.
- The other first-sign-in pages.
- Any new colour or size token (if one is missing I stop and ask).

## What changes

- **Data / API:** none.
- **Screens:** `features/chat/ReportPage.tsx` and `features/start/StartScreen.tsx` (the two route files only
  if the bar needs it).
- **Shared pieces:** `useOriginBack` gets a way to draw its "Back to Activity" arrow white, off unless asked
  for; the other pages that use it don't change.
- **Tests:** `chat-report-page`, `start-screen` and `chat-stack` screen tests keep passing; any that pinned a
  layout is loosened and listed. Nothing writes data differently, so no new behaviour tests. Phone flow to run on
  the owner's Mac: `chat-012-us6-report`.

## Open questions

- The first-sign-in copy of "Start a league or club": leave it in the old look for now (my recommendation; it
  sits between old-look pages and has no bar), or switch it too?

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Report page
- [x] `useOriginBack` white arrow (`onNavy`, off unless asked for)
- [x] Start a league or club (Account copy; first sign-in copy unchanged, approved 2026-12-30)
- [x] `scripts/verify --quick` (pgTAP skipped: local DB one migration behind the branch). No test loosened, none added.
- [x] `/code-review`: no important findings, nothing to fix
- [ ] Phone flows (owner's Mac): none run here; `scripts/verify --e2e-plan` lists 53 runs, `chat-012-us6-report` first

### Changed after approval

- 2026-12-30: A3, the two choices are plain radio rows inside the white card, not each its own box (a box in a box
  otherwise). The first sign-in copy keeps its boxes.

### Deferred
