# 136 — Org foundation: slug, branding, team_manager role, and public-schema default privileges

**Lane:** full — who can read whose data (new tables and RLS), a migration that adds a column on `app.organization`, and grants/revokes (rules I, II, IV, XII)

**Ticket:** BE-1. This pull request is the brief only. No application code and no migration land here. The owner approves this brief before any build.

**Approval:** waiting. Nothing in this brief is approved yet.

**Card:** #36. Spec folder `specs/136-org-foundation`.

**Approval still needed:** these items are recommendations, not decisions: `team_manager` not invitable; sort order 25; putting off `app.org_branding_derived` and `app.platform_staff`; storing logo and mark as paths. The role’s display name is an open question.

## What and why

Later work needs a club slug, stored club branding, and a Team Mom role row before a join link, workspace switcher, or staff invite for Team Mom can land. Today `app.organization` has no `slug`, `app.org_branding` does not exist, and `team_manager` is not a seeded role (`024_role_invariants.sql` counts five roles; `039_role_as_data.sql` defines `team_manager` only inside that test).

This change is the database foundation only. It does not add HTTP routes, compute themes, store fee pass-through, create unused tables, or invite anyone as Team Mom.

## Goal

After the later implementation pull request (not this one) is merged and the owner applies the migration:

- Every club can hold a unique URL slug.
- Each club can have one branding row. Recommended, awaiting approval: logo and mark stored as paths in our own storage.
- The `team_manager` role exists as data and does not hold `own_team_emergency.read`. Recommended, awaiting approval: not invitable, sort order 25. The display name is an open question.
- The migration revokes default privileges in schema `public` for objects created by `postgres`.
- Existing pgTAP and API behaviour still hold, after the catalog and role-count tests that pin today’s schema are updated in that same implementation change.

## Non-goals

- `app.organization.league_id`: already nullable since `supabase/migrations/20261204000057_57_standalone_orgs.sql`. Leave it unchanged.
- Fee pass-through. It arrives with a later checkout brief as a club option that stays disabled until a legal sign-off on the surcharge question clears; that brief will update spec 013 FR-001.
- HTTP: public branding, admin branding PATCH, branding asset upload, workspace list. Those belong to later tickets.
- Computing derived themes. Recommended, awaiting approval: do not create `app.org_branding_derived` here; the ticket that first reads or writes it creates it.
- Creating `app.platform_staff`. Recommended, awaiting approval: a later post-pilot ticket creates it. For the pilot, `isPlatformOwner` is always false. The grant-history and audit rules for that later table are written below so they are not lost.
- Owner allow-list columns, owner sessions, or seeding owner accounts.
- Disabling League Admin.
- Changing the treasurer role.
- Adding indexes on tables this change does not touch.
- Applying anything to a hosted database. The owner applies migrations after merge.
- Changing `supabase_admin` default privileges inside the migration. `postgres` cannot do that. If no hosted role can run that step, the remaining gap is accepted: this change puts nothing in `public`, and the catalog guard fails if any table or view lands there.

## Done when

These are the implementation ticket’s acceptance checks. They are not done by this brief pull request.

