-- 137_event_answers.sql  (146, tests-first; A2-A6; Principle I, II, V; specs/146-going-not-going/brief.md "Database", "Tests first")
-- app.event_answer (event, child, going) is written only by app.set_event_answers and read by the child's active guardians.
-- World: seed_all_011 (helpers, 011 header) plus olga's child Oz on Chargers Navy, so there is ANOTHER FAMILY ON THE SAME TEAM.
--   alice: guardian of C1 (Navy, Wim) and C4 (Gold). bob: co-guardian of C1. gus: removed guardian of C1. dana: another club (C3, Mustangs),
--   and an admin there. luis: head coach of Navy. hal: Chargers admin. olga: guardian of Oz (Navy).
-- Navy events: P1, P2 (cancelled), a game, P3, P4. Gold: one game. All are about two months ahead.
-- Every object of the feature is named inside a string, so a missing table or function fails one check, not the file (red state).
begin;
select plan(81);

select tests.seed_all_011();

-- ---------------------------------------------------------------------------------------------------------
-- fixture: olga's child Oz, registered and put on Navy through the public commands
-- ---------------------------------------------------------------------------------------------------------
select tests.authenticate_as_adult('olga');
select app.create_child('Oz', 'Other', null, current_date - 3300, 'mother'::app.relationship);
select app.register_child(tests.uid('reg:Oz:Chargers'), tests.code('Chargers'), tests.child_id('Oz'), '3'::app.school_grade,
                          tests.division_id('Chargers', 'Reg Fall', '3rd–4th'), 'registration.sharing.v1');
select tests.authenticate_as_adult('hal');
select app.set_registration_team(tests.org_id('Chargers'), tests.uid('reg:Oz:Chargers'), tests.reg_version(tests.uid('reg:Oz:Chargers')), tests.tm('Navy'));
select tests.become_owner();

-- ---------------------------------------------------------------------------------------------------------
-- machinery (lives only in this transaction). The builders are called as the owner and return SQL text with literal values.
-- ---------------------------------------------------------------------------------------------------------
create function tests.p1() returns uuid language sql stable as $f$ select tests.practice_id('Navy', 1) $f$;
create function tests.p3() returns uuid language sql stable as $f$ select tests.practice_id('Navy', 3) $f$;
create function tests.starts137(p_event uuid) returns timestamptz language sql stable security definer set search_path = '' as $f$
  select e.starts_at from app.team_event e where e.id = p_event $f$;
-- [{"childId","going"}] from pairs: tests.a137('C1', 'true', 'C4', 'false')
create function tests.a137(variadic p text[]) returns jsonb language sql stable as $f$
  select jsonb_agg(jsonb_build_object('childId', tests.child_id(p[i]), 'going', p[i + 1]::boolean) order by i)
    from generate_series(1, cardinality(p), 2) i $f$;
-- the command; p_at null = the event's stored start
create function tests.set137(p_event uuid, p_answers jsonb, p_at timestamptz default null) returns text language sql stable as $f$
  select format('select app.set_event_answers(%L::uuid, %L::timestamptz, %L::jsonb)', p_event, coalesce(p_at, tests.starts137(p_event)), p_answers) $f$;
-- a setup statement: p_sql as p_who
create function tests.as137(p_who text, p_sql text) returns text language sql stable as $f$
  select format('select tests.authenticate_as_adult(%L); %s; select tests.become_owner()', p_who, p_sql) $f$;
-- alice says C1 goes and C4 does not (P1 and the Gold game); olga says Oz goes to P1
create function tests.answered137() returns text language sql stable as $f$
  select tests.as137('alice', tests.set137(tests.p1(), tests.a137('C1', 'true')) || '; ' || tests.set137(tests.game_id('Gold'), tests.a137('C4', 'false')))
         || '; ' || tests.as137('olga', tests.set137(tests.p1(), tests.a137('Oz', 'true'))) $f$;
-- the stored rows (owner read), 'child:going' sorted, for one event
create function tests.rows137(p_event uuid) returns text language plpgsql as $f$
begin
  return tests.q(format($q$select coalesce(string_agg(c.first_name || ':' || a.going, ',' order by c.first_name), '-')
                             from app.event_answer a join app.child c on c.id = a.child_id where a.event_id = %L$q$, p_event));
