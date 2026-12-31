# 136 — Org foundation: slug, branding, team_manager role, and public-schema default privileges

**Lane:** full — who can read whose data (new tables and RLS), a migration that adds a column on `app.organization`, and grants/revokes (rules I, II, IV, XII)

**Ticket:** BE-1. The implementation lands the migration, catalog and role-pin updates, and tests. Hosted databases stay unchanged until the owner applies the merged migration.

**Approval:** decided. See **Decided**.

**Card:** #36. Spec folder `specs/136-org-foundation`.

**Decided answers:** `team_manager` is not invitable; sort order 25; `app.org_branding_derived` and `app.platform_staff` wait; logo and mark are stored as paths. The role label is `Team Manager` (key `team_manager`).

## What and why

Later work needs a club slug, stored club branding, and a Team Manager role row before a join link, workspace switcher, or staff invite for Team Manager can land. Today `app.organization` has no `slug`, `app.org_branding` does not exist, and `team_manager` is not a seeded role (`024_role_invariants.sql` counts five roles; `039_role_as_data.sql` defines `team_manager` only inside that test).

This change is the database foundation only. It does not add HTTP routes, compute themes, store fee pass-through, create unused tables, or invite anyone as Team Manager.

## Goal

After the implementation is merged and the owner applies the migration:

- Every club can hold a unique URL slug. The column is nullable; BE-1 does not backfill.
- Each club can have one branding row. Logo and mark are stored as paths in our own storage. BE-1 inserts no default branding rows.
- The `team_manager` role exists as data, with label `Team Manager`, and does not hold `own_team_emergency.read`. It is not invitable, sort order 25.
- The migration revokes default privileges in schema `public` for objects created by `postgres`, and revokes USAGE on schema `public` from `anon` and `authenticated`.
- Existing pgTAP and API behaviour still hold, after the catalog and role-count tests that pin today’s schema are updated in that same implementation change.

## Non-goals

- `app.organization.league_id`: already nullable since `supabase/migrations/20261204000057_57_standalone_orgs.sql`. Leave it unchanged.
- Fee pass-through. It arrives with a later checkout brief as a club option that stays disabled until a legal sign-off on the surcharge question clears; that brief will update spec 013 FR-001.
- HTTP: public branding, admin branding PATCH, branding asset upload, workspace list. Those belong to later tickets.
- Computing derived themes. Do not create `app.org_branding_derived` here; the ticket that first reads or writes it creates it.
- Creating `app.platform_staff`. A later post-pilot ticket creates it. For the pilot, `isPlatformOwner` is always false. The grant-history and audit rules for that later table are written below so they are not lost.
- Owner allow-list columns, owner sessions, or seeding owner accounts.
- Disabling League Admin.
- Changing the treasurer role.
- Adding indexes on tables this change does not touch.
- Applying anything to a hosted database. The owner applies migrations after merge.
- Changing `supabase_admin` default privileges inside the migration. `postgres` cannot do that. If no hosted role can run that step, the remaining gap is accepted: this change puts nothing in `public`, and the catalog guard fails if any table or view lands there.

## Done when

These are the implementation ticket’s acceptance checks.

