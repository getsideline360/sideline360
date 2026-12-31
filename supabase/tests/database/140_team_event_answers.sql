-- 140_team_event_answers.sql  (156, tests-first; A1-A6; Principles I, II, V; specs/156-coach-going/brief.md "Database", "Tests first")
-- app.team_event_answers(team, event, at): going / not going / no answer for a team's event and, for those allowed, the children's names.
-- A definer read; app.event_answer's policy is unchanged.
-- World: seed_all_012 (helpers), two clubs that matter here (Chargers and Wimberley) plus Mustangs, and:
--   Chargers Navy: C1 Alpha (alice, bob), Oz adams and Mia Baker and Kit Cole and Abe baker (olga), Lu Zed (coach luis's own child).
--     Last names differ in case on purpose. Staff: head luis, assistant kendra, Team Mom amy. hal is the club's admin.
--   Chargers Gold: C4 Delta, Ed Gold (evan); head ray; Team Mom tina. Chargers White: one practice, no players.
--   Wimberley Wim: C1; head walt, admin pia.  gus: removed guardian of C1.  fay: nothing to do with any club.
-- The function is named only inside strings, so a missing function fails one check, not the file (red state).
begin;
select plan(56);

select tests.seed_all_012();

-- ---------------------------------------------------------------------------------------------------------
-- fixture, through the public commands
-- ---------------------------------------------------------------------------------------------------------
create function tests.join156(p_who text, p_first text, p_last text, p_team text) returns void language plpgsql as $f$
declare v_reg uuid := tests.uid('reg:' || p_first || ':Chargers');
begin
  perform tests.authenticate_as_adult(p_who);
  perform app.create_child(p_first, p_last, null, current_date - 3300, 'mother'::app.relationship);
  perform app.register_child(v_reg, tests.code('Chargers'), tests.child_id(p_first), '3'::app.school_grade,
                             tests.division_id('Chargers', 'Reg Fall', '3rd–4th'), 'registration.sharing.v1');
  perform tests.authenticate_as_adult('hal');
  perform app.set_registration_team(tests.org_id('Chargers'), v_reg, tests.reg_version(v_reg), tests.tm(p_team));
  perform tests.become_owner();
end $f$;
select tests.join156('olga', 'Oz', 'adams', 'Navy');
select tests.join156('olga', 'Mia', 'Baker', 'Navy');
select tests.join156('olga', 'Kit', 'Cole', 'Navy');
select tests.join156('olga', 'Abe', 'baker', 'Navy');
select tests.join156('luis', 'Lu', 'Zed', 'Navy');
select tests.join156('evan', 'Ed', 'Gold', 'Gold');

do $$
declare w record;
begin
  for w in select * from (values ('amy', 'Amy', '+14155550156'), ('tina', 'Tina', '+14155550157'), ('walt', 'Walt', '+14155550158')) t(who, first, phone) loop
    perform tests.make_user(w.who);
    perform tests._ensure_session(w.who, 'main');
    perform tests.profile(w.who, w.first, 'Moss', w.phone);
  end loop;
  perform tests.become_owner();
end $$;
select tests.add_staff('Chargers', 'hal', 'amy', 'team_mom', tests.tm('Navy'));
select tests.add_staff('Chargers', 'hal', 'tina', 'team_mom', tests.tm('Gold'));
select tests.add_staff('Wimberley', 'pia', 'walt', 'coach', tests.tm('Wim'), 'head');

-- a practice for White, the team with no players
select tests.authenticate_as_adult('hal');
select count(*) from app.add_team_events(tests.org_id('Chargers'), tests.tm('White'), 'org', tests.uid('t156:white'),
  tests.ev('practice', tests.sch_monday() + 1, '18:00', '19:30', null, 'White Field'), null);
select tests.become_owner();

-- ---------------------------------------------------------------------------------------------------------
-- machinery. The builders are called as the owner and return SQL text with literal values.
-- ---------------------------------------------------------------------------------------------------------
create function tests.p1() returns uuid language sql stable as $f$ select tests.practice_id('Navy', 1) $f$;
create function tests.wimp() returns uuid language sql stable as $f$ select tests.practice_id('Wim', 1) $f$;
create function tests.white() returns uuid language sql stable as $f$ select tests.practice_id('White', 1) $f$;
create function tests.starts156(p_event uuid) returns timestamptz language sql stable security definer set search_path = '' as $f$
  select e.starts_at from app.team_event e where e.id = p_event $f$;
create function tests.ends156(p_event uuid) returns timestamptz language sql stable security definer set search_path = '' as $f$
  select e.ends_at from app.team_event e where e.id = p_event $f$;
create function tests.as156(p_who text, p_sql text) returns text language sql stable as $f$
  select format('select tests.authenticate_as_adult(%L); %s; select tests.become_owner()', p_who, p_sql) $f$;
create function tests.say156(p_who text, p_child text, p_going boolean) returns text language sql stable as $f$
  select tests.as156(p_who, format('select app.set_event_answers(%L::uuid, %L::timestamptz, %L::jsonb)', tests.p1(), tests.starts156(tests.p1()),
           jsonb_build_array(jsonb_build_object('childId', tests.child_id(p_child), 'going', p_going)))) $f$;
-- on P1: C1, Oz and Abe go; Mia and Lu do not; Kit has no answer
create function tests.answered156() returns text language sql stable as $f$
  select concat_ws('; ', tests.say156('alice', 'C1', true), tests.say156('olga', 'Oz', true), tests.say156('olga', 'Abe', true),
                   tests.say156('olga', 'Mia', false), tests.say156('luis', 'Lu', false)) $f$;
create function tests.call156(p_team text, p_event uuid, p_at timestamptz default null) returns text language sql stable as $f$
  select format('app.team_event_answers(%L::uuid, %L::uuid%s)', tests.tm(p_team), p_event,
                case when p_at is null then '' else format(', %L::timestamptz', p_at) end) $f$;
-- What p_who is given: 'roster:going/notGoing/noAnswer names', names as '[First Last=going, ...]' in the order returned, or 'names:null';
-- '-' for no row; ERROR:<state> when the call fails.
create function tests.read156(p_who text, p_team text default 'Navy', p_event uuid default null, p_at timestamptz default null) returns text language plpgsql as $f$
begin
  return tests.q_as(p_who, format($q$
    select coalesce(string_agg(r.roster || ':' || r.going || '/' || r.not_going || '/' || r.no_answer || ' ' ||
             case when r.names is null then 'names:null'
                  else '[' || coalesce((select string_agg((n.j ->> 'firstName') || ' ' || (n.j ->> 'lastName') || '=' || coalesce(n.j ->> 'going', 'null'), ', ' order by n.i)
                                          from jsonb_array_elements(r.names) with ordinality n(j, i)), '') || ']' end, ';'), '-')
      from %s r$q$, tests.call156(p_team, coalesce(p_event, tests.p1()), p_at)));
end $f$;
-- the same, after p_setup, all rolled back
create function tests.after156(p_setup text, p_who text, p_team text default 'Navy', p_event uuid default null) returns text language plpgsql as $f$
begin
  return tests.rb(p_setup, format('tests.read156(%L, %L, %L::uuid)', p_who, p_team, coalesce(p_event, tests.p1())));
end $f$;
-- everything the coach sees of the answered P1
create function tests.full156() returns text language sql immutable as $f$
  select '6:3/2/1 [Oz adams=true, C1 Alpha=true, Abe baker=true, Mia Baker=false, Kit Cole=null, Lu Zed=false]'::text $f$;
create function tests.counts156() returns text language sql immutable as $f$ select '6:3/2/1 names:null'::text $f$;

select is(tests.q($$select string_agg(c.first_name, ',' order by c.first_name) from app.season_registration sr join app.child c on c.id = sr.child_id
                     where sr.team_id = tests.tm('Navy') and sr.status = 'active'$$), 'Abe,C1,Kit,Lu,Mia,Oz', 'premise: six children are on Navy');
select is(tests.rb(tests.answered156(), $$(select count(*) from app.event_answer where event_id = tests.p1())::text$$), '5', 'premise: five answers can be saved');

-- ---------------------------------------------------------------------------------------------------------
-- shape and grants
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select p.prosecdef::text || '/' || p.provolatile::text || '/' || coalesce((p.proconfig = array['search_path=""'])::text, '-')
                      from pg_proc p where p.oid = 'app.team_event_answers(uuid, uuid, timestamptz)'::regprocedure$$), 'true/s/true',
  'stable, security definer, empty search_path');