- A1. A new migration adds nullable unique `app.organization.slug` with check `slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'`. Existing organization rows keep their current `league_id`, name, and approval. `slug` stays null until a later command sets it. The migration does not add `pass_fee_to_family`.
- A2. `app.org_branding` exists with `organization_id`, colour hex fields, `logo_path`, `logo_dark_path`, `mark_path`, `mark_dark_path`, `theme_mode_default` in (`light`, `dark`), `version >= 1`, and `updated_at`. `organization_id` is the primary key and references `app.organization(id)` on delete cascade. Recommended, awaiting approval: those four columns store a storage path, and a CHECK refuses any value that contains `://`.
- A3. Recommended, awaiting approval: the migration does not create `app.org_branding_derived` or `app.platform_staff`.
- A4. `ops.define_role` seeds `team_manager`: team scope, no `needs_mfa` argument. Permissions are `own_teams.read`, `own_team_rosters.read`, `own_team_schedules.read`, and `own_team_chat.participate`. The seed does not grant `own_team_emergency.read`. Recommended, awaiting approval: `invitable = false` and sort order `25`. Display labels wait on the open question.
- A5. RLS is enabled on `app.org_branding`. Application roles have no INSERT, UPDATE, DELETE, or TRUNCATE. `anon` has no usage and no grants. Direct writes still go only through later `app.*` commands (none in BE-1).
- A6. The migration revokes default privileges in schema `public` for objects created by `postgres`, so `anon` and `authenticated` do not receive rights on new tables, sequences, or functions created by that role. `public` still holds no tables.
- A7. pgTAP proves A1–A6, including the persona × table matrix for `app.org_branding`, two organizations, unauthenticated denial, and each current role including Team Mom (`team_manager`). Existing tests pass after the same implementation PR updates the pins in `024_role_invariants.sql`, `039_role_as_data.sql`, and `staff-page.test.ts`, plus the catalog table list.
- A8. API integration tests prove existing org routes still succeed for allowed callers, still hide the other tenant and unknown resources as 404 `not_found`, still refuse unauthenticated callers, and do not start returning `slug` or branding. If the owner approves not-invitable, `GET /v1/roles` includes `team_manager` with `invitable: false`. BE-1 adds no 403 `forbidden` path.
- A9. `scripts/verify` (full lane, one full run after review) is green. Hosted databases stay unchanged until the owner applies the merged migration.

## Out of scope

See Non-goals. Also out of scope: changing `app.start_club`, `ops.create_org`, or `app.add_league_club` to require a slug; backfilling slugs; granting `authenticated` SELECT on `slug` or `app.org_branding`; a public SELECT policy on branding (the later branding ticket uses a security-definer read); FORCE ROW LEVEL SECURITY; creating a Storage bucket in this ticket (the branding ticket that first writes a file creates the bucket and stores the path); adding `forbidden` to `packages/contracts` (the first ticket that returns 403 adds it).

## What changes

This brief pull request adds only this file.

The later implementation pull request, after approval:

- **Data:** one new migration after `101_terms_acceptance` (next number `102`, timestamp after `20261225000101`). Columns, constraints, indexes, RLS, grants, and revokes are in the Plan.
- **API:** none.
- **Screens:** none that invite or theme a club. If the owner approves not-invitable, `GET /v1/roles` returns the new role row with `invitable: false`, so the invite screen does not offer it until a later change sets `invitable` true.
- **Tests:** new pgTAP and API files, plus updates in the same implementation PR to `010_catalog_guards.sql` (table list), `024_role_invariants.sql` (role count and `team_manager` seed), `039_role_as_data.sql` (role already seeded), and `apps/api/test/integration/staff-page.test.ts` (roles list includes `team_manager`; invitable flag and sort order follow the approved answers).
- **Docs:** none required for the brief. An ADR is not required: tenancy, API-only access, and roles-as-data stay as ADR 0001, 0002, and 0015.

## Constitution principles

Names below are from `docs/rules.md` v2.1.0.

| Id | Name | How this change touches it |
| :--- | :--- | :--- |
| I | Tenant Isolation | New org-scoped branding table; RLS; matrix; two-org denial. |
| II | Data Minimization and the Sensitivity Split | New fields need purpose and sensitivity. Branding paths and slugs are club display data, not children’s data. Team Mom is not given `own_team_emergency.read`. |
| IV | Append-Only Audit | Seeding `team_manager` goes through `ops.define_role`, which writes `role.changed`. Organization updates already require an audit entry (`organization_require_audit`). BE-1 writes no branding command. A later platform-staff grant or revoke is a role change and must write an audit entry. |
| XII | Background Checks Stored as Status Only | BE-1 stores no background-check report, status, or provider reference. |

Fee pass-through is not stored here. It arrives with a later checkout brief as a club option that stays disabled until a legal sign-off on the surcharge question clears; that brief will update spec 013 FR-001.

## Plan

