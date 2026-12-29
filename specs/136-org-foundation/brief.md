# 136 — Org foundation: slug, branding tables, platform staff, and public-schema default privileges

**Lane:** full — who can read whose data (new tables and RLS), a migration that adds columns on `app.organization`, and grants/revokes (rules I, II, IV, XII)

**Ticket:** BE-1 (`slug`, `app.org_branding`, and `app.platform_staff` migration). This pull request is the brief only. No application code and no migration land here. The owner (Juder Stidham) approves this brief before any build.

**Approval:** waiting. Nothing in this brief is approved yet.

**Tech Lead (2026-12-29):** where the blueprint is stale, the repo wins. Settled for this brief: existing permission helpers only; no `authz.is_org_admin` or `_mfa` helpers; repo non-FORCE RLS; do not pass `needs_mfa`; Team Mom is the seeded `team_manager` role; Owner Portal allow-list and email columns stay on BE-27. Also settled: `pass_fee_to_family`, `app.org_branding_derived`, and the `team_manager` seed stay in BE-1; public branding lookup stays a BE-2 security-definer read, and BE-1 adds no public SELECT policy; `forbidden` goes into `packages/contracts` with the first ticket that returns it, not BE-1. This brief is `specs/136-org-foundation` for card #36.

## What and why

The Chargers pilot needs a public club slug, stored club branding, a derived-theme cache, and a place to record Sideline360 platform staff, before later tickets can serve a join link (BE-2), switch workspaces (BE-3), or keep the Owner Portal closed (access rule 28). Today `app.organization` has no `slug` and no `pass_fee_to_family`; `app.org_branding`, `app.org_branding_derived`, and `app.platform_staff` do not exist; `team_manager` is not a seeded role (pgTAP `039` and `024` treat it as absent or as a test-only definition). Staging also still grants default privileges on future `public` objects to `anon` and `authenticated`, which ADR 0001 forbids.

This change is the database foundation only. It does not add HTTP routes, compute themes, seed owner accounts, or turn League Admin off.

## Goal

After the later implementation pull request (not this one) is merged and Juder applies the migration:

- Every club can hold a unique URL slug and a fee-pass-through flag.
- Each club can have one branding row (the ten Brand & Layout fields) and one derived-theme cache row.
- Platform staff rows can exist, with no client read or write path.
- The `team_manager` role exists as data.
- Future objects created in schema `public` by `postgres` or `supabase_admin` do not receive default privileges for `anon` or `authenticated`.
- Existing pgTAP and API behaviour still hold, after the catalog and role-count tests that pin today’s schema are updated in that same implementation change.

## Non-goals

- `app.organization.league_id`: already nullable since `supabase/migrations/20261204000057_57_standalone_orgs.sql`. Leave it unchanged.
- HTTP: `GET /v1/public/orgs/:slug/branding`, `PATCH /v1/admin/orgs/:orgId/branding`, branding asset upload, `GET /v1/me/workspaces`. Those are BE-2 and BE-3.
- Computing `buildOrgTheme()`, filling `app.org_branding_derived`, or shipping design-token package 1.5.0. That is BE-2.
- Owner Portal tables, Google allow-list columns (`google_email`, `google_subject`) and owner emails on `app.platform_staff`, owner sessions, or seeding the two owner accounts. Those belong to BE-27 (and later BE-14 / BE-28–BE-29, schema section 3.12). BE-1 creates only the section 3.2 table.
- Disabling League Admin (BE-3, access rule 30).
- Treasurer migration (BE-17, blueprint Q29).
- The 112 unindexed foreign keys listed by the staging advisor. BE-1 does not touch those tables. New BE-1 foreign keys are primary keys, so they are already indexed.
- Applying anything to staging or production. Juder applies migrations after merge.
- Confirming the hosted Data API dashboard setting (drift audit: unverified; no migration can set it).
- Applying missing staging migration `101_terms_acceptance` (separate prerequisite ticket).

## Done when

These are the implementation ticket’s acceptance checks. They are not done by this brief pull request.

