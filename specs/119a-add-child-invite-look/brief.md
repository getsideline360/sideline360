# 119a — Add a child and Invite a guardian in the new look

**Lane:** quick

Board card #19, first of two slices. Picture: `.leanflow/state/design/family-child/chosen.html`, "Adding family
members" (git-ignored, 1.4 MB, so not copied here). Look only: the invite screen's rules are untouched, so this
stays on the quick lane.

## What and why

Adding a child and inviting a guardian are still in the old look. They move to the look of Home and Schedule:
navy bar, Anton heading, white boxes on a pale page. Every field, rule, message and button label stays as today.

## Done when

- A1. Both pages have a navy bar with a white "Back" and no title in the bar; the heading is on the page.
- A2. Add a child: the same five parts in the same order. The relationship choices sit in one white card, two
  columns; one column when the text is large. Tapping the chosen one again still clears it.
- A3. A mistake shows under its own box in red with an icon, and the box gets a thicker red edge. It is still
  read aloud when it appears.
- A4. Invite form: name, relationship card, email with its note, then "Create invite and share".
- A5. After creating, and when a pending invite is opened again: one white card with three lines, each with an
  icon (who was invited, until when the link works, which email can accept). Today's sentence, split in three.
- A6. Buttons in the picture's order: Share again (blue), Copy link, Done, Revoke invite (white, red outline,
  icon). "Link copied." is grey with an icon. Revoke still acts at once.
- A7. Kept, though not drawn: offline banner with Retry, the court-order, not-managing, 8-guardian and
  no-longer-pending messages, "discard changes?" on leaving, where focus starts, loading on the buttons.
- A8. At 2× text on a 320-wide phone nothing is cut off; both pages scroll.
- A9. Existing test ids stay, so the phone flows that add a child and create or revoke an invite still pass.

## Out of scope

- 119b (full lane): the Family tab, the child sheet, the fee and Pay.
- The "Mason's guardians" page and its greyed-out button at the limit, drawn in the same group: it replaces part
  of today's child page, so it goes with 119b.
- The tab bar (#52), "needs data" items, any new field or wording.

## What changes

- **Data / API:** none.
- **Screens:** `(tabs)/kids/add` and `(tabs)/kids/[childId]/invite`. Add a child is one page, so it also changes
  when opened from sign-up.
- **Shared parts:** `Button` gains a red-outline kind; the red field message gains an icon in the new look only.
  Old-look screens using them do not change.
- **Rulebook:** the amber line already edited in `docs/design.md` goes in with this.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Shared: `navyHeaderOptions` (navy bar, white Back, no title), `Button` kind `dangerOutline`, `FieldError`
      (icon and bold in the new look; used by `TextField`, `DateField`, `AlertText`), `RadioGroup card`, icon `alert`,
      `look: "home"` on `homeTheme` so shared controls can tell the new look
- [x] `RelationshipPicker` (two columns while width ÷ text size ≥ 320, else one), used by both pages
- [x] `kids/add` and `kids/[childId]/invite` wrapped in `HomeThemeProvider`; invite facts as a three-line card;
      buttons in the picture's order
- [x] Tests: `invite.test` "sent line" loosened (it pinned the one sentence; now checks the name and the address);
      added "tapping the chosen relationship again clears it"
- [x] `scripts/verify --quick` passes (pgTAP skipped: local DB behind the branch; no DB change here)
- [x] Review (one round), three fixes: no double red edge on a field with a control inside it; the relationship
      card goes to one column by width and text size together; `invite-sent` stays on a text so the flows find it
- [ ] Phone flows (`--e2e-plan`: every phone test on iPhone 15, shared code changed): not run, no Xcode on this machine

### Changed after approval

- 2026-12-30: the invite form shows "Relationship to the child" as a visible label above the card, as drawn. Before,
  it was only the group's spoken name.
- 2026-12-30: one new shared file, `FieldError.tsx` (`apps/mobile/src/ui`): the red mistake line under a field.
  The brief said the message gains an icon but did not name a file. It is new because `TextField`, `DateField` and
  `AlertText` each drew that line themselves; one file now draws it for all three, so the icon is added once.
- 2026-12-30: the icon-and-bold field mistake and the thicker red edge apply to every new-look screen that uses the
  shared fields (the look is detected, not passed per page), not only these two.

### Deferred