- A1. A new migration adds nullable unique `app.organization.slug` with check `slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'`. Existing organization rows keep their current `league_id`, name, and approval. `slug` stays null until a later command sets it. The migration does not add `pass_fee_to_family`. Spec 168 owns the slug backfill.
- A2. `app.org_branding` exists with `organization_id`, colour hex fields, `logo_path`, `logo_dark_path`, `mark_path`, `mark_dark_path`, `theme_mode_default` in (`light`, `dark`), `version >= 1`, and `updated_at`. `organization_id` is the primary key and references `app.organization(id)` on delete cascade. Those four columns store a storage path, and a CHECK refuses any value that contains `://`.
- A3. The migration does not create `app.org_branding_derived` or `app.platform_staff`.
- A4. `ops.define_role` seeds `team_manager` with label `Team Manager` and plural label `Team Managers`: team scope, no `needs_mfa` argument. Permissions are `own_teams.read`, `own_team_rosters.read`, `own_team_schedules.read`, and `own_team_chat.participate`. The seed does not grant `own_team_emergency.read`. `invitable = false` and sort order `25`.
- A5. RLS is enabled on `app.org_branding`. No policy. No grant. Application roles have no INSERT, UPDATE, DELETE, or TRUNCATE. `anon` has no usage and no grants. Direct writes still go only through later `app.*` commands (none in BE-1).
- A6. The migration revokes default privileges in schema `public` for objects created by `postgres`, so `anon` and `authenticated` do not receive rights on new tables, sequences, or functions created by that role. It also revokes USAGE on schema `public` from `anon` and `authenticated`. `public` still holds no tables.
- A7. pgTAP proves A1–A6, including the persona × table matrix for `app.org_branding`, two organizations, unauthenticated denial, and each current role including Team Manager (`team_manager`). Closed-table SELECT follows the fee-table matrix: `hidden` for session personas; `42501` for anon, service_role, sm_operator and api_service. Existing tests pass after the same implementation PR updates the pins in `024_role_invariants.sql`, `039_role_as_data.sql`, and `staff-page.test.ts`, plus the catalog table list.
- A8. API integration tests prove existing org routes still succeed for allowed callers, still hide the other tenant and unknown resources as 404 `not_found`, still refuse unauthenticated callers, and do not start returning `slug` or branding. Registrar and treasurer keep today’s 200 on `GET /v1/admin/orgs/:orgId`; another club is 404. `GET /v1/roles` includes `team_manager` with `invitable: false`. BE-1 adds no 403 `forbidden` path.
- A9. `scripts/verify` (full lane, one full run after review) is green. Hosted databases stay unchanged until the owner applies the merged migration.

## Out of scope

See Non-goals. Also out of scope: changing `app.start_club`, `ops.create_org`, or `app.add_league_club` to require a slug; backfilling slugs; granting `authenticated` SELECT on `slug` or `app.org_branding`; a public SELECT policy on branding (the later branding ticket uses a security-definer read); FORCE ROW LEVEL SECURITY; creating a Storage bucket in this ticket (the branding ticket that first writes a file creates the bucket and stores the path); adding `forbidden` to `packages/contracts` (the first ticket that returns 403 adds it).

## What changes

The implementation change:

- **Data:** one new migration after `106_team_event_answers` on main (next unused number `107` at build time, timestamp after `20261230000106`). Columns, constraints, indexes, RLS, grants, and revokes are in the Plan.
- **API:** none. Existing org and roles routes pick up the seeded role from data.
- **Screens:** none that invite or theme a club. `GET /v1/roles` returns the new role row with `invitable: false`, so the invite screen does not offer it until a later change sets `invitable` true.
- **Tests:** new pgTAP and API files, plus updates in the same implementation PR to `010_catalog_guards.sql` (table list), `024_role_invariants.sql` (role count and `team_manager` seed), `039_role_as_data.sql` (role already seeded), and `apps/api/test/integration/staff-page.test.ts` (roles list includes `team_manager`; invitable flag and sort order follow the decided answers).
- **Docs:** this brief’s Decided section. An ADR is not required: tenancy, API-only access, and roles-as-data stay as ADR 0001, 0002, and 0015.

## Constitution principles

Names below are from `docs/rules.md` v2.1.0.

| Id | Name | How this change touches it |
| :--- | :--- | :--- |
| I | Tenant Isolation | New org-scoped branding table; RLS; matrix; two-org denial. |
| II | Data Minimization and the Sensitivity Split | New fields need purpose and sensitivity. Branding paths and slugs are club display data, not children’s data. Team Manager is not given `own_team_emergency.read`. |
| IV | Append-Only Audit | Seeding `team_manager` goes through `ops.define_role`. A first define writes the existing `role.defined` action; a later change writes `role.changed`. Organization updates already require an audit entry (`organization_require_audit`). BE-1 writes no branding command. A later platform-staff grant or revoke is a role change and must write an audit entry. |
| XII | Background Checks Stored as Status Only | BE-1 stores no background-check report, status, or provider reference. |