select is(tests.q($$select string_agg(r.n || ':' || has_function_privilege(r.n, 'app.team_event_answers(uuid, uuid, timestamptz)', 'execute')::text, ',' order by r.n)
                      from (values ('anon'), ('api_service'), ('authenticated'), ('service_role')) r(n)$$),
  'anon:false,api_service:false,authenticated:true,service_role:false', '[I] only authenticated executes it');
select is(tests.q($$select string_agg(a.name, ',' order by a.name collate "C") from pg_proc p, unnest(p.proargnames, p.proargmodes) a(name, mode)
                     where p.oid = 'app.team_event_answers(uuid, uuid, timestamptz)'::regprocedure and a.mode = 't'$$),
  'going,names,no_answer,not_going,roster,starts_at', '[II] the result has these columns and no other');

-- ---------------------------------------------------------------------------------------------------------
-- A1, A2, A3: the numbers and the names
-- ---------------------------------------------------------------------------------------------------------
select is(tests.read156('luis'), '6:0/0/6 [Oz adams=null, C1 Alpha=null, Abe baker=null, Mia Baker=null, Kit Cole=null, Lu Zed=null]',
  '[A2, A3] before anyone answers: every child on the team under no answer, in last then first name order, ignoring case');
select is(tests.after156(tests.answered156(), 'luis'), tests.full156(), '[A1, A2] answers show by name and the three numbers add to the roster');
select is(tests.rb(tests.answered156(), $$tests.q_as('luis', format('select string_agg(distinct k, '','' order by k) from %s r, jsonb_array_elements(r.names) n(j), jsonb_object_keys(n.j) k',
                     tests.call156('Navy', tests.p1())))$$), 'firstName,going,lastName', '[II] a name is first name, last name and going: no id or other field');
