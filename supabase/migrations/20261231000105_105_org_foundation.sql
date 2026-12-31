-- 105 (specs/136-org-foundation, BE-1): nullable unique club slug, closed branding table, Team Manager role,
-- and public-schema default privileges. Catalog-only on app.organization: existing rows keep a null slug.
-- No branding rows, no derived-theme table, no platform-staff table, no objects in public.

alter table app.organization
  add column slug text unique
    check (slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$');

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

alter table app.org_branding enable row level security;

revoke all on app.org_branding
  from public, anon, authenticated, service_role, api_service, sm_operator;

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

-- postgres cannot change supabase_admin defaults. This change puts nothing in public.
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated, service_role;

-- PUBLIC holds USAGE on schema public after a local reset, and anon/authenticated inherit it.
revoke usage on schema public from public, anon, authenticated;