- A1. A new migration adds nullable unique `app.organization.slug` with the blueprint check, and `pass_fee_to_family boolean not null default false`. Existing organization rows keep their current `league_id`, name, and approval. `slug` stays null until a later command sets it. `pass_fee_to_family` reads as false on existing rows.
- A2. `app.org_branding` exists with the ten Brand & Layout columns, defaults, hex checks, `theme_mode_default` in (`light`, `dark`), and `version >= 1`. `organization_id` is the primary key and references `app.organization(id)` on delete cascade.
- A3. `app.org_branding_derived` exists with `organization_id` primary key referencing `app.org_branding(organization_id)` on delete cascade, `algorithm_version`, `branding_version >= 1`, `derived` jsonb that contains `light` and `dark`, and `computed_at`. The table may be empty after this migration.
- A4. `app.platform_staff` exists with `adult_id` primary key referencing `app.adult(id)` on delete restrict, `role` in (`platform_owner`, `platform_support`), `granted_at`, and nullable `revoked_at`. No row is inserted.
- A5. `ops.define_role` seeds Team Mom as `team_manager` (team scope, invitable). The call uses the current signature and does not pass `needs_mfa`. Exact permission set is an open question below; the recommended set is the same teams-area keys `coach` holds today, without coach head/assistant positions.
- A6. RLS is enabled on every new table. Application roles have no INSERT, UPDATE, DELETE, or TRUNCATE. `anon` has no usage and no grants. Direct writes still go only through later `app.*` commands (none in BE-1).
- A7. Default privileges in schema `public` for roles `postgres` and `supabase_admin` no longer grant `anon` or `authenticated` rights on new tables, sequences, or functions. `public` still holds no tables.
- A8. pgTAP proves A1–A7, including the persona × table matrix for the new tables, two organizations, unauthenticated denial, and each current role including Team Mom (`team_manager`). Existing tests pass after the same implementation PR updates the pins in `024_role_invariants.sql`, `039_role_as_data.sql`, and `staff-page.test.ts`, plus the catalog table list.
- A9. API integration tests prove existing org routes still succeed for allowed callers, still hide the other tenant and unknown resources as 404 `not_found`, still refuse unauthenticated callers, and do not start returning `slug`, branding, `pass_fee_to_family`, or platform-staff rows. BE-1 adds no 403 `forbidden` path.
- A10. `scripts/verify` (full lane, one full run after review) is green. Staging is unchanged until Juder applies the merged migration.

## Out of scope

See Non-goals. Also out of scope: changing `app.start_club`, `ops.create_org`, or `app.add_league_club` to require a slug; backfilling slugs; granting `authenticated` SELECT on the new columns or tables; a public SELECT policy on branding (BE-2 uses a security-definer read); FORCE ROW LEVEL SECURITY (the repo does not use it; keep it that way); Storage buckets for logos (schema section 6, later branding work); adding `forbidden` to `packages/contracts` (the first ticket that returns 403 adds it).

## What changes

This brief pull request adds only this file.

The later implementation pull request, after approval:

- **Data:** one new migration after `101_terms_acceptance` (next number `102`, timestamp after `20261225000101`). Tables, columns, constraints, indexes, RLS, grants, and revokes are in the Plan.
- **API:** none.
- **Screens:** none. Ticket BE-1 names screen A-17 Settings; that screen is WEB-3, after BE-2.
- **Tests:** new pgTAP and API files, plus updates in the same implementation PR to `010_catalog_guards.sql` (table list), `024_role_invariants.sql` (role count and `team_manager` seed), `039_role_as_data.sql` (role already seeded), and `apps/api/test/integration/staff-page.test.ts` (roles list includes `team_manager`).
- **Docs:** none required for the brief. An ADR is not required: tenancy, API-only access, and roles-as-data stay as ADR 0001, 0002, and 0015.

## Constitution principles

Names below are from `docs/rules.md` v2.1.0.

| Id | Name | How this change touches it |
| :--- | :--- | :--- |
| I | Tenant Isolation | New org-scoped tables and a platform table; RLS; matrix; two-org denial. |
| II | Data Minimization and the Sensitivity Split | New fields need purpose and sensitivity. Branding URLs and slugs are club display data, not children’s data. `platform_staff.adult_id` is an adult identifier. |
| IV | Append-Only Audit | Seeding `team_manager` goes through `ops.define_role`, which writes `role.changed`. Organization updates already require an audit entry (`organization_require_audit`). BE-1 writes no branding or staff command, so it adds no new audit action. |
| XII | Background Checks Stored as Status Only | BE-1 stores no background-check report, status, or provider reference. `platform_staff` must not become a place for report contents. Later owner reads of compliance stay on BE-8 / BE-32. |

