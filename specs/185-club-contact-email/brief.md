# 185 — Club admins set the club's contact email, and families see it

**Lane:** full — org-scoped club data, who may change settings, and what families see in registration and waitlist flows.

**Card:** #85. Spec folder `specs/185-club-contact-email`.

**This branch:** brief only. No application code, no migration, no tests. The owner approves this brief before any build.

**Depends on:** spec 136, which is merged (#93). This brief needs no 137 or 139 build. Its club routes return 404 `not_found`, not `forbidden`. Writes use the existing `authz.has_permission(..., 'staff.manage')`. The CTO's approval on PR #87 says: "these routes no longer return `forbidden`, so this brief does not need the 136, 137 or 139 builds and can go first." Building starts only when this brief is approved.

**Build order:** 185 may go first. Spec 102a, spec 146a, spec 164, and spec 184 depend on this brief being merged. Specs 137 and 139 are not prerequisites.

## What and why

Families need a club email when a division is full or when they read a waitlist contact line. Today `app.organization` has no contact email. Spec 136 adds `slug` and branding, not a contact email. This brief adds one nullable column, an Org Admin write with audit, a season-open gate, and limited reads for parents in registration and waitlist responses. The email never appears on the public club page or in workspaces.

**Decision: Jason Anderson (owner), 2026-12-30.** A season cannot open for registration without a contact email. Existing clubs keep a null email until an admin sets one. There is no backfill.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. A migration adds nullable `app.organization.contact_email text` with check `organization_contact_email_valid`: the value is null, or it matches `lower(contact_email) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'` and `char_length(contact_email) <= 254`. That follows `app.valid_contact` for email in `supabase/migrations/20261201000021_21_commands_admin.sql`, with a length cap.
- A2. `app.set_organization_contact_email(p_org uuid, p_email text, p_expected text)` runs as security definer, requires `authz.has_permission(p_org, 'staff.manage')`, compares the normalized `p_expected` with the current value (`is distinct from`; null-safe), raises SM022 `edit_conflict` on mismatch with no write and no audit, normalizes `p_email` with the same rules as the column check, updates the row, and writes an `audit.entry` in the same transaction. A no-op set writes no audit row. League Admin, Coach, Team Manager, parents, and the operator CLI cannot call it.
- A3. `app.open_registration` refuses to open when `contact_email` is null. The SQLSTATE is `SM074`. Spec 139 on this `main` already claims `SM073` for `division_capacity_below_usage`, so 185 takes the next code after that reservation. It maps to 422 `club_contact_email_required`. `POST /v1/admin/orgs/:orgId/seasons/:seasonId/registration/open` returns that envelope. A season that is already open stays open.
- A4. This brief owns the endpoint. An Org Admin of that club reads and sets the email with:
  - `GET /v1/admin/orgs/:orgId/contact-email` returns `{ contactEmail: string | null }`
  - `PUT /v1/admin/orgs/:orgId/contact-email` body `{ contactEmail: string, expectedContactEmail: string | null }`
  The write requires a valid `Idempotency-Key` (presence only on this route). A missing or invalid key returns 422 `validation_failed` and writes nothing. A stale `expectedContactEmail` returns 409 `edit_conflict` with no write and no audit. A malformed or over-length address returns 422 `validation_failed`.
- A5. The field sits on a screen that exists today: the club Org page, `apps/mobile/src/features/admin/OrgPage.tsx`. The page shows one email field to a caller who holds `staff.manage`. The caption under the field says families will see this email during sign-up. `apps/web` has no club admin page today, so this brief adds no web screen. Look follows `docs/design.md`. Reuse `apps/mobile/src/ui`. No new shared component.
- A6. New clubs are not asked for the email when they are created. `app.start_club(p_id, p_name)`, `ops.create_org(p_league, p_name)`, and `app.add_league_club(p_league, p_id, p_name, p_i_run_it)` stay as they are and leave `contact_email` null. The admin sets the email later on the Org page, before a season can open.
- A7. Families receive the value only as `clubEmail` (string or null) on registration and waitlist responses owned by specs 102a, 164, and 184. Those briefs name the checkout and waitlist routes. This brief does not add a family route. The apps word the message. When the value is null, the apps show a generic contact-the-club message and no address. Coach and Team Manager roster reads do not include the email. A season cannot open without a contact email (A3). A season that is already open may still have a null email until an admin sets one.
- A8. `GET /v1/public/orgs/:slug/branding` does not include the contact email. `GET /v1/me/workspaces` does not expose it. Public branding and join-link responses stay unchanged (ADR 0028).
- A9. Access on these club routes: a caller who lacks `staff.manage` on that club, including a Coach, Team Manager, parent, or a League Admin who is not an Org Admin of that club, gets 404 `not_found`. Another club and an unknown id also get 404 `not_found`. Unauthenticated calls get 401. These contact-email routes are club routes, so they return 404 `not_found`, not `forbidden`. This brief does not add a `forbidden` code.
- A10. The same change gives a contact email to every path that opens registration today, so the season-open gate does not break them:
  - Demo seed: `e2e/runner/seed-demo.ts` and `e2e/runner/plans-009.ts`
  - Phone flow that opens registration: `e2e/flows/reg-009-us1-open-register.yaml`. The seeded club for that flow gets a contact email before the flow opens the season.
  - API integration helper: `apps/api/test/integration/_registration-util.ts` (`openRegistration` and `openWorld`). Every integration file that opens registration through that helper then has an email, including `registrations-window.test.ts`, `registrations-register.test.ts`, `registrations-isolation.test.ts`, `sign-up-journey.test.ts`, and the other files that call `openWorld` or `openRegistration`.
  - pgTAP helper: `supabase/tests/database/00001_helpers.sql`. Files that call `app.open_registration` keep working through that helper, including `080_registration_isolation.sql`, `081_commands_registration.sql`, `082_registration_audit_notices.sql`, and `083_registration_reads.sql`.
- A11. `supabase/tests/database/010_catalog_guards.sql` includes `contact_email` on `app.organization`. The persona × table matrix does not grant authenticated callers a direct SELECT of the column. Only the definer command and the permitted API responses expose it.
- A12. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- A public support phone.
- Falling back to an Org Admin's sign-in email. The admin sets the contact email. Family copy does not compute a fallback.
- Asking for the email inside `app.start_club`, `ops.create_org`, or `app.add_league_club`.
- Changing ADR 0028, `docs/adr/`, or `docs/rules.md`.
- Applying anything to a hosted database.

## What changes

This branch adds this brief only.

The later implementation, after approval:

- **Data:** migration `108` (the next number after `107` on this `main`) adds nullable `contact_email` and its check on `app.organization`; `app.set_organization_contact_email`; the `app.open_registration` guard. The error code is `SM074`, mapped to `club_contact_email_required`. `SM073` stays reserved for spec 139.
- **API:** `GET` and `PUT /v1/admin/orgs/:orgId/contact-email` (Idempotency-Key on PUT). Registration and waitlist handlers in 102a, 164, and 184 load `clubEmail` from the org row. The API returns the field. The apps word the message.
- **Screens:** one email field on the Org page, with the caption that families will see this email during sign-up.

## Plan

**Approach.** Store one email on the club. Only an Org Admin of that club can set it. A season cannot open until it is set. New clubs start with a null email. Seed data, the phone flow that opens a season, and the tests that open a season get an email in the same change.

**Access.** `authz.has_permission(..., 'staff.manage')` on that club. Missing permission, another club, or an unknown id: 404 `not_found`. These routes do not return `forbidden`.

### Rules kept

- **I.** The column is on the club row. Two clubs in tests. Another club cannot read or set the email. No direct SELECT of the column.
- **II.** The email is a club contact, not a child's field. It is not copied onto a child row. Logs omit the address.
- **IV.** A change writes an audit entry. Application roles cannot edit audit rows.
- **V.** No change to guardian access.
- **XIII.** The field is on the phone Org page, which exists today.

### Tests first

A separate agent writes these before any code or migration. Two clubs, two Org Admins. Tests assert behaviour, not wording or layout.

1. **Two clubs.** Club A's admin sets the email. Club B cannot read or set club A's email (404 `not_found`).
2. **Non-admin.** A parent, Coach, Team Manager, and a League Admin who is not an Org Admin of that club get 404 `not_found` on the GET and the PUT.
3. **Branding and workspaces.** Public branding and `GET /v1/me/workspaces` have no contact email.
4. **Season open.** `app.open_registration` and `POST .../registration/open` return 422 `club_contact_email_required` when the email is null, and succeed after it is set. A season already open stays open.
5. **New club.** `app.start_club`, `ops.create_org`, and `app.add_league_club` create a club with a null contact email. Opening a season is refused until an admin sets the email.
6. **Seed and tests.** The demo seed, `reg-009-us1-open-register`, the API helper `openRegistration`, and the pgTAP helper can open registration because each club they open has a contact email.
7. **Audit.** A change writes one audit entry with before and after. A no-op set writes none.
8. **Validation.** A malformed or over-length address returns 422. A missing `Idempotency-Key` on the PUT returns 422 and writes nothing.
9. **Family visibility.** A registration or waitlist response from 102a, 164, or 184 includes `clubEmail` or null. The response has no built English contact sentence.

### Security review

The implementation review checks: only an Org Admin of that club can set the email; another club cannot read or set it; the column is not directly selectable; branding and workspaces omit it; a season cannot open without it; seed and tests that open a season set an email; audit on change; logs omit the address; RLS and the persona matrix.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass.
- Specs 168 and 137 add the absence assertions for `GET /v1/public/orgs/:slug/branding` and `GET /v1/me/workspaces` when those routes exist.

## Decided

- backend, 2027-01-01: audit action `org.contact_email_changed`, before/after JSON with snake_case `contact_email`.
- backend, 2027-01-01: PUT success is 200 `{ "contactEmail": "..." }`. Clearing to null or empty is refused with 422 as an invalid email.
- backend, 2027-01-01: `GET /v1/public/orgs/:slug/branding` and `GET /v1/me/workspaces` are not on main. This build does not add them. Tests assert the contact email is absent from existing routes, including org detail for a registrar.
- backend, 2027-01-01: a malformed email is SM009, mapped to 422 `validation_failed`.
- backend, 2027-01-01: spec 139 on main claims `SM073` for `division_capacity_below_usage`, though that code is not in `errors.ts` yet. 185 uses `SM074` for `club_contact_email_required`. `SM073` stays in the consecutive SM list, mapped to `internal` until 139 lands.

## Open questions

None.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief drafted for card #85.
- [x] Own endpoint and the Org page named. New clubs are not asked at creation. Seed, phone flow, and tests named. Next free error code at build time. Spec 137 named as the source of `forbidden`.
- [x] Depends on and build order corrected: 136 is merged (#93); 185 needs no 137 or 139 build; club routes return 404, not `forbidden`; writes use existing `authz.has_permission(..., 'staff.manage')`. PR #87 approval note cited. Endpoint named `GET` and `PUT /v1/admin/orgs/:orgId/contact-email`. Migration 108.
- [x] Owner approval
- [x] Tests first
- [x] Implementation
- [ ] Security review

### Changed after approval

- Tests for branding and workspaces now check existing routes, because those two routes are not on main.
- Audit assertions use `org.contact_email_changed` and snake_case `contact_email`.
- PUT of an empty or null email is 422.
- Season-open refusal is SM074, because spec 139 reserved SM073.
- The Idempotency-Key on this PUT is presence-only. Stale retries are blocked by `expectedContactEmail` optimistic concurrency (409 `edit_conflict`, SM022), not a server-side idempotency store (spec 102a owns that pattern for money).

### Deferred

None.
