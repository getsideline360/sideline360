-- 141_club_contact_email.sql  (185, tests-first; A1–A3, A6, A9, A11)
-- Pins the club contact email the later migration must add: nullable column, named CHECK, definer write,
-- staff.manage only, audit on change, two-club isolation, no direct SELECT, and the season-open gate (SM074).
-- Missing objects fail one test at a time through tests.q / tests.err.
-- Decisions: specs/185-club-contact-email (nullable, no backfill, Org Admin write, 404 not forbidden).
begin;
select plan(66);

select tests.seed_all_009();

do $$
begin
  perform tests.make_user('mona141');
  perform tests._ensure_session('mona141', 'main');
  perform tests.profile('mona141', 'Mona', 'Moss', '+14155550141');
  perform tests.become_owner();
end $$;

create function tests.ck141(p_setup text, p_sql text) returns text language sql as $f$
  select tests.rb(p_setup, format('tests.err(%L)', p_sql)) $f$;

-- ---------------------------------------------------------------------------------------------------------
-- A1. app.organization.contact_email
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select is_nullable || '/' || data_type from information_schema.columns
                     where table_schema = 'app' and table_name = 'organization' and column_name = 'contact_email'$$),
  'YES/text', '[185 A1] app.organization.contact_email exists, is nullable, and is text');
select is(tests.q($$select count(*) from app.organization where contact_email is not null$$), '0',
  '[185 A1] existing organization rows keep a null contact_email (no backfill)');
select is(tests.q($$select count(*) from pg_constraint c
                     where c.conrelid = 'app.organization'::regclass and c.conname = 'organization_contact_email_valid'$$),
  '1', '[185 A1] the CHECK is named organization_contact_email_valid');
select is((tests.q($$select pg_get_constraintdef(c.oid) from pg_constraint c
                     where c.conrelid = 'app.organization'::regclass and c.conname = 'organization_contact_email_valid'$$)
          like '%lower(contact_email)%')::text || '/' ||
          (tests.q($$select pg_get_constraintdef(c.oid) from pg_constraint c
                     where c.conrelid = 'app.organization'::regclass and c.conname = 'organization_contact_email_valid'$$)
          like '%254%')::text,
  'true/true', '[185 A1] the CHECK uses lower(contact_email) and the 254 length cap');
select is(tests.ck141('', $$update app.organization set contact_email = null where id = tests.org_id('Chargers')$$), 'none',
  '[185 A1] a null contact_email is accepted');
select is(tests.ck141('', $$update app.organization set contact_email = 'club@pgtap.example.test' where id = tests.org_id('Chargers')$$), 'none',
  '[185 A1] club@pgtap.example.test is accepted');
select is(tests.ck141('', $$update app.organization set contact_email = 'Club@Pgtap.Example.TEST' where id = tests.org_id('Chargers')$$), 'none',
  '[185 A1] mixed case is accepted because the CHECK lowercases');
select is(tests.ck141('', $$update app.organization set contact_email = 'aa@b.' || repeat('c', 249) where id = tests.org_id('Chargers')$$), 'none',
  '[185 A1] a 254-character address is accepted');
select is(tests.ck141('', $$update app.organization set contact_email = 'aa@b.' || repeat('c', 250) where id = tests.org_id('Chargers')$$), '23514',
  '[185 A1] a 255-character address is refused');
select is(tests.ck141('', $$update app.organization set contact_email = 'not-an-email' where id = tests.org_id('Chargers')$$), '23514',
  '[185 A1] an address without @ is refused');
select is(tests.ck141('', $$update app.organization set contact_email = 'club@example' where id = tests.org_id('Chargers')$$), '23514',
  '[185 A1] an address without a dot in the domain is refused');
select is(tests.ck141('', $$update app.organization set contact_email = 'club @pgtap.example.test' where id = tests.org_id('Chargers')$$), '23514',
  '[185 A1] an address with a space is refused');
select is(tests.ck141('', $$update app.organization set contact_email = '' where id = tests.org_id('Chargers')$$), '23514',
  '[185 A1] an empty address is refused');