Also relevant, though the ticket named I, II, IV, and XII: `pass_fee_to_family` is a money setting (risky area “Money”, principle VIII). BE-1 only stores the default `false`. Checkout and fee math stay on BE-4 / BE-5.

## Plan

**Approach.** One forward-only migration. Follow current repo conventions (ADR 0001, 0002, 0015): RLS on without FORCE, no DML grants, policies and later commands call existing permission helpers (`authz.my_org_ids_with`, `authz.my_admin_area_org_ids`, `app.require_permission`), never role keys. Do not add `authz.is_org_admin`, `authz.is_org_admin_mfa`, or any other `_mfa` helper. `SECURITY DEFINER` functions keep `search_path = ''` if any are added (none planned in BE-1). Keep new tables closed to `authenticated` until BE-2 adds column-limited definer reads, matching fee tables in migration 77 (“RLS on, no policy, no grant”). That keeps PostgREST-free API access unchanged: the Hono API still runs as `authenticated` under RLS, and no new table is reachable even if a hosted Data API were left on.

**API errors (repo convention, Tech Lead).** Cross-tenant access and any resource the caller must not learn exists stay 404 `not_found`. That is today’s API (`packages/contracts` maps `not_found` to 404; there is no `forbidden` code yet). 403 `forbidden` is added to `packages/contracts` by the first ticket that returns it, not by BE-1. That code is only for same-tenant role denials that have a UI permission-denied state: Org Admin on Family Profile, non-admins on Settings, and League Admin during the pilot. Those three cases are not BE-1 routes. BE-1 adds no HTTP surface. Later tickets that own those screens (BE-16 / BE-31 for Family Profile, BE-17 / WEB-3 for Settings, BE-3 for League Admin) return 403 only for the same-tenant denial. A caller from another club, or a guessed id, still gets 404 `not_found`.

**What this plan chooses not to build.** No backfill of slugs. No default branding rows. No cache rows. No platform-staff rows. No new commands. No change to organization SELECT grants (`authenticated` still reads only `id, league_id, name, created_at, updated_at` on `app.organization`, from migration 99). No change to `league_id`.

### Migration outline

Recommended file name (implementation PR): `supabase/migrations/20270102000102_102_org_foundation.sql`. Exact timestamp is chosen when the implementation branch is cut; the number must be the next unused migration on `main`.

#### 1. `app.organization` columns

```sql
alter table app.organization
  add column slug text unique
    check (slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  add column pass_fee_to_family boolean not null default false;
```

- Unique allows many nulls, so existing clubs need no slug on day one.
- Do not add `slug` or `pass_fee_to_family` to the `authenticated` column grant.
- Do not UPDATE existing organization rows. A bulk slug backfill would fire `organization_require_audit` and change existing data.
- `league_id` is not altered.
- Existing index `organization_by_league` on `league_id` stays. Unique `slug` creates its own index. No extra FK index is required.

**Impact on existing data.** Catalog-only ADD COLUMN with a constant default (Postgres 11+). Rows keep current values. Readers that list named columns see no new fields.

**Impact on create-org commands.** `ops.create_org`, `app.start_club`, and `app.add_league_club` insert named columns and keep working with `slug` null and `pass_fee_to_family` false.

#### 2. `app.org_branding`

Ten Brand & Layout fields: `organization_id`, `brand_primary_hex`, `brand_secondary_hex`, `logo_url`, `logo_dark_url`, `mark_url`, `mark_dark_url`, `theme_mode_default`, `version`, `updated_at`.

```sql
create table app.org_branding (
  organization_id      uuid primary key references app.organization (id) on delete cascade,
  brand_primary_hex    text not null default '#0069FD' check (brand_primary_hex ~ '^#[0-9A-Fa-f]{6}$'),
  brand_secondary_hex  text not null default '#0084FF' check (brand_secondary_hex ~ '^#[0-9A-Fa-f]{6}$'),
  logo_url             text,
  logo_dark_url        text,
  mark_url             text,
  mark_dark_url        text,
  theme_mode_default   text not null default 'light' check (theme_mode_default in ('light', 'dark')),
  version              integer not null default 1 check (version >= 1),
  updated_at           timestamptz not null default now()
);
```

Purpose: stored club colours, logo/mark URLs, and default theme mode. Sensitivity: ordinary club display data. Logo URLs must not be written to logs.

No insert of default rows in BE-1. BE-2 creates or reads branding when the public or admin route needs it.

