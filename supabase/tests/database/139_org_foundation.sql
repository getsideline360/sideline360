-- 139_org_foundation.sql  (136, tests-first; BE-1 A1–A6, A7)
-- Pins the org foundation the later migration must add: nullable unique slug, closed app.org_branding,
-- deferred derived/platform-staff tables, team_manager seed, create paths that leave slug null, and
-- public-schema default privileges plus USAGE. Missing objects fail one test at a time through tests.q / tests.err.
-- Decisions: specs/136-org-foundation (nullable slug, no branding rows, closed table, revoke public USAGE,
-- team_manager not invitable, sort 25, path CHECK refuses '://', label Team Manager, no own_team_emergency.read).
begin;
select plan(51);

select tests.seed_world_or_diag();
select tests.seed_leagues_or_diag();

create function tests.ck139(p_setup text, p_sql text) returns text language sql as $f$
  select tests.rb(p_setup, format('tests.err(%L)', p_sql)) $f$;

-- ---------------------------------------------------------------------------------------------------------
-- A1. app.organization.slug
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select is_nullable || '/' || data_type from information_schema.columns
                     where table_schema = 'app' and table_name = 'organization' and column_name = 'slug'$$),
  'YES/text', '[136 A1] app.organization.slug exists, is nullable, and is text');
select is(tests.q($$select count(*) from pg_constraint c
                     where c.conrelid = 'app.organization'::regclass and c.contype = 'u'
                       and pg_get_constraintdef(c.oid) ilike '%(slug)%'$$), '1',
  '[136 A1] slug is unique');
select is(tests.q($$select count(*) from app.organization where slug is not null$$), '0',
  '[136 A1] existing organization rows keep a null slug (no backfill)');
select is(tests.q($$select count(*) from information_schema.columns
                     where table_schema = 'app' and table_name = 'organization' and column_name = 'pass_fee_to_family'$$), '0',
  '[136 A1] pass_fee_to_family is absent');
select is(tests.q($$select has_column_privilege('authenticated', 'app.organization', 'slug', 'SELECT')::text
                       || '/' || has_column_privilege('anon', 'app.organization', 'slug', 'SELECT')::text$$),
  'false/false', '[136 A1] slug is not granted to authenticated or anon');
select is(tests.ck139('', $$update app.organization set slug = 'oakridge-youth' where id = tests.org_id('Chargers')$$), 'none',
  '[136 A1] slug oakridge-youth is accepted');
select is(tests.ck139('', $$update app.organization set slug = 'A' where id = tests.org_id('Chargers')$$), '23514',
  '[136 A1] slug A is refused');
select is(tests.ck139('', $$update app.organization set slug = '-ab' where id = tests.org_id('Chargers')$$), '23514',
  '[136 A1] slug -ab is refused');
select is(tests.ck139('', $$update app.organization set slug = 'ab-' where id = tests.org_id('Chargers')$$), '23514',
  '[136 A1] slug ab- is refused');
select is(tests.ck139('', $$update app.organization set slug = 'a' where id = tests.org_id('Chargers')$$), '23514',
  '[136 A1] a 1-character slug is refused');
select is(tests.ck139(
    $$update app.organization set slug = 'oakridge-youth' where id = tests.org_id('Chargers')$$,
    $$update app.organization set slug = 'oakridge-youth' where id = tests.org_id('Mustangs')$$), '23505',
  '[136 A1] two clubs cannot share a slug');
select is(tests.q($$select count(*) from app.organization where slug is null$$) || '/' || tests.q($$select count(*) >= 2 from app.organization$$),
  tests.q($$select count(*) from app.organization$$) || '/true',
  '[136 A1] two (or more) null slugs are allowed');

-- ---------------------------------------------------------------------------------------------------------
-- A2 / A3. app.org_branding; deferred tables
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                     where n.nspname = 'app' and c.relname = 'org_branding' and c.relkind = 'r'$$), '1',
  '[136 A2] app.org_branding exists');
select is(tests.qrows($$select column_name from information_schema.columns
                         where table_schema = 'app' and table_name = 'org_branding'$$),
  tests.srt('organization_id', 'brand_primary_hex', 'brand_secondary_hex', 'logo_path', 'logo_dark_path',
            'mark_path', 'mark_dark_path', 'theme_mode_default', 'version', 'updated_at'),
  '[136 A2] app.org_branding holds the planned columns');
select is(tests.q($$select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                     where n.nspname = 'app' and c.relname in ('org_branding_derived', 'platform_staff')$$), '0',
  '[136 A3] app.org_branding_derived and app.platform_staff are not created');