**Approach.** One forward-only migration. Follow current repo conventions (ADR 0001, 0002, 0015): RLS on without FORCE, no DML grants, policies and later commands call existing permission helpers (`authz.my_org_ids_with`, `authz.my_admin_area_org_ids`, `app.require_permission`), never role keys. Do not add `authz.is_org_admin`, `authz.is_org_admin_mfa`, or any other `_mfa` helper. Keep `app.org_branding` closed to `authenticated` until the branding ticket adds column-limited definer reads, matching fee tables in migration 77 (“RLS on, no policy, no grant”). The Hono API still runs as `authenticated` under RLS.

**API errors.** Cross-tenant access and any resource the caller must not learn exists stay 404 `not_found`. That is today’s API (`packages/contracts` maps `not_found` to 404; there is no `forbidden` code yet). 403 `forbidden` is added to `packages/contracts` by the first ticket that returns it, not by BE-1. That code is only for same-tenant role denials that have a UI permission-denied state: Org Admin on Family Profile, non-admins on Settings, and League Admin during the pilot. Those three cases are not BE-1 routes. A caller from another club, or a guessed id, still gets 404 `not_found`.

**What this plan chooses not to build.** No backfill of slugs. No default branding rows. No `pass_fee_to_family`. Recommended, awaiting approval: no `app.org_branding_derived` and no `app.platform_staff` in this migration. No new commands. No change to organization SELECT grants (`authenticated` still reads only `id, league_id, name, created_at, updated_at` on `app.organization`, from migration 99). No change to `league_id`. No `supabase_admin` statement in the migration.

### Migration outline

Recommended file name (implementation PR): `supabase/migrations/20270102000102_102_org_foundation.sql`. Exact timestamp is chosen when the implementation branch is cut; the number must be the next unused migration on `main`.

#### 1. `app.organization.slug`

```sql
alter table app.organization
  add column slug text unique
    check (slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$');
```

- Unique allows many nulls, so existing clubs need no slug on day one.
- Do not add `slug` to the `authenticated` column grant.
- Do not UPDATE existing organization rows. A bulk slug backfill would fire `organization_require_audit` and change existing data.
- `league_id` is not altered.
- Existing index `organization_by_league` on `league_id` stays. Unique `slug` creates its own index.

**Impact on existing data.** Catalog-only ADD COLUMN. Rows keep current values. Readers that list named columns see no new fields.

**Impact on create-org commands.** `ops.create_org`, `app.start_club`, and `app.add_league_club` insert named columns and keep working with `slug` null.

#### 2. `app.org_branding`

```sql
create table app.org_branding (
  organization_id      uuid primary key references app.organization (id) on delete cascade,
  brand_primary_hex    text not null default '#0069FD' check (brand_primary_hex ~ '^#[0-9A-Fa-f]{6}$'),
  brand_secondary_hex  text not null default '#0084FF' check (brand_secondary_hex ~ '^#[0-9A-Fa-f]{6}$'),
  logo_path            text check (logo_path is null or position('://' in logo_path) = 0),
  logo_dark_path       text check (logo_dark_path is null or position('://' in logo_dark_path) = 0),
  mark_path            text check (mark_path is null or position('://' in mark_path) = 0),
  mark_dark_path       text check (mark_dark_path is null or position('://' in mark_dark_path) = 0),
  theme_mode_default   text not null default 'light' check (theme_mode_default in ('light', 'dark')),
  version              integer not null default 1 check (version >= 1),
  updated_at           timestamptz not null default now()
);
```

Purpose: stored club colours, logo/mark storage paths, and default theme mode. Sensitivity: ordinary club display data. Paths must not be written to logs.

Recommended, awaiting approval: a path is a key in our own storage, for example `orgs/{organization_id}/logo-light`. Each path column has a CHECK that refuses a value containing `://`. The ticket that first uploads a file creates the bucket and writes the path. BE-1 creates no bucket and inserts no branding rows. Later branding responses keep the existing contract keys `logo_url`, `logo_dark_url`, `mark_url`, and `mark_dark_url`; those values are resolved from the stored paths. This brief does not rename those keys.