#### 3. `app.org_branding_derived`

Tech Lead confirmed this cache table stays in BE-1, matching the ticket AC and schema section 3.1.

```sql
create table app.org_branding_derived (
  organization_id      uuid primary key references app.org_branding (organization_id) on delete cascade,
  algorithm_version    text not null,
  branding_version     integer not null check (branding_version >= 1),
  derived              jsonb not null check (derived ? 'light' and derived ? 'dark'),
  computed_at          timestamptz not null default now()
);
```

Purpose: cache of both derived modes for algorithm `1.4.0`. Sensitivity: same as branding (display tokens, no personal data). BE-1 does not compute or return this cache. Stale-cache rules belong to BE-2.

The derived primary key is also the foreign key, so it is indexed. No extra index.

#### 4. `app.platform_staff`

```sql
create table app.platform_staff (
  adult_id    uuid primary key references app.adult (id) on delete restrict,
  role        text not null check (role in ('platform_owner', 'platform_support')),
  granted_at  timestamptz not null default now(),
  revoked_at  timestamptz
);
```

Purpose: record Sideline360 platform staff for the later Owner Portal. Sensitivity: adult id plus a platform role. Not organization data; still not exempt from RLS (principle I).

Do not add `google_email`, `google_subject`, or any owner email allow-list. Those columns belong to BE-27. Do not seed owner accounts. Do not grant Platform Owner any club table.

`adult_id` is the primary key, so the FK is indexed.

#### 5. RLS, grants, revokes

For `app.org_branding`, `app.org_branding_derived`, and `app.platform_staff`:

```sql
alter table app.org_branding enable row level security;
alter table app.org_branding_derived enable row level security;
alter table app.platform_staff enable row level security;

revoke all on app.org_branding, app.org_branding_derived, app.platform_staff
  from public, anon, authenticated, service_role, api_service;
```

- Enable RLS only. Do not `FORCE ROW LEVEL SECURITY`.
- No SELECT policy in BE-1. With RLS on and no policy, `authenticated` sees no rows even if a grant were added by mistake.
- No INSERT/UPDATE/DELETE grants (repo-wide rule).
- Catalog guards already require RLS on every `app` table and no DML for app roles.
- Principle I still requires these tables on the persona × table matrix in the implementation feature.

BE-2 adds a security-definer read for public branding fields, and definer reads for admin branding. Those functions, not table policies, become the read path (ADR 0015). BE-1 adds no public SELECT policy. If a later ticket adds an admin SELECT policy, it must use existing helpers such as `organization_id in (select authz.my_org_ids_with('<permission>'))`, never `authz.is_org_admin` or a role key, and must grant only named columns.

`app.organization` policy `organization_select` stays: `id in (select authz.my_admin_area_org_ids())`. New columns remain ungranted.

#### 6. Seed Team Mom as `team_manager`

Team Mom is the `team_manager` role. Current `ops.define_role` signature (migration 82) is `(p_key, p_label, p_plural_label, p_description, p_scope, p_invitable, p_head_label, p_assistant_label, p_sort_order, p_permissions)`. Do not pass `needs_mfa`. Recommended call, pending the open question on permissions:

```sql
select ops.define_role(
  'team_manager',
  'Team manager',
  'Team managers',
  'Helps run a team. Sees the teams they manage.',
  'team',
  true,
  null,
  null,
  30::smallint,
  array[
    'own_teams.read',
    'own_team_rosters.read',
    'own_team_schedules.read',
    'own_team_chat.participate',
    'own_team_emergency.read'
  ]::app.permission_key[]
);
```

That is coach’s current role-wide teams-area set (`024_role_invariants.sql`). Coach head-only keys (`own_team_practices.manage`, `own_team_chat.moderate`) stay off `team_manager` unless the owner says otherwise. `ops.define_role` writes one `role.changed` audit entry (principle IV).

Pilot staff roles are Org Admin, Coach, and Team Mom (packet 7.3). Seeding the role does not invite anyone.

The same implementation PR updates the pins that assume `team_manager` is absent:

- `supabase/tests/database/024_role_invariants.sql`: role count becomes 6; assert the seeded `team_manager` row and its permission set.
- `supabase/tests/database/039_role_as_data.sql`: stop treating first `ops.define_role('team_manager', …)` as creating a missing role; keep the “roles are data” checks against the seeded row, or redefine only inside a rolled-back block.
- `apps/api/test/integration/staff-page.test.ts`: `GET /v1/roles` includes `team_manager` in sort order with Coach.