select is(tests.q($$select has_column_privilege('authenticated', 'app.organization', 'contact_email', 'SELECT')::text
                       || '/' || has_column_privilege('anon', 'app.organization', 'contact_email', 'SELECT')::text$$),
  'false/false', '[185 A11] contact_email is not granted to authenticated or anon');
select is(tests.err_as('hal', $$select contact_email from app.organization$$), '42501',
  '[185 A11] authenticated cannot SELECT app.organization.contact_email');
select is(tests.err_as('anon', $$select contact_email from app.organization$$), '42501',
  '[185 A11] anon cannot SELECT app.organization.contact_email');

-- ---------------------------------------------------------------------------------------------------------
-- A2. app.set_organization_contact_email
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select count(*) from pg_proc p
                     where p.pronamespace = 'app'::regnamespace and p.proname = 'set_organization_contact_email'$$),
  '1', '[185 A2] app.set_organization_contact_email exists');
select is(tests.q($$select prosecdef::text from pg_proc p
                     where p.pronamespace = 'app'::regnamespace and p.proname = 'set_organization_contact_email'$$),
  'true', '[185 A2] app.set_organization_contact_email is security definer');
select is(tests.q($$select pg_get_function_arguments(p.oid) from pg_proc p
                     where p.pronamespace = 'app'::regnamespace and p.proname = 'set_organization_contact_email'$$),
  'p_org uuid, p_email text, p_expected text', '[185 A2] the signature is (p_org uuid, p_email text, p_expected text)');
select is(tests.q($$select has_function_privilege('authenticated', p.oid, 'EXECUTE')::text
                       || '/' || has_function_privilege('anon', p.oid, 'EXECUTE')::text
                       || '/' || has_function_privilege('sm_operator', p.oid, 'EXECUTE')::text
                      from pg_proc p
                     where p.pronamespace = 'app'::regnamespace and p.proname = 'set_organization_contact_email'$$),
  'true/false/false', '[185 A2] authenticated can execute it; anon and sm_operator cannot');

select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'Club-A@Pgtap.Example.TEST', null)$$),
  'none', '[185 A2] Org Admin (staff.manage) can set the email');
select is(tests.q($$select contact_email from app.organization where id = tests.org_id('Chargers')$$),
  'club-a@pgtap.example.test', '[185 A2] the stored value is lowercased');
select is(tests.q($$select count(*) from audit.entry
                     where organization_ids @> array[tests.org_id('Chargers')]
                       and after::text like '%club-a@pgtap.example.test%'$$),
  '1', '[185 A2, IV] the first set writes one audit entry whose after holds the email');
select is(tests.q($$select coalesce(before ->> 'contact_email', '<null>')
                       || '/' || coalesce(after ->> 'contact_email', '<null>')
                      from audit.entry
                     where organization_ids @> array[tests.org_id('Chargers')]
                       and action = 'org.contact_email_changed'
                       and after ->> 'contact_email' = 'club-a@pgtap.example.test'
                     order by id desc limit 1$$),
  '<null>/club-a@pgtap.example.test', '[185 A2, IV] the audit entry records before null and after the new email');

select is(tests.audit_delta_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'club-a@pgtap.example.test', 'club-a@pgtap.example.test')$$),
  '0/0/-', '[185 A2] the same value is a no-op and writes no audit row');
select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'club-a2@pgtap.example.test', 'club-a@pgtap.example.test')$$),
  'none', '[185 A2] Org Admin can change the email');
select is(tests.q($$select count(*) from audit.entry
                     where organization_ids @> array[tests.org_id('Chargers')]
                       and after::text like '%club-a2@pgtap.example.test%'$$),
  '1', '[185 A2, IV] a change writes one audit entry');