#### 3. Tables recommended to wait for the ticket that first uses them

Awaiting approval.

**`app.org_branding_derived`.** BE-1 has no reader or writer for a derived-theme cache. The branding ticket that first computes or returns derived themes creates this table.

**`app.platform_staff`.** BE-1 has no reader, writer, or row for platform staff. A later post-pilot ticket creates the table. For the pilot, `isPlatformOwner` is always false. That later design must:

- Keep a grant history, not one row per adult with a single `revoked_at`. A second grant after a revoke must be a new history row (or an equivalent append-only grant record), so the earlier grant and revoke stay readable.
- Write an `audit.entry` on every grant and every revoke (rule IV: a role change).
- Enable RLS, grant no direct client access, and add no owner email columns in the first platform-staff table unless that later ticket’s approved brief says so.

#### 4. RLS, grants, revokes

```sql
alter table app.org_branding enable row level security;

revoke all on app.org_branding
  from public, anon, authenticated, service_role, api_service;
```

- Enable RLS only. Do not `FORCE ROW LEVEL SECURITY`.
- No SELECT policy in BE-1. With RLS on and no policy, `authenticated` sees no rows even if a grant were added by mistake.
- No INSERT/UPDATE/DELETE grants.
- Principle I still requires `app.org_branding` on the persona × table matrix in the implementation feature.

The later branding ticket adds a security-definer read for public branding fields, and definer reads for admin branding. Those functions, not table policies, become the read path (ADR 0015). BE-1 adds no public SELECT policy. If a later ticket adds an admin SELECT policy, it must use existing helpers such as `organization_id in (select authz.my_org_ids_with('<permission>'))`, never `authz.is_org_admin` or a role key, and must grant only named columns.

`app.organization` policy `organization_select` stays: `id in (select authz.my_admin_area_org_ids())`. `slug` remains ungranted.

#### 5. Seed `team_manager`

The role key is `team_manager`. The display name is an open question. Current `ops.define_role` signature (migration 82) is `(p_key, p_label, p_plural_label, p_description, p_scope, p_invitable, p_head_label, p_assistant_label, p_sort_order, p_permissions)`. Do not pass `needs_mfa`. Recommended call, with labels filled in after the owner answers:

```sql
select ops.define_role(
  'team_manager',
  '<label>',
  '<plural label>',
  'Helps run the teams to which this adult is assigned.',
  'team',
  false,
  null,
  null,
  25::smallint,
  array[
    'own_teams.read',
    'own_team_rosters.read',
    'own_team_schedules.read',
    'own_team_chat.participate'
  ]::app.permission_key[]
);
```

- `own_team_emergency.read` is not granted. Migration 92 describes that key as health note, emergency contacts and guardians’ phone numbers. This role does not receive medical information.
- Recommended, awaiting approval: `invitable = false`, so the staff invite screen does not offer this role on the day the migration is applied. A later change sets `invitable` true when invites should start.
- Recommended, awaiting approval: sort order `25` sits between `coach` (20) and `league_admin` (30). `30` is already used.
- Coach head-only keys (`own_team_practices.manage`, `own_team_chat.moderate`) stay off `team_manager`.
- `ops.define_role` writes one `role.changed` audit entry (rule IV).
- Seeding the role does not invite anyone.

The same implementation PR updates the pins that assume `team_manager` is absent:

- `supabase/tests/database/024_role_invariants.sql`: role count becomes 6; assert the seeded `team_manager` row, the approved invitable flag, sort order, labels, and the permission set without `own_team_emergency.read`.
- `supabase/tests/database/039_role_as_data.sql`: stop treating first `ops.define_role('team_manager', …)` as creating a missing role; keep the “roles are data” checks against the seeded row, or redefine only inside a rolled-back block.
- `apps/api/test/integration/staff-page.test.ts`: `GET /v1/roles` includes `team_manager` with the approved invitable flag, labels, and sort order.