end $f$;
-- what p_who can select from the table for one event, as 'child:going' (names resolved by id, so child RLS does not hide a leaked row)
create function tests.sees137(p_who text, p_event uuid) returns text language plpgsql as $f$
begin
  return tests.q_as(p_who, format($q$select coalesce(string_agg(n.name || ':' || a.going, ',' order by n.name), '-')
                                       from app.event_answer a
                                       left join (values (%L::uuid, 'C1'), (%L::uuid, 'C4'), (%L::uuid, 'Oz')) n(id, name) on n.id = a.child_id
                                      where a.event_id = %L$q$, tests.child_id('C1'), tests.child_id('C4'), tests.child_id('Oz'), p_event));
end $f$;
-- `going` of one child in the family read of p_who: 'true', 'false', 'null' or 'absent' (no such key)
create function tests.going137(p_who text, p_event uuid, p_child text) returns text language plpgsql as $f$
begin
  return tests.q_as(p_who, format($q$select coalesce((c.j -> 'going')::text, 'absent') from app.my_family_events(null, null, 100) f,
                                       jsonb_array_elements(f.children) c(j) where f.id = %L and c.j ->> 'id' = %L$q$, p_event, tests.child_id(p_child)));
end $f$;
-- p_who's attempt to set p_answers on an event: 'SQLSTATE|rows stored afterwards', after p_setup, all rolled back
create function tests.try137(p_who text, p_event uuid, p_answers jsonb, p_setup text default 'select 1', p_at timestamptz default null) returns text language plpgsql as $f$
begin
  return tests.rb(p_setup, format('tests.err_as(%L, %L) || ''|'' || tests.rows137(%L)', p_who, tests.set137(p_event, p_answers, p_at), p_event));
end $f$;

select is(tests.q($$select count(*) from app.season_registration where team_id = tests.tm('Navy') and status = 'active' and child_id in (tests.child_id('C1'), tests.child_id('Oz'))$$), '2',
  'premise: C1 and Oz, of two families, are both on Navy');
select is(tests.q($$select (tests.starts137(tests.p1()) > now() and tests.starts137(tests.p3()) > now() and tests.p1() <> tests.p3())::text$$), 'true',
  'premise: two different Navy practices, both ahead');

-- ---------------------------------------------------------------------------------------------------------
-- shape, grants
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select relrowsecurity::text from pg_class where oid = 'app.event_answer'::regclass$$), 'true', '[I] RLS is on');
select is(tests.q($$select has_table_privilege('authenticated', 'app.event_answer', 'SELECT')::text$$), 'true', 'authenticated may select');
select is(tests.q($$select count(*) from (values ('anon'), ('authenticated'), ('service_role'), ('api_service')) r(n)
                     cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(v)
                    where has_table_privilege(r.n, 'app.event_answer', p.v)$$), '0', '[I] no role writes the table directly');
select is(tests.q($$select count(*) from (values ('anon'), ('service_role'), ('api_service')) r(n) where has_table_privilege(r.n, 'app.event_answer', 'SELECT')$$), '0',
  '[I] only authenticated reads it');
select is(tests.q($$select p.prosecdef::text || '/' || coalesce((p.proconfig = array['search_path=""'])::text, '-') from pg_proc p
                     where p.oid = 'app.set_event_answers(uuid, timestamptz, jsonb)'::regprocedure$$), 'true/true', 'the command is security definer with an empty search_path');
select is(tests.q($$select has_function_privilege('authenticated', 'app.set_event_answers(uuid, timestamptz, jsonb)', 'execute')::text$$), 'true', 'authenticated executes it');
select is(tests.q($$select count(*) from (values ('anon'), ('service_role'), ('api_service')) r(n)
                    where has_function_privilege(r.n, 'app.set_event_answers(uuid, timestamptz, jsonb)', 'execute')$$), '0', 'nobody else executes it');
select is(tests.q($$select string_agg(confdeltype::text, '') from pg_constraint where conrelid = 'app.event_answer'::regclass and contype = 'f'$$), 'cc',
  'both foreign keys (event and child) cascade on delete');

-- ---------------------------------------------------------------------------------------------------------
-- A2: guardian and co-guardian write and read
-- ---------------------------------------------------------------------------------------------------------
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true')), 'none|C1:true', '[A2] a guardian answers');
select is(tests.try137('bob', tests.p1(), tests.a137('C1', 'false')), 'none|C1:false', '[A2] a co-guardian answers');
select is(tests.try137('bob', tests.p1(), tests.a137('C1', 'false'), tests.answered137()), 'none|C1:false,Oz:true',
  '[A2] a co-guardian changes what the other set; one row per child, another family''s row untouched');
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true'), tests.answered137()), 'none|C1:true,Oz:true', '[A2] the same answer again changes nothing');
select is(tests.rb(tests.answered137(), $$tests.sees137('alice', tests.p1())$$), 'C1:true', '[A2, A3] alice reads her child''s row only, not Oz''s');
select is(tests.rb(tests.answered137(), $$tests.sees137('bob', tests.p1())$$), 'C1:true', '[A2] the co-guardian reads it');
select is(tests.rb(tests.answered137(), $$tests.sees137('olga', tests.p1())$$), 'Oz:true', '[A3] the other family on the team reads only its own child''s row');
select is(tests.rb(tests.answered137(), $$tests.sees137('bob', tests.game_id('Gold'))$$), '-', '[A3] bob does not read C4, who is not his child');

