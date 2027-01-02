# 234 — Sign-in puts Sideline360 first, and Back returns you to the page you came from

**Lane:** quick

Card: #134

## What and why

Three small things found while trying the TestFlight build. The sign-in page leads with "WELCOME TO" and its Terms / Privacy line sits crooked on a phone. Home and Family show today's weekday ("Friday") in the top bar, which reads as a mistake. And Back from Account, Your profile or Activity always lands on Home, even when the page was opened from Family or Chat.

## Done when

- A1. Sign-in no longer shows "WELCOME TO"; the emblem, SIDELINE360 and the one-line description stay.
- A2. On sign-in and create account, the Terms of Service / Privacy Policy line reads as one sentence: when it wraps, the links sit on the same lines as the words around them. Each link still opens its own sheet and is still announced as a link.
- A3. The top bar on Home and Family says "Sideline360" instead of the weekday.
- A4. From Family, opening Notifications (Account) or Your profile (Edit my profile) and going Back returns to Family, scrolled where it was. The same for the avatar and bell on Family and on Chat's first page.
- A5. Saving or discarding Edit my profile opened from Family returns to Family, not to Account or Home.
- A6. Opened from Home, these pages behave as today: Back returns to Home; Edit my profile returns to Account.
- A7. Back works the same by header button, iOS swipe and Android back.

## Out of scope

- Blank pages after sign-in (card #135).
- The club's name in the top bar (card #51).
- Chat's top bar title, and the Teams tab (it shows only for an adult who coaches a team; unchanged).
- Pages reached from a notice: their Back already has its own rules.

## What changes

- **Data:** none.
- **API:** none.
- **Screens:**
  - `(auth)/sign-in.tsx`: the "WELCOME TO" line goes.
  - `LegalLinks` in `ui/Onboarding.tsx`: one wrapping text with the two links inside it, instead of five pieces in a row.
  - `HomeScreen.tsx`, `FamilyScreen.tsx`: header title "Sideline360".
  - `features/home/openInHome.ts`, `BackToHome.tsx`, `home/account` and `home/activity` layouts, `account/edit.tsx`: remember the tab the page was opened from (Family or Chat) and return there on Back, following the existing origin pattern in `features/notices/origin.ts` and `useOriginBack.tsx`.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Sign-in: remove "WELCOME TO"
- [x] LegalLinks: links line up with the text (tap size and a11y rules kept)
- [x] Header title on Home and Family (`HEADER_TITLE`); `home.test.tsx` no longer pins the weekday word
- [x] Back to the opening tab: `openInHome(…, from)`, `useBackToHome(originKey)` in the Account and Activity layouts; real-router tests in `test/screens/back-to-origin-234.test.tsx` (checked they fail with the guard off)
- [x] `scripts/verify --quick`
- [ ] Phone flows (`--e2e-plan`: every phone test on iPhone 15; needs Xcode, not on this machine)
- [x] One review: Back returns to the opening tab only on an unbroken visit (after a tab switch it is plain Back to Home); the legal line's spacing follows the text size

Shared code changed and its other users: `useOriginReturn` / `BACK_TO` (child profile via `useOriginBack`, sign-up via `useLeaveSignUp`; `origin-back.test.tsx` covers both), `LegalLinks` (sign-in, create account; `create-account.test.tsx`), `useBackToHome` (Account and Activity layouts; `notice-stack-015.test.tsx`).

### Changed after approval

- 2027-01-02, A2: the legal line stays five pieces in a row, not one wrapping text. Links inside one text are only a text line tall, and the app's accessibility test requires 44 pt tap targets. The crooked look came from each link's words sitting at the top of its 44 pt box; they are now centred in it and the extra height is given back, so the pieces share one line. At very large text the sentence still wraps piece by piece.

- 2027-01-02, A4: if you leave Account or Activity by tapping another tab and come back to it later, Back goes to Home, not to the tab it was first opened from (review: that tab may have moved on or gone).

### Deferred

- Blank pages after sign-in: card #135.