#### 6. Default privileges on schema `public`

The migration changes default privileges only for role `postgres`, which owns the application tables and runs migrations:

```sql
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated, service_role;
```

`postgres` cannot change default privileges for `supabase_admin`. The migration must not include a `supabase_admin` block. If a hosted role can change those defaults, the owner may run that one-off after merge. If nobody can run it, the gap is accepted: this change puts no object in `public`, and the catalog guard in `010_catalog_guards.sql` fails the build if any table or view lands in `public`.

Do not put application tables in `public`. Catalog guard already asserts `public` holds no tables or views.

Whether to also revoke `USAGE` on schema `public` from `anon` and `authenticated` is an open question. ADR 0001 says those roles have no grants in `public`.

#### 7. Reversibility

Repo migrations are forward-only. A reverse is a later migration, not an edit of `102`:

- Drop `app.org_branding`.
- Drop `slug` only if no later ticket has stored values that must be kept.
- `ops.retire_role('team_manager')` if no membership or invite references it; otherwise leave the row.
- Restoring `public` default privileges for `postgres` is a later owner decision, not part of this change.

Dropping `app.org_branding` is safe only while it holds no club-chosen colours or paths. After the branding ticket writes rows, reverse needs a data-keeping plan.

#### 8. Impact on API-only database access (ADR 0001 and 0015)

- The app still never calls PostgREST. Local verify still starts Postgres without PostgREST.
- The API still connects as `api_service`, switches to `authenticated`, and relies on RLS.
- Writes remain command functions. BE-1 adds no command, so there is still no write path to `app.org_branding`.
- `anon` still has no USAGE on `app`, `authz`, or `audit`.
- Closing `app.org_branding` (no grant, no policy) means a client role still reads no branding rows from that table.
- The migration’s `postgres` default-privilege revoke applies to objects that role later creates in `public`.

### How each touched rule is kept

- **I.** RLS on `app.org_branding`; matrix rows; two orgs in fixtures; no implicit league-wide read.
- **II.** Purpose and sensitivity stated above. No new children’s fields. Team Mom is not given emergency or health reads. Branding is not stored on `child` or health tables.
- **IV.** Role seed is audited by `ops.define_role`. Organization audit trigger is not fired, because organization rows are not updated. A later platform-staff grant or revoke writes `audit.entry`. Application roles still cannot change audit rows.
- **XII.** No background-check columns or files.
- **VIII.** No fee column and no card field.

### Tests first

A separate agent writes these before any migration or API change. Tests assert behaviour. They use at least two organizations (Chargers and Mustangs, or the 002 world). They cover positive access, cross-tenant denial, unauthenticated denial, and each role.

**Roles / personas to cover**

Database: `anon`; auth user with no profile; signed-in adult with no membership; guardian; coach; Team Mom (`team_manager`) on one team in org A; registrar; treasurer; league admin; org admin of org A; org admin of org B; removed admin; revoked session; `api_service`; `service_role`.

API: same people through real local sessions, plus a request with no `Authorization` header.

**pgTAP (implementation PR)**