select is(tests.q($$select coalesce(before ->> 'contact_email', '<null>')
                       || '/' || coalesce(after ->> 'contact_email', '<null>')
                      from audit.entry
                     where organization_ids @> array[tests.org_id('Chargers')]
                       and action = 'org.contact_email_changed'
                       and after ->> 'contact_email' = 'club-a2@pgtap.example.test'
                     order by id desc limit 1$$),
  'club-a@pgtap.example.test/club-a2@pgtap.example.test', '[185 A2, IV] the change audit records before and after');

select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'not-an-email', 'club-a2@pgtap.example.test')$$),
  'SM009', '[185 A2] a malformed address is SM009');
select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'aa@b.' || repeat('c', 250), 'club-a2@pgtap.example.test')$$),
  'SM009', '[185 A2] an over-length address is SM009');

select is(tests.q($$select count(*) from audit.entry where organization_ids @> array[tests.org_id('Chargers')] and action = 'org.contact_email_changed'$$),
  '2', '[185 optimistic] premise: two contact-email audit rows so far');
select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'stale@pgtap.example.test', null)$$),
  'SM022', '[185 optimistic] null expected against a set value is SM022 edit_conflict');
select is(tests.q($$select contact_email from app.organization where id = tests.org_id('Chargers')$$),
  'club-a2@pgtap.example.test', '[185 optimistic] a mismatch writes no change');
select is(tests.q($$select count(*) from audit.entry where organization_ids @> array[tests.org_id('Chargers')] and action = 'org.contact_email_changed'$$),
  '2', '[185 optimistic] a mismatch writes no audit row');
select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'club-a2@pgtap.example.test', 'Club-A2@Pgtap.Example.TEST')$$),
  'none', '[185 optimistic] a normalized-equal expected value is accepted');

-- Team Manager on Chargers Gold, for this rolled-back file only.
select is(tests.q($$select count(*) from app.role where key = 'team_manager'$$) || '/' ||
          tests.err($$select ops.define_role(r.key, r.label, r.plural_label, r.description, r.scope, true, r.head_label, r.assistant_label, r.sort_order,
                                            array(select rp.permission_key from app.role_permission rp where rp.role_key = r.key))
                       from app.role r where r.key = 'team_manager'$$), '1/none',
  'machinery: team_manager is temporarily invitable so a holder can be assigned');
select is(tests.err_as('hal', format($$select * from app.create_admin_invite(tests.org_id('Chargers'), tests.uid('tm141:inv'), 'olga_tm141', 'email', 'olga@pgtap.example.test', tests.admin_token('olga_tm141'), 'team_manager', %s, null)$$,
                                    $$tests.team_id('Chargers', 'Fall 2027', '3rd–4th Gold')$$)),
  'none', 'machinery: hal invites olga as Team Manager of 3rd–4th Gold');
select is(tests.err_as('olga', $$select app.accept_admin_invite(tests.admin_token('olga_tm141'))$$), 'none',
  'machinery: olga accepts Team Manager');

-- Team Mom on Chargers Navy.
select is(tests.err_as('hal', format($$select * from app.create_admin_invite(tests.org_id('Chargers'), tests.uid('mom141:inv'), 'mona_mom141', 'email', 'mona141@pgtap.example.test', tests.admin_token('mona141'), 'team_mom', %s, null)$$,
                                    $$tests.team_id('Chargers', 'Fall 2027', '3rd–4th Navy')$$)),
  'none', 'machinery: hal invites mona141 as Team Mom of 3rd–4th Navy');
select is(tests.err_as('mona141', $$select app.accept_admin_invite(tests.admin_token('mona141'))$$), 'none',
  'machinery: mona141 accepts Team Mom');

select is(tests.err_as(who, $$select app.set_organization_contact_email(tests.org_id('Chargers'), 'denied@pgtap.example.test', 'club-a2@pgtap.example.test')$$), refused,
  '[185 A2, A9] ' || who || ' cannot set Chargers contact_email')
  from (values
    ('priya', 'SM001'),
    ('tom', 'SM001'),
    ('luis', 'SM001'),
    ('olga', 'SM001'),
    ('mona141', 'SM001'),
    ('alice', 'SM001'),
    ('carla', 'SM001'),
    ('dana', 'SM001'),
    ('anon', '42501'),
    ('sm_operator', '42501')
  ) v(who, refused);