select is(tests.q($$select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p','v','m','f')$$), '0',
  '[136 A6] public still holds no tables or views');
select is(tests.q($$select count(*) from app.org_branding$$), '0',
  '[136] BE-1 inserts no default branding rows');
select is(tests.q($$select c.relrowsecurity::text || '/' || c.relforcerowsecurity::text
                      from pg_class c where c.oid = 'app.org_branding'::regclass$$), 'true/false',
  '[136 A5] RLS is enabled on app.org_branding and is not forced');
select is(tests.q($$select (to_regclass('app.org_branding') is not null)::text || '/' ||
                          (select count(*) from pg_policies where schemaname = 'app' and tablename = 'org_branding')$$),
  'true/0', '[136 A5] app.org_branding has no policy');
select is(tests.q($$select count(*) filter (where has_table_privilege(r.rolname, 'app.org_branding', p.priv)
                                                or (p.priv in ('SELECT', 'INSERT', 'UPDATE')
                                                    and has_any_column_privilege(r.rolname, 'app.org_branding', p.priv)))
                      from (values ('anon'), ('authenticated'), ('service_role'), ('api_service'), ('sm_operator')) r(rolname)
                      cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(priv)$$), '0',
  '[136 A5] no application role holds a grant on app.org_branding');

select is(tests.ck139('', $$insert into app.org_branding (organization_id) values (tests.org_id('Chargers'))$$), 'none',
  '[136 A2] a branding row with the default colours and theme is accepted');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, brand_primary_hex) values (tests.org_id('Chargers'), '0069FD')$$), '23514',
  '[136 A2] a colour without # is refused');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, brand_secondary_hex) values (tests.org_id('Chargers'), '#0084FG')$$), '23514',
  '[136 A2] a colour with a non-hex digit is refused');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, theme_mode_default) values (tests.org_id('Chargers'), 'system')$$), '23514',
  '[136 A2] theme_mode_default outside light/dark is refused');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, version) values (tests.org_id('Chargers'), 0)$$), '23514',
  '[136 A2] version 0 is refused');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, logo_path) values (tests.org_id('Chargers'), 'orgs/' || tests.org_id('Chargers') || '/logo-light')$$), 'none',
  '[136 A2] logo_path accepts a storage path');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, logo_dark_path) values (tests.org_id('Chargers'), 'orgs/' || tests.org_id('Chargers') || '/logo-dark')$$), 'none',
  '[136 A2] logo_dark_path accepts a storage path');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, mark_path) values (tests.org_id('Chargers'), 'orgs/' || tests.org_id('Chargers') || '/mark-light')$$), 'none',
  '[136 A2] mark_path accepts a storage path');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, mark_dark_path) values (tests.org_id('Chargers'), 'orgs/' || tests.org_id('Chargers') || '/mark-dark')$$), 'none',
  '[136 A2] mark_dark_path accepts a storage path');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, logo_path) values (tests.org_id('Chargers'), 'https://cdn.example.test/logo.png')$$), '23514',
  '[136 A2] logo_path refuses a value containing ://');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, logo_dark_path) values (tests.org_id('Chargers'), 'https://cdn.example.test/logo-dark.png')$$), '23514',
  '[136 A2] logo_dark_path refuses a value containing ://');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, mark_path) values (tests.org_id('Chargers'), 'https://cdn.example.test/mark.png')$$), '23514',
  '[136 A2] mark_path refuses a value containing ://');
select is(tests.ck139('', $$insert into app.org_branding (organization_id, mark_dark_path) values (tests.org_id('Chargers'), 'http://cdn.example.test/mark-dark.png')$$), '23514',
  '[136 A2] mark_dark_path refuses a value containing ://');
select is(tests.ck139('', $$insert into app.org_branding (organization_id) values (gen_random_uuid())$$), '23503',
  '[136 A2] organization_id must reference app.organization');

create function tests.cascade139() returns text language plpgsql as $f$
declare v_id uuid;
begin
  perform tests.become_owner();
  perform tests.err_as('sm_operator', $$select ops.create_org(null, 'Cascade 139')$$);
  v_id := tests.org_id('Cascade 139');
  insert into app.org_branding (organization_id) values (v_id);
  delete from app.organization where id = v_id;
  return (select count(*)::text from app.org_branding where organization_id = v_id);
exception when others then
  return 'ERROR:' || sqlstate;
end $f$;
select is(tests.rb('', $$tests.cascade139()$$), '0',
  '[136 A2] deleting the organization cascades to its branding row');

-- ---------------------------------------------------------------------------------------------------------
-- A4. team_manager seed (also pinned in 024)
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select concat_ws('|', key, label, plural_label, scope, invitable::text, coalesce(head_label, '-'),
                                   coalesce(assistant_label, '-'), sort_order, (retired_at is null)::text)
                      from app.role where key = 'team_manager'$$),
  'team_manager|Team Manager|Team Managers|team|false|-|-|25|true',
  '[136 A4] team_manager is seeded: label Team Manager, not invitable, sort 25, team scope, no positions');