#### 7. Default privileges on schema `public`

Migration 1 revoked default privileges in `app`, `authz`, and `audit` only. Staging still gives `anon` and `authenticated` default privileges on future `public` objects created by `postgres` or `supabase_admin`. `public` is empty today.

```sql
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated, service_role;

-- Hosted Supabase only; skip when the role is absent (local CLI).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_admin') then
    execute 'alter default privileges for role supabase_admin in schema public revoke all on tables from public, anon, authenticated, service_role';
    execute 'alter default privileges for role supabase_admin in schema public revoke all on sequences from public, anon, authenticated, service_role';
    execute 'alter default privileges for role supabase_admin in schema public revoke all on functions from public, anon, authenticated, service_role';
  end if;
end $$;
```

Also revoke any existing privileges on objects already in `public` (there should be none). Do not put application tables in `public`. Catalog guard already asserts `public` holds no tables or views.

Whether to also revoke `USAGE` on schema `public` from `anon` and `authenticated` is an open question. ADR 0001 says those roles have no grants in `public`; the drift audit found they still have schema usage.

#### 8. Reversibility

Repo migrations are forward-only. A reverse is a later migration, not an edit of `102`:

- Drop `app.org_branding_derived`, then `app.org_branding`, then `app.platform_staff`.
- Drop `slug` and `pass_fee_to_family` only if no later ticket has stored values that must be kept.
- `ops.retire_role('team_manager')` if no membership or invite references it; otherwise leave the row (roles are not deleted while referenced).
- Restoring `public` default privileges would reopen the ADR 0001 gap and should not be done.

Dropping branding tables is safe only while they hold no club-chosen colours. After BE-2, reverse needs a data-keeping plan.

#### 9. Impact on PostgREST-free access (ADR 0001 and 0015)

- The app still never calls PostgREST. Local verify still starts Postgres without PostgREST. Hosted Data API off remains a dashboard setting Juder must confirm; this migration cannot prove it.
- The API still connects as `api_service`, switches to `authenticated`, and relies on RLS.
- Writes remain command functions. BE-1 adds no command, so there is still no write path to the new tables.
- `anon` still has no USAGE on `app`, `authz`, or `audit`.
- Closing the new tables (no grant, no policy) means a mistaken Data API exposure of `app` still returns no branding or platform-staff rows to `anon` or `authenticated`.
- Revoking `public` default privileges closes the remaining ADR 0001 hole if someone later creates a table in `public`.

### How each touched rule is kept

- **I.** RLS on every new table; matrix rows; two orgs in fixtures; no implicit league-wide read; platform staff is not a club membership.
- **II.** Purpose and sensitivity stated above. No new children’s fields. No body or URL logging added (no API in this ticket). Branding is not stored on `child` or health tables.
- **IV.** Role seed is audited by `ops.define_role`. Organization audit trigger is not fired, because organization rows are not updated. New tables are not on the “must audit” list until a later command changes branding, fees, or staff; those commands must write `audit.entry` when they arrive (BE-2 / BE-17). Application roles still cannot change audit rows.
- **XII.** No background-check columns or files.
- **VIII.** `pass_fee_to_family` defaults false and is unused until checkout tickets.

### Tests first

A separate agent writes these before any migration or API change. Tests assert behaviour. They use at least two organizations (Chargers and Mustangs, or the 002 world). They cover positive access, cross-tenant denial, unauthenticated denial, and each role.

**Roles / personas to cover**

Database: `anon`; auth user with no profile; signed-in adult with no membership; guardian; coach; Team Mom (`team_manager`) on one team in org A; registrar; treasurer; league admin; org admin of org A; org admin of org B; removed admin; revoked session; `api_service`; `service_role`.

API: same people through real local sessions, plus a request with no `Authorization` header.

**pgTAP (implementation PR)**