select is(tests.going137('alice', tests.p1(), 'C1'), 'null', '[A2] the family read: going is null before anyone answers');
select is(tests.rb(tests.answered137(), $$tests.going137('bob', tests.p1(), 'C1')$$), 'true', '[A2] the family read: true, for the co-guardian');
select is(tests.rb(tests.answered137(), $$tests.going137('alice', tests.game_id('Gold'), 'C4')$$), 'false', '[A2] the family read: false');
select is(tests.rb(tests.answered137(), $$tests.going137('alice', tests.p3(), 'C1')$$), 'null', '[A2] an answer belongs to one event only');

-- ---------------------------------------------------------------------------------------------------------
-- A3: everyone else can neither read nor write. SM001 and nothing stored.
-- ---------------------------------------------------------------------------------------------------------
select is(tests.rb(tests.answered137(), format($$tests.sees137(%L, tests.p1())$$, w.who)), w.want, format('[A3] %s reads no answer of C1''s', w.label))
  from (values ('dana', '-', 'a family and admin of another club'), ('gus', '-', 'a removed guardian'), ('luis', '-', 'the team''s head coach'),
               ('hal', '-', 'the club''s admin')) w(who, want, label);
select is(tests.try137(w.who, tests.p1(), tests.a137('C1', 'false'), tests.answered137()), 'SM001|C1:true,Oz:true', format('[A3] %s cannot change C1''s answer', w.label))
  from (values ('olga', 'another family on the team'), ('dana', 'a family and admin of another club'), ('gus', 'a removed guardian'),
               ('luis', 'the team''s head coach'), ('hal', 'the club''s admin')) w(who, label);
select is(tests.try137(w.who, tests.p1(), tests.a137('C1', 'true')), 'SM001|-', format('[A3] %s cannot answer first for C1', w.label))
  from (values ('olga', 'another family on the team'), ('dana', 'another club'), ('gus', 'a removed guardian'), ('luis', 'a coach'), ('hal', 'an admin')) w(who, label);

select is(tests.rb(tests.answered137() || '; ' || tests.as137('alice', $$select app.remove_guardian(tests.gship_id('C1', 'bob'))$$), $$tests.sees137('bob', tests.p1())$$), '-',
  '[A3, V] a guardian removed after answering stops reading at once');
select is(tests.try137('bob', tests.p1(), tests.a137('C1', 'false'),
                       tests.answered137() || '; ' || tests.as137('alice', $$select app.remove_guardian(tests.gship_id('C1', 'bob'))$$)), 'SM001|C1:true,Oz:true',
  '[A3, V] ... and stops writing');
select is(tests.rb(tests.answered137() || '; ' || tests.as137('alice', $$select app.remove_guardian(tests.gship_id('C1', 'bob'))$$),
                   format($$tests.q_as('bob', %L)$$, format('select count(*) from app.my_family_events(null, null, 100) f, jsonb_array_elements(f.children) c(j) where c.j ->> ''id'' = %L',
                                                          tests.child_id('C1')))), '0',
  '[A3, V] a removed guardian gets no event, so no going, for that child from the family read');

-- signed out: no grant at all (the existence check keeps these from passing before the feature does)
select is(tests.q($$select 'app.event_answer'::regclass::text$$) || '/' || tests.err_as('anon', 'select * from app.event_answer'), 'app.event_answer/42501',
  '[A3] a signed-out caller cannot read the table');
select is(tests.q($$select ('app.set_event_answers(uuid, timestamptz, jsonb)'::regprocedure is not null)::text$$) || '/' ||
          tests.err_as('anon', tests.set137(tests.p1(), tests.a137('C1', 'true'))), 'true/42501', '[A3] a signed-out caller cannot run the command');

select is(tests.err_as('alice', format('insert into app.event_answer (event_id, child_id, going) values (%L, %L, true)', tests.p1(), tests.child_id('C1'))), '42501',
  '[I] a guardian cannot insert directly');