select is(tests.rb(tests.answered156(), $$tests.q_as('luis', format('select (r.starts_at = %L::timestamptz)::text from %s r', tests.starts156(tests.p1()), tests.call156('Navy', tests.p1())))$$),
  'true', 'starts_at is the event''s start');
select is(tests.read156('hal', 'White', tests.white()), '0:0/0/0 []', 'a team with no players: zeros and an empty list, not "no permission"');

-- ---------------------------------------------------------------------------------------------------------
-- A4, A5: who gets names, who gets numbers only
-- ---------------------------------------------------------------------------------------------------------
select is(tests.after156(tests.answered156(), w.who), tests.full156(), format('[A4] %s gets the numbers and the names', w.label))
  from (values ('kendra', 'the assistant coach'), ('hal', 'the club''s admin')) w(who, label);
select is(tests.after156(tests.answered156(), 'amy'), tests.counts156(), '[A5] a Team Mom gets the numbers and no names');
select is(tests.after156(tests.answered156() || $$; select tests.join156('amy', 'Ami', 'Moss', 'Navy')$$, 'amy'), '7:3/2/2 names:null',
  '[A5] a Team Mom with her own child on the team still gets no names');

-- club roles with one permission or the other
create function tests.role156(p_key text, variadic p_perms text[]) returns text language sql stable as $f$
  select format($s$select ops.define_role(%L, 'Reader', 'Readers', 'Reads', 'org', true, null, null, 90::smallint, %L::app.permission_key[]);
                   select tests.add_staff('Chargers', 'hal', 'fay', %L, null, null, %L)$s$, p_key, array['season_setup.read']::text[] || p_perms, p_key, 'fay_' || p_key) $f$;
