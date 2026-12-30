-- 140_org_branding_isolation.sql  (136, tests-first; BE-1 A5, A7)
-- Closed branding table: every persona is refused a direct read or write. Two organizations hold rows so a
-- mistaken grant would still be caught by the named cross-tenant check. Team Manager is assigned on one Chargers
-- team for this file only (invitable is flipped inside the transaction).
begin;
select plan(71);

select tests.seed_world_or_diag();
select tests.seed_office_or_diag();
select tests.seed_leagues_or_diag();

-- Premise: branding rows exist for Chargers and Mustangs. Missing table fails this test, not the file.
select is(tests.err($$insert into app.org_branding (organization_id, logo_path)
                      values (tests.org_id('Chargers'), 'orgs/' || tests.org_id('Chargers') || '/logo-light'),
                             (tests.org_id('Mustangs'), 'orgs/' || tests.org_id('Mustangs') || '/logo-light')$$),
  'none', 'premise: Chargers and Mustangs each have a branding row');

-- Team Manager on Chargers Gold, for this rolled-back file only.
select is(tests.q($$select count(*) from app.role where key = 'team_manager'$$) || '/' ||
          tests.err($$select ops.define_role(r.key, r.label, r.plural_label, r.description, r.scope, true, r.head_label, r.assistant_label, r.sort_order,
                                            array(select rp.permission_key from app.role_permission rp where rp.role_key = r.key))
                       from app.role r where r.key = 'team_manager'$$), '1/none',
  'machinery: team_manager is temporarily invitable so a holder can be assigned');
select is(tests.err_as('hal', format($$select * from app.create_admin_invite(tests.org_id('Chargers'), tests.uid('tm140:inv'), 'olga_tm140', 'email', 'olga@pgtap.example.test', tests.admin_token('olga_tm140'), 'team_manager', %s, null)$$,
                                    $$tests.team_id('Chargers', 'Fall 2027', '3rd–4th Gold')$$)),
  'none', 'machinery: hal invites olga as Team Manager of 3rd–4th Gold');
select is(tests.err_as('olga', $$select app.accept_admin_invite(tests.admin_token('olga_tm140'))$$), 'none',
  'machinery: olga accepts Team Manager');

-- ---------------------------------------------------------------------------------------------------------
-- Direct SELECT is refused (no grant). Count 0 is not the closed-table result: 42501 is.
-- ---------------------------------------------------------------------------------------------------------
select is(tests.err_as(who, $$select count(*) from app.org_branding$$), '42501',
  '[136 A5, A7] ' || who || ' cannot SELECT app.org_branding')
  from unnest(array[
    'anon', 'nina', 'olga', 'alice', 'luis', 'priya', 'tom', 'carla',
    'hal', 'dana', 'kim', 'alice_revoked', 'api_service', 'service_role', 'sm_operator'
  ]) who;

select is(tests.err_as('hal', $$select count(*) from app.org_branding where organization_id = tests.org_id('Mustangs')$$), '42501',
  '[136 A7] Chargers admin cannot read Mustangs branding by organization_id');
select is(tests.err_as('dana', $$select count(*) from app.org_branding where organization_id = tests.org_id('Chargers')$$), '42501',
  '[136 A7] Mustangs admin cannot read Chargers branding by organization_id');
select is(tests.err_as('anon', $$select slug from app.organization$$), '42501',
  '[136 A7] anon cannot SELECT app.organization.slug');
select is(tests.err_as('hal', $$select slug from app.organization$$), '42501',
  '[136 A1] authenticated cannot SELECT app.organization.slug');

-- ---------------------------------------------------------------------------------------------------------
-- Writes stay 42501
-- ---------------------------------------------------------------------------------------------------------
select is(tests.err_as(who, stmt), '42501', '[136 A5] ' || who || ' cannot ' || op || ' app.org_branding')
  from unnest(array['hal', 'dana', 'luis', 'olga', 'anon', 'priya']) who
  cross join (values
    ('INSERT', $$insert into app.org_branding (organization_id) values (tests.org_id('Chargers'))$$),
    ('UPDATE', $$update app.org_branding set version = 2$$),
    ('DELETE', $$delete from app.org_branding$$)
  ) s(op, stmt);

select is(tests.matrix_check(p, 'app.org_branding', 'SELECT', e), e,
  format('[136 A7] matrix: %s SELECT app.org_branding = %s', p, e))
  from (values
    ('hal', 'hidden'), ('dana', 'hidden'), ('luis', 'hidden'), ('alice', 'hidden'),
    ('priya', 'hidden'), ('tom', 'hidden'), ('carla', 'hidden'), ('olga', 'hidden'),
    ('nina', 'hidden'), ('kim', 'hidden'), ('alice_revoked', 'hidden'),
    ('anon', '42501'), ('service_role', '42501'), ('api_service', '42501'), ('sm_operator', '42501')
  ) v(p, e);
select is(tests.matrix_check(p, 'app.org_branding', o, '42501'), '42501',
  format('[136 A7] matrix: %s %s app.org_branding = 42501', p, o))
  from unnest(array['hal', 'dana', 'luis', 'anon', 'api_service']) p,
       unnest(array['INSERT', 'UPDATE', 'DELETE']) o;

select * from finish();
rollback;