Fee pass-through is not stored here. It arrives with a later checkout brief as a club option that stays disabled until a legal sign-off on the surcharge question clears; that brief will update spec 013 FR-001.

## Plan

**Approach.** One forward-only migration. Follow current repo conventions (ADR 0001, 0002, 0015): RLS on without FORCE, no DML grants, policies and later commands call existing permission helpers (`authz.my_org_ids_with`, `authz.my_admin_area_org_ids`, `app.require_permission`), never role keys. Do not add `authz.is_org_admin`, `authz.is_org_admin_mfa`, or any other `_mfa` helper. Keep `app.org_branding` closed to `authenticated` until the branding ticket adds column-limited definer reads, matching fee tables in migration 77 (“RLS on, no policy, no grant”). The Hono API still runs as `authenticated` under RLS.

**API errors.** Cross-tenant access and any resource the caller must not learn exists stay 404 `not_found`. That is today’s API (`packages/contracts` maps `not_found` to 404; there is no `forbidden` code yet). 403 `forbidden` is added to `packages/contracts` by the first ticket that returns it, not by BE-1. That code is only for same-tenant role denials that have a UI permission-denied state: Org Admin on Family Profile, non-admins on Settings, and League Admin during the pilot. Those three cases are not BE-1 routes. A caller from another club, or a guessed id, still gets 404 `not_found`.

**What this plan chooses not to build.** No backfill of slugs. No default branding rows. No `pass_fee_to_family`. No `app.org_branding_derived` and no `app.platform_staff` in this migration. No new commands. No change to organization SELECT grants (`authenticated` still reads only `id, league_id, name, created_at, updated_at` on `app.organization`, from migration 99). No change to `league_id`. No `supabase_admin` statement in the migration.

### Migration outline

File name: `supabase/migrations/20261231000107_107_org_foundation.sql`. The number is the next unused migration at build time (`107` after `106_team_event_answers` on main).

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
- Existing index `organization_by_league` on `league_id` stays. Unique `slug` creates its own index. Many null slugs stay allowed.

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

A path is a key in our own storage, for example `orgs/{organization_id}/logo-light`. Each path column has a CHECK that refuses a value containing `://`. The ticket that first uploads a file creates the bucket and writes the path. BE-1 creates no bucket and inserts no branding rows. Later branding responses keep the existing contract keys `logo_url`, `logo_dark_url`, `mark_url`, and `mark_dark_url`; those values are resolved from the stored paths. This brief does not rename those keys.

#### 3. Tables that wait for the ticket that first uses them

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

The role key is `team_manager`. The label is `Team Manager` and the plural label is `Team Managers`. Current `ops.define_role` signature (migration 82) is `(p_key, p_label, p_plural_label, p_description, p_scope, p_invitable, p_head_label, p_assistant_label, p_sort_order, p_permissions)`. Do not pass `needs_mfa`. Call:

```sql
select ops.define_role(
  'team_manager',
  'Team Manager',
  'Team Managers',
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
- `invitable = false`, so the staff invite screen does not offer this role on the day the migration is applied. A later change sets `invitable` true when invites should start.
- Sort order `25` sits between `coach` (20) and `league_admin` (30). `30` is already used.
- Coach head-only keys (`own_team_practices.manage`, `own_team_chat.moderate`) stay off `team_manager`.
- `ops.define_role` writes one `role.defined` audit entry on a first seed (rule IV). A later change writes `role.changed`. BE-1 does not add a new audit action.
- Seeding the role does not invite anyone.

The same implementation PR updates the pins that assume `team_manager` is absent:

- `supabase/tests/database/024_role_invariants.sql`: role count becomes 6; assert the seeded `team_manager` row, label `Team Manager`, plural `Team Managers`, the approved invitable flag, sort order, and the permission set without `own_team_emergency.read`.
- `supabase/tests/database/039_role_as_data.sql`: stop treating first `ops.define_role('team_manager', …)` as creating a missing role; keep the “roles are data” checks against the seeded row, or redefine only inside a rolled-back block.
- `apps/api/test/integration/staff-page.test.ts`: `GET /v1/roles` includes `team_manager` with label `Team Manager`, the approved invitable flag, and sort order.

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

The migration also revokes `USAGE` on schema `public` from `anon` and `authenticated`, to match ADR 0001.

#### 7. Reversibility

Repo migrations are forward-only. A reverse is a later migration, not an edit of `107`:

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
- **II.** Purpose and sensitivity stated above. No new children’s fields. Team Manager is not given emergency or health reads. Branding is not stored on `child` or health tables.
- **IV.** Role seed is audited by `ops.define_role`. Organization audit trigger is not fired, because organization rows are not updated. A later platform-staff grant or revoke writes `audit.entry`. Application roles still cannot change audit rows.
- **XII.** No background-check columns or files.
- **VIII.** No fee column and no card field.

### Tests first

A separate agent writes these before any migration or API change. Tests assert behaviour. They use at least two organizations (Chargers and Mustangs, or the 002 world). They cover positive access, cross-tenant denial, unauthenticated denial, and each role.

**Roles / personas to cover**

Database: `anon`; auth user with no profile; signed-in adult with no membership; guardian; coach; Team Manager (`team_manager`) on one team in org A; registrar; treasurer; league admin; org admin of org A; org admin of org B; removed admin; revoked session; `api_service`; `service_role`.

API: same people through real local sessions, plus a request with no `Authorization` header.

**pgTAP (implementation PR)**

1. Catalog: `app.org_branding` exists; `app.org_branding_derived` and `app.platform_staff` do not; `public` still empty; RLS on; no DML grants; `app.org_branding` listed in `010_catalog_guards.sql` and `tests.matrix`.
2. Columns and constraints: slug regex rejects `A`, `-ab`, `ab-`, and 1-character values; accepts `oakridge-youth`; unique slug; two null slugs allowed; `pass_fee_to_family` is absent; branding hex checks; `theme_mode_default` check; branding cascade on org delete; each logo and mark path accepts `orgs/{id}/logo-light` and refuses a value containing `://`.
3. Matrix: every persona × `app.org_branding` × SELECT/INSERT/UPDATE/DELETE. SELECT follows the fee-table convention: `hidden` for session personas; `42501` for anon, service_role, sm_operator and api_service. Writes `42501`. The brief’s earlier “count 0” wording is superseded.
4. Cross-tenant: org A admin cannot read org B branding even if a later grant is added; keep a named check that queries the other org’s `organization_id`.
5. Unauthenticated: `anon` cannot SELECT `app.org_branding` or `slug` (`42501`).
6. Each role: coach, registrar, treasurer, league admin, guardian, Team Manager, and org admin of the other club are refused on `app.org_branding`: SELECT returns no rows to session personas (`hidden`) and `42501` for anon, service_role, sm_operator and api_service, per the matrix (test 3) and Decided item 9; every write is refused with `42501`.
7. `team_manager` seed: role row, scope `team`, label `Team Manager`, permissions without `own_team_emergency.read`, plus the approved invitable flag and sort order. Same implementation PR updates `024_role_invariants.sql`, `039_role_as_data.sql`, and any other pin that counts live roles.
8. Organization create paths still insert with null slug.
9. Default privileges: after the migration, `pg_default_acl` for `public` grants `anon` and `authenticated` nothing on tables, sequences, or functions for `postgres`. A probe `create table public.be1_priv_probe` as `postgres`, then `has_table_privilege('anon', …)` and `authenticated`, both false; drop the probe in the same test transaction. Do not assert `supabase_admin` default privileges in this test.
10. Existing isolation files still pass (`030`, `031`, org/staff/fee isolation).