select is(tests.rb(tests.role156('schedreader', 'schedules.read'),
                   $$tests.q_as('fay', 'select authz.has_permission(tests.org_id(''Chargers''), ''schedules.read'')::text || ''/'' || authz.has_permission(tests.org_id(''Chargers''), ''registrations.read'')::text')$$),
  'true/false', 'premise: an admin role that reads schedules and not registrations');
select is(tests.after156(tests.answered156() || '; ' || tests.role156('schedreader', 'schedules.read'), 'fay'), tests.counts156(),
  '[A4] an admin without registrations.read gets the numbers only');
select is(tests.after156(tests.answered156() || '; ' || tests.role156('regreader', 'registrations.read'), 'fay'), '-',
  '[A4, I] registrations.read without schedules.read gives nothing');
select is(tests.after156(tests.answered156() || '; ' || tests.role156('bothreader', 'schedules.read', 'registrations.read'), 'fay'), tests.full156(),
  '[A4] both permissions on the club give the names');

-- ---------------------------------------------------------------------------------------------------------
-- A4, Principle I: everyone else gets no row
-- ---------------------------------------------------------------------------------------------------------
select is(tests.read156('ray', 'Gold', tests.game_id('Gold')), '2:0/0/2 [C4 Delta=null, Ed Gold=null]', 'premise: the other team''s coach reads his own team');
select is(tests.read156('tina', 'Gold', tests.game_id('Gold')), '2:0/0/2 names:null', 'premise: the other team''s Team Mom reads her own');
select is(tests.read156('walt', 'Wim', tests.wimp()), '1:0/0/1 [C1 Alpha=null]', 'premise: the other club''s coach reads his own team');
select is(tests.read156('pia', 'Wim', tests.wimp()), '1:0/0/1 [C1 Alpha=null]', 'premise: the other club''s admin reads its own team');

select is(tests.after156(tests.answered156(), w.who), '-', format('[A4] %s gets no row', w.label))
  from (values ('alice', 'a parent on the team'), ('bob', 'a co-guardian on the team'), ('olga', 'another family on the team'),
               ('evan', 'another team''s parent'), ('ray', 'another team''s coach'), ('tina', 'another team''s Team Mom'),
               ('walt', 'another club''s coach'), ('pia', 'another club''s admin'), ('dana', 'another club''s admin and parent'),
               ('gus', 'a removed guardian'), ('fay', 'an adult with nothing to do with any club')) w(who, label);
select is(tests.after156(tests.answered156() || $$; select tests.join156('ray', 'Rae', 'Dawson', 'Navy')$$, 'ray'), '-',
  '[A4] another team''s coach with a child on this team gets no row');

create function tests.unassign156(p_who text) returns text language sql stable as $f$
  select tests.as156('hal', coalesce((select format('select app.unassign_staff(tests.org_id(''Chargers''), %L::uuid, %s)', a.id, a.version)
           from app.team_assignment a where a.adult_id = tests.uid(p_who) and a.team_id = tests.tm('Navy') and a.status = 'active'), 'select 1/0')) $f$;
select is(tests.after156(tests.answered156() || '; ' || tests.unassign156(w.who), w.who), '-', format('[A4] %s whose assignment ended gets no row', w.label))
  from (values ('kendra', 'a coach'), ('amy', 'a Team Mom')) w(who, label);
select is(tests.q($$select ('app.team_event_answers(uuid, uuid, timestamptz)'::regprocedure is not null)::text$$) || '/' ||
          tests.err_as('anon', 'select * from ' || tests.call156('Navy', tests.p1())), 'true/42501', '[A4] a signed-out caller cannot run it');