select is(tests.qrows($$select permission_key::text from app.role_permission where role_key = 'team_manager'$$),
  tests.srt('own_teams.read', 'own_team_rosters.read', 'own_team_schedules.read', 'own_team_chat.participate'),
  '[136 A4] team_manager holds the four team reads and chat participate');
select is(tests.q($$select (exists (select 1 from app.role where key = 'team_manager'))::text || '/' ||
                          (select count(*) from app.role_permission where role_key = 'team_manager' and permission_key = 'own_team_emergency.read')$$),
  'true/0', '[136 A4] team_manager does not hold own_team_emergency.read');
select is(tests.q($$select (exists (select 1 from app.role where key = 'team_manager'))::text || '/' ||
                          (select count(*) from app.role_position_permission where role_key = 'team_manager')$$),
  'true/0', '[136 A4] team_manager has no position permissions');
select is(tests.q($$select count(*) from audit.entry where action = 'role.defined'
                      and after ->> 'key' = 'team_manager'$$), '1',
  '[136 A4, Principle IV] seeding team_manager wrote one role.defined audit entry');
select is(tests.q($$select invitable::text from app.role where key = 'team_manager'$$) || '/' ||
          tests.err_as('hal', format($$select * from app.create_admin_invite(tests.org_id('Chargers'), tests.uid('tm139:inv'), 'tm139', 'email', 'tm139@pgtap.example.test', tests.admin_token('tm139'), 'team_manager', %s, null)$$,
                                    $$tests.team_id('Chargers', 'Fall 2027', '3rd–4th Gold')$$)),
  'false/SM009', '[136 A4] an invite for team_manager is refused while invitable is false');

-- ---------------------------------------------------------------------------------------------------------
-- Create paths still insert with a null slug
-- ---------------------------------------------------------------------------------------------------------
select is(tests.audit_delta_as('sm_operator', $$select ops.create_org(null, 'Slugless 139')$$), '1/0/org.created',
  '[136 A1] ops.create_org still inserts');
select is(tests.q($$select slug is null from app.organization where name = 'Slugless 139'$$), 'true',
  '[136 A1] ops.create_org leaves slug null');
select is(tests.err_as('olga', $$select app.start_club(tests.uid('club139'), 'Olga Club 139')$$), 'none',
  '[136 A1] app.start_club still inserts');
select is(tests.q($$select slug is null from app.organization where id = tests.uid('club139')$$), 'true',
  '[136 A1] app.start_club leaves slug null');
select is(tests.err_as('carla', $$select app.add_league_club(tests.league_id('HCYFL'), tests.uid('leagueclub139'), 'League Club 139', true)$$), 'none',
  '[136 A1] app.add_league_club still inserts');
select is(tests.q($$select slug is null from app.organization where id = tests.uid('leagueclub139')$$), 'true',
  '[136 A1] app.add_league_club leaves slug null');

-- ---------------------------------------------------------------------------------------------------------
-- A6. Default privileges and USAGE on schema public
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select has_schema_privilege('anon', 'public', 'USAGE')::text || '/' || has_schema_privilege('authenticated', 'public', 'USAGE')::text$$),
  'false/false', '[136 A6] anon and authenticated have no USAGE on schema public');
select is(tests.q($$select count(*) from pg_default_acl d
                     join pg_namespace n on n.oid = d.defaclnamespace
                     join pg_roles r on r.oid = d.defaclrole
                    where n.nspname = 'public' and r.rolname = 'postgres'
                      and (d.defaclacl::text like '%anon=%' or d.defaclacl::text like '%authenticated=%')$$), '0',
  '[136 A6] postgres default privileges in public grant anon and authenticated nothing');
select is(tests.rb(
    $s$create table public.be1_priv_probe (id int)$s$,
    $c$tests.q($q$select has_table_privilege('anon', 'public.be1_priv_probe', 'SELECT')::text || '/' || has_table_privilege('authenticated', 'public.be1_priv_probe', 'SELECT')::text || '/' || has_table_privilege('anon', 'public.be1_priv_probe', 'INSERT')::text || '/' || has_table_privilege('authenticated', 'public.be1_priv_probe', 'INSERT')::text$q$)$c$),
  'false/false/false/false',
  '[136 A6] a probe table created by postgres in public gives anon and authenticated no rights');
select is(tests.q($$select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname = 'be1_priv_probe'$$), '0',
  '[136 A6] the probe table is gone after the rolled-back check');

select * from finish();
rollback;