1. Catalog: new tables exist; `public` still empty; RLS on; no DML grants; new tables listed in `010_catalog_guards.sql` and `tests.matrix`.
2. Columns and constraints: slug regex rejects `A`, `-ab`, `ab-`, and 1-character values; accepts `oakridge-youth`; unique slug; two null slugs allowed; `pass_fee_to_family` default false; branding hex checks; `theme_mode_default` check; derived jsonb must contain `light` and `dark`; platform role check; `platform_staff.adult_id` restrict on adult delete; branding cascade on org delete; derived cascade on branding delete.
3. Matrix: every persona × new table × SELECT/INSERT/UPDATE/DELETE. SELECT expected count 0 for every persona while tables stay closed. Writes `42501`.
4. Cross-tenant: org A admin cannot read org B branding even if a later grant is added; keep a named check that queries the other org’s `organization_id`.
5. Unauthenticated: `anon` cannot SELECT the new tables or the new organization columns (`42501`).
6. Each role: coach, registrar, treasurer, league admin, guardian, Team Mom, and org admin of the other club all see 0 branding rows and 0 platform-staff rows.
7. `team_manager` seed: role row, scope `team`, permission set as approved. Same implementation PR updates `024_role_invariants.sql` (count 6 and the new seed assertions), `039_role_as_data.sql` (role already present), and any other pin that counts live roles.
8. Organization create paths still insert with null slug.
9. Default privileges: after the migration, `pg_default_acl` for `public` grants `anon` and `authenticated` nothing on tables, sequences, or functions for `postgres` (and `supabase_admin` when present). A probe `create table public.be1_priv_probe` as the migration owner, then `has_table_privilege('anon', …)` and `authenticated`, both false; drop the probe in the same test transaction.
10. Existing isolation files still pass (`030`, `031`, org/staff/fee isolation).

**API (implementation PR)**

No new routes. Tag files with `// areas:` on line 1.

1. Positive: org A admin `GET /v1/admin/orgs` and `GET /v1/admin/orgs/:orgId` still 200 with the current body shape (id, name, league). Response JSON has no `slug`, `passFeeToFamily`, or `branding`.
2. Cross-tenant and unknown resources: org A admin on org B’s admin routes still 404 `not_found`. A guessed org id is also 404 `not_found`. Coach, guardian, Team Mom, registrar, treasurer, and league admin still get the current denial on those routes (today 404 `not_found` where the repo hides existence).
3. Unauthenticated: those routes still 401.
4. Each role: coach `GET /v1/me` / teams still works; parent family routes still work; `GET /v1/roles` in `staff-page.test.ts` includes `team_manager` after the pin update.
5. `GET /v1/public/orgs/oakridge-youth/branding` is still 404 (route belongs to BE-2).
6. Direct SQL as `authenticated` still cannot read `app.org_branding` or `app.platform_staff`.
7. BE-1 does not add 403 `forbidden` to `packages/contracts`. The first ticket that returns it adds the code, and only for same-tenant UI denials: Org Admin on Family Profile, non-admins on Settings, League Admin in the pilot. Cross-tenant on those later routes stays 404 `not_found`.

### Security-review checklist

The implementation security review checks:

- New tables have RLS; none is exempt “because only the API writes it.”
- No policy or function names a role key (ADR 0015). No new `authz.is_org_admin` or `_mfa` helper.
- Cross-tenant and unknowable-resource API answers stay 404 `not_found`. 403 `forbidden` is not introduced by BE-1; the first ticket that returns it adds the contract code.
- No DML grant to `anon`, `authenticated`, `service_role`, or `api_service`.
- `platform_staff` has no client policy and no seed of real owner emails in git.
- Public branding is not readable in BE-1 and has no public SELECT policy; BE-2’s security-definer read must return only `workspace_id`, `slug`, `name`, and branding.
- `slug` is not an authorization check. Knowing a slug grants no membership.
- Column grants on `app.organization` stay minimal.
- `public` default privileges revoked for `anon` and `authenticated`; `public` still empty.
- No `service_role` SQL path added. API still `NOBYPASSRLS`.
- No secrets, owner emails, or staging project keys in the migration.
- Logs and errors still omit personal data; branding URLs stay out of logs when BE-2 arrives.
- Principle XII: no background-check report fields.
- Principle VIII: storing `pass_fee_to_family` adds no card field and no platform custody of funds.
- Cross-tenant and unauthenticated tests exist and failed before the migration (tests-first).
- Hosted Data API remains a Juder dashboard check, recorded as unverified until he confirms it.

### `scripts/verify` plan

