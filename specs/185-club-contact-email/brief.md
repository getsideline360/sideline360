# 185 — Club admins set the club's contact email, and families see it

**Lane:** full — org-scoped club data, who may change settings, and what families see in registration and waitlist flows.

**Card:** #85. Spec folder `specs/185-club-contact-email`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** specs 136 and 137, already on `main`. Building starts only when this brief is approved and those dependencies are merged. Spec 102a, spec 146a, spec 164, and spec 184 depend on this brief being merged.

## What and why

Families need a club email when a division is full or when reading waitlist offer contact lines. Today `app.organization` has no contact email (`010_catalog_guards.sql` pins only id, league, name, approval fields, and timestamps). Spec **136** adds `slug` and branding but not contact email. This brief adds one nullable column, an Org-Admin-only write path with audit, a season-open gate, and limited read surfaces for parents in registration and waitlist APIs only — not on the public join page or workspaces list.

**Decision: product owner, 2026-12-30:** contact email is required before registration can open for a season; existing clubs keep null until an admin sets it; no backfill.

## Done when

- A1. Migration adds nullable `app.organization.contact_email text` with check constraint `organization_contact_email_valid`: value is null or (`lower(contact_email) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'` and `char_length(contact_email) <= 254`), matching the spirit of `app.valid_contact` for email (`supabase/migrations/20261201000021_21_commands_admin.sql`) with an explicit length cap.
- A2. `app.set_organization_contact_email(p_org uuid, p_email text)` (name finalized in implementation plan) runs as security definer, requires `authz.has_permission(p_org, 'staff.manage')` (full Org Admin), normalizes with the same rules as the column check, updates the row, and writes an `audit.entry` in the same transaction (satisfies `organization_require_audit`). League Admin, Coach, Team Manager, parents, and operator CLI (`ops.*`) cannot call it; there is no operator override unless a future operator brief adds one.
- A3. `app.open_registration` (`supabase/migrations/20261205000063_63_registration_commands.sql`) refuses to open when `contact_email` is null, raising a new SQLSTATE mapped to **422 `club_contact_email_required`**. API route `POST /v1/admin/orgs/:orgId/seasons/:seasonId/registration/open` (`apps/api/src/routes/registrations.ts`) surfaces the standard envelope. Seasons already open stay open.
- A4. Settings API (E083 when BE-17 lands): Org Admin reads and sets `contactEmail` through the same command; non-admins get **403 `forbidden`** on Settings writes and **404 `not_found`** for cross-club ids. One field on admin Settings screen (A-17).
- A5. Families receive the value only in registration and waitlist responses from specs 102a, 164, and 184. Those responses carry `clubEmail` as a string or null. The phone and web apps word the message. When the value is null, the apps show a generic contact-the-club message and no address. Coach and Team Manager roster reads do not include it. A season cannot open without a contact email (A3). A season that is already open may still have a null email until an admin sets one.
- A6. `GET /v1/public/orgs/:slug/branding` (ADR **0028**, PR #71) does **not** include club contact email. `GET /v1/me/workspaces` does not expose it to non-admin callers. Branding and join-link public responses stay unchanged.
- A7. `010_catalog_guards.sql` `columns_are` for `app.organization` includes `contact_email`. Persona × table matrix in `supabase/tests/database/00001_helpers.sql` (`tests.matrix` / `tests.matrix_check`) gains rows for `app.organization` contact reads: authenticated org members do not receive direct SELECT on the column; only definer commands expose it to permitted API responses.
- A8. After approval: tests first by a separate agent, then build and security review; `scripts/verify --quick` during work, full lane verify once when implemented.

## Out of scope

- Public support phone (future BE-17 `app.org_profile` may add phone; this brief is email only on `app.organization`). Fallback to a primary Org Admin's sign-in email (blueprint BE-17) — **superseded** by owner decision: admin must set contact email; no computed fallback in family copy. Changing ADR 0028 in this brief (implementation PR may reference #71). Applying to hosted databases.

## What changes

When built, after approval:

- **Data:** column + check on `app.organization`; command `app.set_organization_contact_email`; extend `app.open_registration` guard; map **SM074** (next free code after SM073) → `club_contact_email_required` in `packages/contracts/src/errors.ts`.
- **API:** an Org Admin settings read and write for `contactEmail`. Registration and waitlist handlers load `clubEmail` from the org row inside existing definer reads, not from branding. The API returns the field. The apps word the message.
- **Screens:** one email field on Settings (web A-17; mobile admin Settings when present). Reuse existing form patterns from `apps/mobile/src/ui`.

## Plan

### Tests first

1. **Two clubs:** club A admin sets email; club B cannot read or set club A's value (404/403 per route rules).
2. **Non-admin:** parent, coach, Team Manager cannot set contact email (403 on Settings PATCH).
3. **Branding:** public branding response has no contact email field (regression test alongside ADR 0028 behaviour).
4. **Season open:** `app.open_registration` and `POST .../registration/open` return 422 `club_contact_email_required` when null; succeed after set.
5. **Audit:** one `audit.entry` with before/after on change; none on no-op set.
6. **Validation:** malformed and over-length addresses rejected at API and CHECK (422 / SM009).
7. **Family visibility:** a registration or waitlist response includes `clubEmail` for an authenticated parent, or null when the club has not set one. The response does not include a built English contact sentence. A coach GET of the same route stays denied where applicable.

### Security review

Principle I (tenant isolation); II (minimize exposure — email only on org row, not duplicated on children); IV (audit on change); V (no change to guardian rules); Settings 403 for non-admin; no leak via branding or workspaces; RLS unchanged pattern — writes only through command.

### Build order

**185 → 102a → 146a → 164 → 184.** Specs 136 and 137 are already on `main`. Season-open and the `clubEmail` field depend on 185 before checkout, the pilot hide, multi-child registration, and the new waitlist ship.

## Open questions

None.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief drafted for card #85.
- [x] Depends on listed. Family responses carry `clubEmail` or null. Apps word the message.
- [ ] Owner approval
- [ ] Tests first
- [ ] Implementation
- [ ] Security review

### Changed after approval

None yet.

### Deferred

None.