select is(tests.rb(tests.answered137(), $$tests.err_as('alice', 'update app.event_answer set going = false')$$), '42501', '[I] a guardian cannot update directly');
select is(tests.rb(tests.answered137(), $$tests.err_as('alice', 'delete from app.event_answer')$$), '42501', '[I] a guardian cannot delete directly');

-- ---------------------------------------------------------------------------------------------------------
-- A3, A4: the whole list or nothing
-- ---------------------------------------------------------------------------------------------------------
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true', 'Oz', 'false')), 'SM001|-', '[A3] one child not the caller''s refuses the whole list');
select is(tests.try137('alice', tests.p1(), tests.a137('Oz', 'false', 'C1', 'true')), 'SM001|-', '[A3] ... whatever the order');
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true', 'C4', 'true')), 'SM001|-', '[A4] one child not on the event''s team refuses the whole list');
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'false', 'C4', 'false'), tests.answered137()), 'SM001|C1:true,Oz:true',
  '[A4] ... and leaves earlier answers as they were');
-- C4 moved onto Navy: the event is shared by two of alice's children
create function tests.shared137() returns text language sql stable as $f$
  select tests.as137('hal', $q$select app.set_registration_team(tests.org_id('Chargers'), tests.rid('C4'), tests.reg_version(tests.rid('C4')), tests.tm('Navy'))$q$) $f$;
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true', 'C4', 'false'), tests.shared137()), 'none|C1:true,C4:false', '[A4] siblings on one team are answered in one call');
select is(tests.try137('bob', tests.p1(), tests.a137('C1', 'true', 'C4', 'true'), tests.shared137()), 'SM001|-', '[A3] a guardian of one sibling cannot answer for both');
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true'),
                       tests.as137('alice', $$select app.withdraw_registration(tests.rid('C1'))$$)), 'SM001|-',
  '[A3] a child whose registration on the team was withdrawn cannot be answered for');

-- the refusal does not say which check failed
select is((select (x.gone = x.other and x.gone like 'SM001:%')::text || case when x.gone like 'SM001:%' then '' else ' ' || x.gone end
             from (select tests.err_detail_as('alice', format('select app.set_event_answers(%L::uuid, now(), %L::jsonb)', tests.uid('t137:nothing'), tests.a137('C1', 'true'))) as gone,
                          tests.err_detail_as('dana', tests.set137(tests.p1(), tests.a137('C1', 'true'))) as other) x), 'true',
  '[A3] a missing event and a child that is not yours are refused identically');
select is(tests.err_as('alice', format('select app.set_event_answers(%L::uuid, now(), %L::jsonb)', tests.uid('t137:nothing'), tests.a137('C1', 'true'))), 'SM001',
  '[A3] a missing event is SM001');