-- the event must be on the team asked about
select is(tests.read156(w.who, 'Navy', w.ev), '-', format('[A6, I] %s', w.label))
  from (values ('luis', tests.game_id('Gold'), 'another team''s event gives no row'),
               ('hal', tests.game_id('Gold'), 'even to the admin who may read both teams'),
               ('hal', tests.wimp(), 'another club''s event gives no row'),
               ('luis', tests.uid('t156:nothing'), 'an unknown event gives no row')) w(who, ev, label);
-- nor can a reader of one team reach another through the team id
select is(tests.read156(w.who, w.team, w.ev), '-', format('[I] %s', w.label))
  from (values ('luis', 'Gold', tests.game_id('Gold'), 'a coach cannot ask for another team of the club'),
               ('hal', 'Wim', tests.wimp(), 'an admin cannot ask for another club''s team'),
               ('pia', 'Navy', tests.p1(), 'nor the other way round'),
               ('walt', 'Wim', tests.p1(), 'another club''s coach cannot reach the event through his own team'),
               ('pia', 'Wim', tests.p1(), 'nor can its admin')) w(who, team, ev, label);

-- ---------------------------------------------------------------------------------------------------------
-- A2, A6: withdrawn and moved children, cancelled and ended events, a new time
-- ---------------------------------------------------------------------------------------------------------
select is(tests.after156(tests.answered156() || '; ' || tests.as156('alice', $$select app.withdraw_registration(tests.rid('C1'))$$), 'luis'),
  '5:2/2/1 [Oz adams=true, Abe baker=true, Mia Baker=false, Kit Cole=null, Lu Zed=false]', '[A2] a withdrawn child is neither counted nor named');
select is(tests.after156(tests.answered156() || '; ' || tests.as156('hal', $$select app.set_registration_team(tests.org_id('Chargers'), tests.rid('C1'), tests.reg_version(tests.rid('C1')), tests.tm('Gold'))$$), 'hal'),
  '5:2/2/1 [Oz adams=true, Abe baker=true, Mia Baker=false, Kit Cole=null, Lu Zed=false]', '[A2] a child moved to another team is neither counted nor named');
select is(tests.after156(tests.answered156() || '; ' || tests.as156('hal', tests.sql_cancel('Chargers', tests.p1(), 'org', 'weather')), w.who), '-',
  format('[A6] a cancelled event gives %s no row', w.who))
  from (values ('luis'), ('hal'), ('amy')) w(who);
select is(tests.rb(tests.answered156(), $$tests.read156('luis', 'Navy', tests.p1(), tests.ends156(tests.p1()))$$), '-', '[A6] an event that has ended at p_at gives no row');
select is(tests.rb(tests.answered156(), $$tests.read156('luis', 'Navy', tests.p1(), tests.ends156(tests.p1()) - interval '1 second')$$), tests.full156(),
  '[A6] one that has started and not ended still has its row');
select is(tests.rb($$select set_config('tests.past156', tests.past_event('Navy')::text, true)$$,
                   $$tests.read156('hal', 'Navy', current_setting('tests.past156')::uuid)$$), '-', '[A6] p_at defaults to now: a past event gives no row');
select is(tests.after156(tests.answered156() || '; ' || tests.as156('hal', tests.sql_change('Chargers', tests.p1(), 'org', '{"startTime":"17:00"}')), 'luis'),
  '6:0/0/6 [Oz adams=null, C1 Alpha=null, Abe baker=null, Mia Baker=null, Kit Cole=null, Lu Zed=null]', '[A6] a new start time puts everyone under no answer');

-- Security review (156): the coach's gate drops an archived season's teams; pinned here so a change to that gate can't open the names.
select is(tests.rb($$update app.season set archived_at = now(), archived_by_adult_id = tests.uid('hal') where id = (select t.season_id from app.team t where t.id = tests.tm('Navy'))$$,
                   $$tests.read156('luis', 'Navy', tests.p1())$$), '-', '[A4] once the season is archived its coach gets no row');

select * from finish();
rollback;