1. Catalog: `app.org_branding` exists; `app.org_branding_derived` and `app.platform_staff` do not; `public` still empty; RLS on; no DML grants; `app.org_branding` listed in `010_catalog_guards.sql` and `tests.matrix`.
2. Columns and constraints: slug regex rejects `A`, `-ab`, `ab-`, and 1-character values; accepts `oakridge-youth`; unique slug; two null slugs allowed; `pass_fee_to_family` is absent; branding hex checks; `theme_mode_default` check; branding cascade on org delete; each logo and mark path accepts `orgs/{id}/logo-light` and refuses a value containing `://`.
3. Matrix: every persona × `app.org_branding` × SELECT/INSERT/UPDATE/DELETE. SELECT expected count 0 for every persona while the table stays closed. Writes `42501`.
4. Cross-tenant: org A admin cannot read org B branding even if a later grant is added; keep a named check that queries the other org’s `organization_id`.
5. Unauthenticated: `anon` cannot SELECT `app.org_branding` or `slug` (`42501`).
6. Each role: coach, registrar, treasurer, league admin, guardian, Team Mom, and org admin of the other club all see 0 branding rows.
7. `team_manager` seed: role row, scope `team`, permissions without `own_team_emergency.read`, plus the approved invitable flag, sort order, and labels. Same implementation PR updates `024_role_invariants.sql`, `039_role_as_data.sql`, and any other pin that counts live roles.
8. Organization create paths still insert with null slug.
9. Default privileges: after the migration, `pg_default_acl` for `public` grants `anon` and `authenticated` nothing on tables, sequences, or functions for `postgres`. A probe `create table public.be1_priv_probe` as `postgres`, then `has_table_privilege('anon', …)` and `authenticated`, both false; drop the probe in the same test transaction. Do not assert `supabase_admin` default privileges in this test.
10. Existing isolation files still pass (`030`, `031`, org/staff/fee isolation).

**API (implementation PR)**

No new routes. Tag files with `// areas:` on line 1.

1. Positive: org A admin `GET /v1/admin/orgs` and `GET /v1/admin/orgs/:orgId` still 200 with the current body shape (id, name, league). Response JSON has no `slug`, `passFeeToFamily`, or `branding`.
2. Cross-tenant and unknown resources: org A admin on org B’s admin routes still 404 `not_found`. A guessed org id is also 404 `not_found`. Coach, guardian, Team Mom, registrar, treasurer, and league admin still get the current denial on those routes (today 404 `not_found` where the repo hides existence).
3. Unauthenticated: those routes still 401.
4. Each role: coach `GET /v1/me` / teams still works; parent family routes still work; `GET /v1/roles` includes `team_manager` with the approved invitable flag after the pin update.
5. Public branding by slug is still 404 (that route belongs to the later branding ticket).
6. Direct SQL as `authenticated` still cannot read `app.org_branding`.
7. BE-1 does not add 403 `forbidden` to `packages/contracts`. The first ticket that returns it adds the code, and only for same-tenant UI denials: Org Admin on Family Profile, non-admins on Settings, League Admin in the pilot. Cross-tenant on those later routes stays 404 `not_found`.
8. If the owner approves not-invitable, an admin invite for `team_manager` is refused while `invitable` is false.

### Security-review checklist

The implementation security review checks:

- `app.org_branding` has RLS; it is not exempt “because only the API writes it.”
- No policy or function names a role key (ADR 0015). No new `authz.is_org_admin` or `_mfa` helper.
- Cross-tenant and unknowable-resource API answers stay 404 `not_found`. 403 `forbidden` is not introduced by BE-1; the first ticket that returns it adds the contract code.
- No DML grant to `anon`, `authenticated`, `service_role`, or `api_service`.
- Public branding is not readable in BE-1 and has no public SELECT policy; the later security-definer read must return only the public branding fields.
- If path storage is approved, logo and mark values are storage paths, and the CHECK refuses `://`.
- `team_manager` does not hold `own_team_emergency.read`. Invitable and sort order follow the owner’s answer.
- `slug` is not an authorization check. Knowing a slug grants no membership.
- Column grants on `app.organization` stay minimal.
- The migration revokes `public` default privileges for objects created by `postgres`. A `supabase_admin` change is not in the migration. If nobody can run it, the accepted remainder is covered by the catalog guard that `public` holds no tables or views.
- No `service_role` SQL path added. API still `NOBYPASSRLS`.
- No secrets or owner emails in the migration.
- Logs and errors still omit personal data; branding paths stay out of logs when the branding ticket arrives.
- Principle XII: no background-check report fields.
- Principle VIII: no fee pass-through column and no card field.
- Cross-tenant and unauthenticated tests exist and failed before the migration (tests-first).

### `scripts/verify` plan