**API (implementation PR)**

No new routes. Tag files with `// areas:` on line 1.

1. Positive: org A admin `GET /v1/admin/orgs` and `GET /v1/admin/orgs/:orgId` still 200 with the current body shape (id, name, league). Response JSON has no `slug`, `passFeeToFamily`, or `branding`.
2. Cross-tenant and unknown resources: org A admin on org B’s admin routes still 404 `not_found`. A guessed org id is also 404 `not_found`. Coach, guardian, Team Manager and league admin still get 404 `not_found`. Registrar and treasurer keep today’s 200 on their own club’s `GET /v1/admin/orgs/:orgId`; another club is 404.
3. Unauthenticated: those routes still 401.
4. Each role: coach `GET /v1/me` / teams still works; parent family routes still work; `GET /v1/roles` includes `team_manager` with the approved invitable flag after the pin update.
5. Public branding by slug is still 404 (that route belongs to the later branding ticket).
6. Direct SQL as `authenticated` still cannot read `app.org_branding`.
7. BE-1 does not add 403 `forbidden` to `packages/contracts`. The first ticket that returns it adds the code, and only for same-tenant UI denials: Org Admin on Family Profile, non-admins on Settings, League Admin in the pilot. Cross-tenant on those later routes stays 404 `not_found`.
8. An admin invite for `team_manager` is refused while `invitable` is false.

### Security-review checklist

The implementation security review checks:

- `app.org_branding` has RLS; it is not exempt “because only the API writes it.”
- No policy or function names a role key (ADR 0015). No new `authz.is_org_admin` or `_mfa` helper.
- Cross-tenant and unknowable-resource API answers stay 404 `not_found`. 403 `forbidden` is not introduced by BE-1; the first ticket that returns it adds the contract code.
- No DML grant to `anon`, `authenticated`, `service_role`, or `api_service`.
- Public branding is not readable in BE-1 and has no public SELECT policy; the later security-definer read must return only the public branding fields.
- Logo and mark values are storage paths, and the CHECK refuses `://`.
- `team_manager` does not hold `own_team_emergency.read`. Invitable is false and sort order is 25.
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

- This is the implementation pull request: migration `107`, the tests-first pgTAP and API tests, and the Decided edits to this brief.
- During the build: `scripts/verify --fast` on touched files and `scripts/verify --quick`.
- Full lane, once, after tests-first, build, code review, and security review: `scripts/verify` (the full check). That is the only green. The pull request reports which stages ran and their counts.
- `VERIFY_E2E=0` is not a pass. Stages that cannot run on a Linux build host (phone e2e) are listed in the pull request for CI and the CTO's Mac. `--all` is for release, not this ticket.

### Rollout

1. The brief was approved on brief pull request #40. This pull request carries the build.
2. Implementation branch wrote tests first, then the migration. Nothing is applied to a hosted database from a laptop or from this agent.
3. Owner reviews and merges the implementation pull request.
4. Owner applies the new migration to the hosted database used for staging, then verifies `slug`, `app.org_branding`, `team_manager` (label `Team Manager`, approved invitable flag, sort order, no emergency read), and `postgres` default privileges on `public`.
5. If a hosted role can change `supabase_admin` default privileges, the owner runs that one-off. If nobody can, the gap is accepted because the catalog guard fails if anything lands in `public`.
6. Production apply waits until a production project is identified and the owner chooses to apply.
7. The branding and workspace tickets start only after BE-1 is merged.

This agent does not access any remote database.

## Decided

Product owner, 2026-12-29 (via business manager), and CTO, #71 review (slugs):