- After each implementation edit: `scripts/verify --fast` on the touched files.
- During the build: `scripts/verify --quick`. pgTAP runs only if the local stack is already up.
- Full lane, once, after tests-first, build, code review, and security review: `scripts/verify` (the full check). That is the only green. Report which tier ran.
- `VERIFY_E2E=0` is not a pass. `--all` is for release, not this ticket.
- This brief-only pull request changes documentation under `specs/`. The brief-required and card-named checks treat a docs/specs-only diff as exempt. Do not run a full database verify for the brief itself.

### Rollout

1. Owner approves this brief (this pull request). No merge of application code.
2. Prerequisite: Juder applies existing migration `101_terms_acceptance` to staging if it is still missing (drift audit, 2026-12-28). Confirm which Supabase project is staging before any apply.
3. Implementation branch writes tests first, then the migration. Nothing is applied to staging from a laptop or from this agent.
4. Juder reviews and merges the implementation pull request.
5. Juder applies the new migration to staging, then verifies table list, RLS, grants, `team_manager`, and `public` default privileges.
6. Production apply waits until a production project is identified and Juder chooses to apply.
7. BE-2 and BE-3 start only after BE-1 is merged.

This agent does not access any remote database.

## Open questions

Only the owner can settle these. Recommended answers are marked.

1. **Slug nullability.** Recommended: nullable unique, no backfill in BE-1. Alternative: generate slugs for every existing club in the migration (changes existing data, needs audit entries, can collide).
2. **Default branding rows.** Recommended: do not insert them in BE-1; BE-2 creates a row on first read or admin save. Alternative: insert default Sideline Blue rows for every existing org now.
3. **`team_manager` permissions.** Recommended: coach’s current role-wide teams-area keys, no head-only position keys. Alternative: `own_teams.read` only, as in the 006 test helper. Packet 7.3 needs Team Mom to exist; later tickets add volunteer keys.
4. **`team_manager` labels.** Blueprint says `Team Manager`. Repo coach style is `Team manager`. Recommended: `Team manager` / `Team managers`.
5. **Closed tables vs admin SELECT in BE-1.** Recommended: RLS on, no policy, no grant, until BE-2. Alternative: admin SELECT through `season_setup.read` now. Public branding stays a BE-2 security-definer read; BE-1 adds no public SELECT policy.
6. **Revoke `USAGE` on schema `public`?** Recommended: yes, for `anon` and `authenticated`, to match ADR 0001. The drift ticket text only requires default-privilege revoke.
7. **Question 33.** Confirm `app.platform_staff` as the owner model before Owner Portal work. BE-1 can still create the section 3.2 table.

**Card and spec number.** Card #36. Spec folder `specs/136-org-foundation` (card number + 100).

## FLAG FOR TECH LEAD

Resolved on 2026-12-29 and removed from this list: repo permission helpers and non-FORCE RLS; no `needs_mfa`; seed `team_manager` and update the three pins in the implementation PR; exclude BE-27 allow-list and email columns; `pass_fee_to_family`, `app.org_branding_derived`, and the `team_manager` seed stay in BE-1; public branding lookup stays a BE-2 security-definer read with no public SELECT policy in BE-1; `forbidden` is added to `packages/contracts` by the first ticket that returns it, not BE-1.

Remaining:

1. **Staging drift prerequisite.** Staging was missing migration 101 on 2026-12-28. BE-1 must not be applied there first.
2. **Repo owner name.** `CLAUDE.md` names the owner `jaqqqie`. This task names Juder Stidham as the approver and the person who applies migrations.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written for BE-1. No application code, no migration, no tests in this pull request.
- [x] Tech Lead resolutions written into the brief (errors, authz, Team Mom pins, BE-27 columns, spec numbers).
- [x] Renumbered to `specs/136-org-foundation` for card #36. Later Tech Lead resolutions written in: BE-1 keeps `pass_fee_to_family`, `app.org_branding_derived`, and the `team_manager` seed; public branding stays a BE-2 definer read; `forbidden` waits for the first ticket that returns it.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation migration and catalog/role-pin updates (`024_role_invariants.sql`, `039_role_as_data.sql`, `staff-page.test.ts`)
- [ ] Security review
- [ ] Full `scripts/verify`
- [ ] Juder merges, then Juder applies to staging

### Changed after approval

None yet.

### Deferred

- BE-2: derived theme, public branding route, admin branding PATCH
- BE-3: workspaces and League Admin off
- BE-27: Owner Portal allow-list, email columns, and sessions
- Staging apply of migration 101, then of this migration, by Juder
- Hosted Data API confirmation
- Unindexed FK advisor items