- After each implementation edit: `scripts/verify --fast` on the touched files.
- During the build: `scripts/verify --quick`. pgTAP runs only if the local stack is already up.
- Full lane, once, after tests-first, build, code review, and security review: `scripts/verify` (the full check). That is the only green. Report which tier ran.
- `VERIFY_E2E=0` is not a pass. `--all` is for release, not this ticket.
- This brief-only pull request changes documentation under `specs/`. The brief-required and card-named checks treat a docs/specs-only diff as exempt. Do not run a full database verify for the brief itself.

### Rollout

1. Owner approves this brief (this pull request). No merge of application code.
2. Implementation branch writes tests first, then the migration. Nothing is applied to a hosted database from a laptop or from this agent.
3. Owner reviews and merges the implementation pull request.
4. Owner applies the new migration to the hosted database used for staging, then verifies `slug`, `app.org_branding`, `team_manager` (approved invitable flag, sort order, labels, no emergency read), and `postgres` default privileges on `public`.
5. If a hosted role can change `supabase_admin` default privileges, the owner runs that one-off. If nobody can, the gap is accepted because the catalog guard fails if anything lands in `public`.
6. Production apply waits until a production project is identified and the owner chooses to apply.
7. The branding and workspace tickets start only after BE-1 is merged.

This agent does not access any remote database.

## Open questions

Only the owner can settle these. Recommended answers are marked.

1. **Slug nullability.** Recommended: nullable unique, no backfill in BE-1. Alternative: generate slugs for every existing club in the migration (changes existing data, needs audit entries, can collide).
2. **Default branding rows.** Recommended: do not insert them in BE-1; the branding ticket creates a row on first read or admin save. Alternative: insert default rows for every existing org now.
3. **Closed branding table vs admin SELECT in BE-1.** Recommended: RLS on, no policy, no grant, until the branding ticket. Alternative: admin SELECT through `season_setup.read` now. Public branding stays a later security-definer read; BE-1 adds no public SELECT policy.
4. **Revoke `USAGE` on schema `public`?** Recommended: yes, for `anon` and `authenticated`, to match ADR 0001.
5. **`team_manager` not invitable?** Awaiting approval. Recommended: seed `invitable = false` until invites should start.
6. **`team_manager` sort order?** Awaiting approval. Recommended: 25, between `coach` (20) and `league_admin` (30).
7. **Defer `app.org_branding_derived` and `app.platform_staff`?** Awaiting approval. Recommended: create each with the ticket that first uses it. For the pilot, `isPlatformOwner` is always false.
8. **Logo and mark storage?** Awaiting approval. Recommended: store paths, with a CHECK that refuses `://`.
9. **Role display name?** Awaiting approval. What should people see for `team_manager`: `Team manager` / `Team managers`, or `Team Mom` / `Team Moms`? Existing app and database tests use `Team manager`.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written for BE-1. No application code, no migration, no tests in this pull request.
- [x] Renumbered to `specs/136-org-foundation` for card #36.
- [x] First review notes written into the brief as recommendations: `pass_fee_to_family` left out; `team_manager` without `own_team_emergency.read`; public wording cleaned.
- [x] Second review notes written in: first-round items listed as awaiting approval; role name reopened; `supabase_admin` gap accepted if nobody can run that step; path CHECK added; contact-fallback section removed.
- [x] Brief states the BE-1 rules in plain words. Fee pass-through stays out of this spec. For the pilot, `isPlatformOwner` is always false.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation migration and catalog/role-pin updates (`024_role_invariants.sql`, `039_role_as_data.sql`, `staff-page.test.ts`)
- [ ] Security review
- [ ] Full `scripts/verify`
- [ ] Owner merges, then owner applies the migration. The `supabase_admin` one-off runs only if a hosted role can do it.

### Changed after approval

None yet.

### Deferred

- Branding ticket: derived theme cache, public branding route, admin branding PATCH, storage bucket and path writes
- Workspace list ticket
- Platform-staff table, grant history, and audit, with a later post-pilot ticket
- `supabase_admin` default privileges on `public`, only if a hosted role can change them; otherwise the catalog guard covers the remainder
- Fee pass-through, with the later checkout brief