select is(tests.err_as('hal', $$select app.set_organization_contact_email(tests.org_id('Mustangs'), 'cross@pgtap.example.test', null)$$),
  'SM001', '[185 A9] Chargers admin cannot set Mustangs contact_email');
select is(tests.q($$select contact_email is null from app.organization where id = tests.org_id('Mustangs')$$),
  'true', '[185 A9] Mustangs contact_email stays null after the refused write');
select is(tests.err_as('dana', $$select app.set_organization_contact_email(tests.org_id('Mustangs'), 'club-b@pgtap.example.test', null)$$),
  'none', '[185 A9] Mustangs admin can set Mustangs contact_email');
select is(tests.q($$select contact_email from app.organization where id = tests.org_id('Chargers')$$),
  'club-a2@pgtap.example.test', '[185 A9] Chargers keeps its own email after Mustangs is set');

-- ---------------------------------------------------------------------------------------------------------
-- A3. app.open_registration refuses a null contact email (SM074)
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select contact_email is null from app.organization where id = tests.org_id('Rams')$$),
  'true', '[185 A3] premise: Rams still has a null contact_email');
select is(tests.rb('', format($c$tests.err_as('ida', %L)$c$,
    format($o$select app.open_registration(tests.org_id('Rams'), tests.season_id('Rams', 'Reg Fall'), null, null, %L)$o$,
           tests.code('rams-185')))),
  'SM074', '[185 A3] app.open_registration refuses when contact_email is null');
select is(tests.err_as('ida', $$select app.set_organization_contact_email(tests.org_id('Rams'), 'rams@pgtap.example.test', null)$$),
  'none', '[185 A3] Rams admin sets the contact email');
select is(tests.err_as('ida', format($$select app.open_registration(tests.org_id('Rams'), tests.season_id('Rams', 'Reg Fall'), null, null, %L)$$,
                                    tests.code('rams-185'))),
  'none', '[185 A3] app.open_registration succeeds once the email is set');

select is(tests.q($$select status::text from app.registration_window w
                      join app.season s on s.id = w.season_id
                     where s.organization_id = tests.org_id('Chargers') and s.name = 'Reg Fall'$$),
  'open', '[185 A3] Chargers Reg Fall is already open');
select is(tests.rb(
    $s$update app.organization set contact_email = null where id = tests.org_id('Chargers')$s$,
    $c$tests.q($q$select status::text from app.registration_window w
                 join app.season s on s.id = w.season_id
                where s.organization_id = tests.org_id('Chargers') and s.name = 'Reg Fall'$q$)$c$),
  'open', '[185 A3] a season that is already open stays open when contact_email is null');

-- ---------------------------------------------------------------------------------------------------------
-- A6. Create paths leave contact_email null
-- ---------------------------------------------------------------------------------------------------------
select is(tests.err_as('olga', $$select app.start_club(tests.uid('club141'), 'Olga Club 141')$$), 'none',
  '[185 A6] app.start_club still inserts');
select is(tests.q($$select contact_email is null from app.organization where id = tests.uid('club141')$$), 'true',
  '[185 A6] app.start_club leaves contact_email null');
select is(tests.audit_delta_as('sm_operator', $$select ops.create_org(null, 'Emailless 141')$$), '1/0/org.created',
  '[185 A6] ops.create_org still inserts');
select is(tests.q($$select contact_email is null from app.organization where name = 'Emailless 141'$$), 'true',
  '[185 A6] ops.create_org leaves contact_email null');
select is(tests.err_as('carla', $$select app.add_league_club(tests.league_id('HCYFL'), tests.uid('leagueclub141'), 'League Club 141', true)$$), 'none',
  '[185 A6] app.add_league_club still inserts');
select is(tests.q($$select contact_email is null from app.organization where id = tests.uid('leagueclub141')$$), 'true',
  '[185 A6] app.add_league_club leaves contact_email null');

select * from finish();
rollback;