-- ---------------------------------------------------------------------------------------------------------
-- bad lists: SM009, nothing stored
-- ---------------------------------------------------------------------------------------------------------
select is(tests.rb('select 1', format($$tests.err_as('alice', %L) || '|' || tests.rows137(tests.p1())$$,
            format('select app.set_event_answers(%L::uuid, %L::timestamptz, %s)', tests.p1(), tests.starts137(tests.p1()), b.arg))),
          'SM009|-', format('[A4] %s is SM009', b.label))
  from (values ('''[]''::jsonb', 'an empty list'),
               ('null::jsonb', 'no list'),
               ('''{}''::jsonb', 'an object'),
               ('''[1]''::jsonb', 'an item that is not an object'),
               (quote_literal('[{"going":true}]') || '::jsonb', 'an item with no child'),
               (quote_literal('[{"childId":"nope","going":true}]') || '::jsonb', 'a child id that is not one'),
               (quote_literal(jsonb_build_array(jsonb_build_object('childId', tests.child_id('C1')))::text) || '::jsonb', 'an item with no answer'),
               (quote_literal(jsonb_build_array(jsonb_build_object('childId', tests.child_id('C1'), 'going', 'maybe'))::text) || '::jsonb', 'an answer that is not yes or no'),
               (quote_literal(tests.a137('C1', 'true', 'C1', 'false')::text) || '::jsonb', 'a repeated child')) b(arg, label);

select is(tests.try137('alice', tests.p1(), (select jsonb_agg(jsonb_build_object('childId', tests.uid('t137:many' || i), 'going', true))
                                                from generate_series(1, 21) i)), 'SM009|-', '[A4] a list of more than 20 is SM009');

-- ---------------------------------------------------------------------------------------------------------
-- A6: cancelled, started and stale calls
-- ---------------------------------------------------------------------------------------------------------
select is(tests.try137('alice', tests.event_id('Navy', 2), tests.a137('C1', 'true')), 'SM050|-', '[A6] a cancelled event is SM050');
select is(tests.try137('dana', tests.event_id('Navy', 2), tests.a137('C1', 'true')), 'SM001|-', '[A3] an outsider learns nothing about a cancelled event');
select is(tests.rb('select tests.past_event(''Navy'')',
                   $$tests.err_as('alice', tests.set137(tests.event_id('Navy', 1), tests.a137('C1', 'true'))) || '|' || tests.rows137(tests.event_id('Navy', 1))$$), 'SM049|-',
  '[A6] an event that is over is SM049');
-- starts_at = now() exactly (the boundary), set past the derive trigger
create function tests.startnow137() returns text language sql stable as $f$
  select format('set local session_replication_role = replica; update app.team_event set starts_at = now() where id = %L; set local session_replication_role = origin', tests.p1()) $f$;
select is(tests.rb(tests.startnow137(), $$tests.err_as('alice', tests.set137(tests.p1(), tests.a137('C1', 'true'))) || '|' || tests.rows137(tests.p1())$$), 'SM049|-',
  '[A6] an event starting this instant is locked (starts_at <= now())');
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'true'), 'select 1', tests.starts137(tests.p1()) - interval '1 hour'), 'SM022|-',
  '[A7] a start time other than the stored one is SM022');
select is(tests.try137('alice', tests.p1(), tests.a137('C1', 'false'), tests.answered137(), tests.starts137(tests.p1()) + interval '1 hour'), 'SM022|C1:true,Oz:true',
  '[A7] ... and keeps the stored answers');
select is(tests.try137('dana', tests.p1(), tests.a137('C1', 'true'), 'select 1', tests.starts137(tests.p1()) - interval '1 hour'), 'SM001|-',
  '[A3] an outsider with a stale time still gets SM001');

-- ---------------------------------------------------------------------------------------------------------
-- A5: a new date or start time clears that event's answers; other edits keep them
-- ---------------------------------------------------------------------------------------------------------
-- alice and olga answer P1 and P3, then hal changes P1 by p_patch (or runs p_sql); the check reads 'P1|P3'
create function tests.after137(p_then text) returns text language plpgsql as $f$
begin
  return tests.rb(tests.answered137() || '; ' || tests.as137('alice', tests.set137(tests.p3(), tests.a137('C1', 'false'))) || '; ' || tests.as137('hal', p_then),
                  format($q$tests.rows137(%L) || '|' || tests.rows137(%L)$q$, tests.p1(), tests.p3()));
end $f$;
select is(tests.after137('select 1'), 'C1:true,Oz:true|C1:false', 'premise: both practices are answered');
select is(tests.after137(tests.sql_change('Chargers', tests.p1(), 'org', '{"startTime":"17:00"}')), '-|C1:false', '[A5] a new start time clears that event''s answers only');
select is(tests.after137(tests.sql_change('Chargers', tests.p1(), 'org', jsonb_build_object('date', (tests.sch_monday() + 2)::text))), '-|C1:false',
  '[A5] a new date clears that event''s answers only');
select is(tests.after137(tests.sql_change('Chargers', tests.p1(), 'org', k.patch)), 'C1:true,Oz:true|C1:false', format('[A5] a new %s keeps the answers', k.label))
  from (values ('{"location":"Elsewhere"}'::jsonb, 'place'), ('{"arriveTime":"17:30"}', 'arrive time'), ('{"endTime":"20:00"}', 'end time'), ('{"notes":"Bring water"}', 'note')) k(patch, label);
select is(tests.after137(tests.sql_cancel('Chargers', tests.p1(), 'org', 'weather')), 'C1:true,Oz:true|C1:false', '[A5] cancelling does not change the start: the answers stay');
select is(tests.after137(tests.sql_delete('Chargers', tests.p1(), 'org')), '-|C1:false', 'deleting an event removes its answers');
select is(tests.rb(tests.answered137() || '; ' || tests.as137('hal', tests.sql_change('Chargers', tests.p1(), 'org', '{"startTime":"17:00"}')),
                   $$tests.going137('alice', tests.p1(), 'C1')$$), 'null', '[A5] the family read shows the moved event as not answered');
select is(tests.rb(tests.answered137() || '; ' || tests.as137('hal', tests.sql_change('Chargers', tests.p1(), 'org', '{"startTime":"17:00"}')),
                   $$tests.err_as('alice', tests.set137(tests.p1(), tests.a137('C1', 'false'))) || '|' || tests.rows137(tests.p1())$$), 'none|C1:false',
  '[A5] ... and can be answered again for the new time');

select * from finish();
rollback;