1. **Slug.** Nullable and unique. No backfill in BE-1. Spec 168 owns the backfill.
2. **Default branding rows.** None. The branding ticket creates a row on first read or admin save.
3. **Closed branding table.** `app.org_branding` has RLS on, no policy, and no grant, until the branding ticket. Public branding stays a later security-definer read.
4. **USAGE on schema `public`.** Revoke it from `anon` and `authenticated`, and revoke the matching default privileges for objects created by `postgres`.
5. **`team_manager` invitable.** Seed `invitable = false` until invites should start.
6. **`team_manager` sort order.** 25, between `coach` (20) and `league_admin` (30).
7. **`app.org_branding_derived` and `app.platform_staff`.** Do not create them here. Each waits for the ticket that first uses it. For the pilot, `isPlatformOwner` is always false.
8. **Logo and mark storage.** Store paths. A CHECK refuses any value that contains `://`.

Backend owner, implementation answers:

9. **Closed-table SELECT.** Follow the fee-table matrix: `hidden` for session personas; `42501` for anon, service_role, sm_operator and api_service. The earlier “count 0” wording is superseded.
10. **Audit action for seeding `team_manager`.** `ops.define_role` already writes `role.defined` on a first define and `role.changed` on a later change. BE-1 does not add a new audit key. The seed is a first define, so the pin asserts `role.defined`.
11. **Migration number.** Next unused number at build time: `107` (`20261231000107_107_org_foundation.sql`). The earlier “102” and “105” mentions in this brief were stale relative to main.
12. **Registrar and treasurer on org detail.** Today’s 200 on `GET /v1/admin/orgs/:orgId` stays. Another club is 404.
13. **039 redefine.** The in-file `ops.define_role` that makes `team_manager` invitable is rolled back with that test file.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written for BE-1. No application code, no migration, no tests in this pull request.
- [x] Renumbered to `specs/136-org-foundation` for card #36.
- [x] First review notes written into the brief as recommendations: `pass_fee_to_family` left out; `team_manager` without `own_team_emergency.read`; public wording cleaned.
- [x] Second review notes written in: first-round items listed as awaiting approval; role label set to `Team Manager`; `supabase_admin` gap accepted if nobody can run that step; path CHECK added; contact-fallback section removed.
- [x] Brief states the BE-1 rules in plain words. Fee pass-through stays out of this spec. For the pilot, `isPlatformOwner` is always false.
- [x] Owner approval: product owner, 2026-12-29 (via business manager); CTO, #71 review (slugs); backend owner answers on the test agent’s open points
- [x] Tests first, by a separate agent, after approval
- [x] Implementation migration and catalog/role-pin updates (`024_role_invariants.sql`, `039_role_as_data.sql`, `staff-page.test.ts`)
- [ ] Security review
- [x] Full `scripts/verify` through web Playwright. Phone e2e needs macOS (Xcode, Maestro, `caffeinate`) and did not run on this Linux host.
- [ ] Owner merges, then owner applies the migration. The `supabase_admin` one-off runs only if a hosted role can do it.

### Changed after approval

- Open questions 1–8 moved into Decided.
- Closed-table SELECT follows the fee-table matrix (`hidden` / `42501`), not “count 0”.
- First seed of `team_manager` writes `role.defined`, the existing `ops.define_role` action.
- Migration number is 107 on main (was 105 before `105_team_mom` landed).
- Registrar and treasurer keep today’s 200 on their own club’s org detail.
- `037_permission_gate.sql` role-order pin now includes `team_manager` at sort 25.
- `139_org_foundation.sql` grant check uses `has_any_column_privilege` only for SELECT/INSERT/UPDATE, because Postgres rejects DELETE/TRUNCATE on that function (`22023`).
- `139_org_foundation.sql` audit pin asserts `role.defined` only.
- `staff-page.test.ts` permission list follows `GET /v1/roles` enum order, which is how that route already returns every role.

### Deferred

- Branding ticket: derived theme cache, public branding route, admin branding PATCH, storage bucket and path writes
- Workspace list ticket
- Platform-staff table, grant history, and audit, with a later post-pilot ticket
- `supabase_admin` default privileges on `public`, only if a hosted role can change them; otherwise the catalog guard covers the remainder
- Fee pass-through, with the later checkout brief
