-- 139_team_mom.sql  (158, tests-first; A1-A7; Principles I, II, IV, V, VI, VII; specs/158-team-mom-chat/brief.md "Database", "Tests first")
-- The role `team_mom` is seeded by migration 105, never by this file. It adds one fact to a role (`app.role.coaching`) and one to a post
-- (`app.chat_post.sender_coaching`), which app.chat_member_rooms, app.chat_member_place and app.chat_people return as `coaching`.
-- World: seed_all_012 (helpers) plus three Team Moms, each invited the ordinary way:
--   amy  Chargers 'Reg Fall' 3rd-4th Navy (club A). She also has her own child, Ami, on Navy (A6).
--   tina Chargers Gold (another team of her club).   mona Wimberley Wim (another club, admin pia).
--   Navy: head luis, assistant kendra, families alice and bob; hal is Chargers admin. fay is an adult with nothing to do with the club.
-- Nothing is taken on trust from a refusal: each "she cannot" comes with someone, or something, that works.
-- New columns and the role are named only inside strings, so a missing one fails one check, not the file (red state).
begin;
select plan(47);

select tests.seed_all_012();

-- ---------------------------------------------------------------------------------------------------------
-- fixture
-- ---------------------------------------------------------------------------------------------------------
do $$
declare w record;
begin
  for w in select * from (values ('amy', 'Amy', '+14155550139'), ('tina', 'Tina', '+14155550140'),
                                  ('mona', 'Mona', '+14155550141'), ('tori', 'Tori', '+14155550142')) t(who, first, phone) loop
    perform tests.make_user(w.who);
    perform tests._ensure_session(w.who, 'main');
    perform tests.profile(w.who, w.first, 'Moss', w.phone);
  end loop;
  perform tests.become_owner();
end $$;

-- each stage is rolled back and reported as a comment when it fails, so the checks below fail one by one
create function tests.stage139(p_name text, p_sql text) returns text language plpgsql as $f$
declare v_state text; v_msg text;
begin
  begin
    execute p_sql;
    perform tests.become_owner();
  exception when others then
    get stacked diagnostics v_msg = message_text;
    v_state := sqlstate;
    perform tests.become_owner();
    return '# 158 ' || p_name || ' FAILED (' || v_state || '): ' || replace(v_msg, E'\n', ' ');
  end;
  return '# 158 ' || p_name || ' done';
end $f$;

select tests.stage139('Team Moms', $s$
  select tests.add_staff('Chargers', 'hal', 'amy', 'team_mom', tests.tm('Navy'));
  select tests.add_staff('Chargers', 'hal', 'tina', 'team_mom', tests.tm('Gold'));
  select tests.add_staff('Wimberley', 'pia', 'mona', 'team_mom', tests.tm('Wim'))$s$);
select tests.stage139('her post', $s$select tests.chat_send('amy', 'Navy', 'Snack list is up')$s$);
select tests.stage139('her child', $s$
  select tests.authenticate_as_adult('amy');
  select app.create_child('Ami', 'Moss', null, current_date - 3300, 'mother'::app.relationship);
  select app.register_child(tests.uid('reg:Ami:Chargers'), tests.code('Chargers'), tests.child_id('Ami'), '3'::app.school_grade,
                            tests.division_id('Chargers', 'Reg Fall', '3rd–4th'), 'registration.sharing.v1')$s$);

create function tests.navy139() returns uuid language sql stable as $f$ select tests.chat_team('Navy') $f$;
-- what p_who gets of a room: header rows / posts / people / event answers for the team's first practice
create function tests.room139(p_who text, p_team text) returns text language sql as $f$
  select concat_ws('/',
    tests.q_as(p_who, format('select count(*) from app.chat_room_header(tests.chat_team(%L))', p_team)),
    tests.q_as(p_who, format($q$select count(*) from app.chat_posts(tests.chat_team(%L), null::bigint, null::bigint, null::uuid, 'latest', 100, now())$q$, p_team)),
    tests.q_as(p_who, format('select count(*) from app.chat_room_people(tests.chat_team(%L))', p_team)),
    tests.q_as(p_who, format('select count(*) from app.chat_event_answers(tests.chat_team(%L), array[tests.practice_id(%L, 1)])', p_team, p_team))) $f$;
-- 'none' when she gets nothing at all of a room
create function tests.nothing139(p_who text, p_team text) returns text language sql as $f$
  select case when tests.room139(p_who, p_team) = '0/0/0/0' then 'none' else tests.room139(p_who, p_team) end $f$;
create function tests.send_sql139(p_team text) returns text language sql as $f$
  select format('select app.send_chat_post(tests.chat_team(%L), gen_random_uuid(), ''hello'', null, ''{}''::uuid[])', p_team) $f$;
-- a post about the team's first practice, so its room has an event card to answer
create function tests.about139(p_who text, p_team text) returns text language sql as $f$
  select format($q$select tests.authenticate_as_adult(%L); select app.send_chat_post(tests.chat_team(%L), gen_random_uuid(), 'Who is in?', null, '{}'::uuid[], tests.practice_id(%L, 1)); select tests.become_owner()$q$,
                p_who, p_team, p_team) $f$;
-- a coaching flag from one of the three membership functions: 'true', 'false', 'null', or ERROR:<state>; '<null>' for no row
create function tests.flag139(p_fn text, p_who text, p_team text default 'Navy') returns text language sql as $f$
  select tests.q(case p_fn
    when 'rooms'  then format('select coalesce(coaching::text, ''null'') from app.chat_member_rooms(tests.uid(%L)) where team_id = tests.chat_team(%L)', p_who, p_team)
    when 'place'  then format('select coalesce(coaching::text, ''null'') from app.chat_member_place(tests.chat_team(%L), tests.uid(%L))', p_team, p_who)
    when 'people' then format('select coalesce(coaching::text, ''null'') from app.chat_people(tests.chat_team(%L)) where adult_id = tests.uid(%L)', p_team, p_who)
  end) $f$;
-- what a post stored: place/tag/coaching
create function tests.stored139(p_post uuid) returns text language sql as $f$
  select tests.q(format('select sender_place::text || ''/'' || coalesce(sender_tag, ''null'') || ''/'' || coalesce(sender_coaching::text, ''null'') from app.chat_post where id = %L', p_post)) $f$;
-- a role redefined with everything as it is except its label
create function tests.relabel139(p_key text, p_label text) returns text language sql as $f$
  select format($q$select ops.define_role(r.key, %L, r.plural_label, r.description, r.scope, r.invitable, r.head_label, r.assistant_label, r.sort_order,
                     array(select rp.permission_key from app.role_permission rp where rp.role_key = r.key)) from app.role r where r.key = %L$q$, p_label, p_key) $f$;
create function tests.asg139(p_who text) returns text language sql stable as $f$
  select format('app.unassign_staff(tests.org_id(''Chargers''), %L::uuid, %s)', a.id, a.version)
    from app.team_assignment a where a.adult_id = tests.uid(p_who) and a.team_id = tests.tm('Navy') and a.status = 'active' $f$;
create function tests.removed139(p_who text) returns text language sql as $f$
  select format('select tests.authenticate_as_adult(''hal''); select %s; select tests.become_owner()', coalesce(tests.asg139(p_who), '1/0')) $f$;

-- ---------------------------------------------------------------------------------------------------------
-- A1, A3: the role and the new column
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select concat_ws('/', label, plural_label, scope, invitable::text, coalesce(head_label, '-'), coalesce(assistant_label, '-'), sort_order, (retired_at is null)::text)
                      from app.role where key = 'team_mom'$$), 'Team Mom/Team Moms/team/true/-/-/30/true', '[A1] team_mom: a team role, invitable, no positions, after Coach');
select is(tests.qrows($$select permission_key::text from app.role_permission where role_key = 'team_mom'$$),
  tests.srt('own_teams.read', 'own_team_schedules.read', 'own_team_chat.participate'), '[A4] she holds exactly these three permissions');
select is(tests.q($$select (select count(*) from app.role where key = 'team_mom') || '/' || (select count(*) from app.role_position_permission where role_key = 'team_mom')$$), '1/0',
  '[A4] and nothing by position');
select is(tests.q($$select string_agg(key, ',' order by key) from app.role where coaching$$), 'coach', '[A3] coach is the one coaching role');
select is(tests.q($$select a.attnotnull::text || '/' || pg_get_expr(d.adbin, d.adrelid) from pg_attribute a join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
                     where a.attrelid = 'app.role'::regclass and a.attname = 'coaching'$$), 'true/false', '[A3] a role is not coaching unless it says so');
select is(tests.q($$select count(*) > 0 from audit.entry where action = 'role.changed' and actor_kind = 'operator' and after ->> 'key' = 'coach'
                      and after ->> 'coaching' = 'true'$$), 'true', '[IV] making coach a coaching role is audited');
select is(tests.q($$select (ops.role_definition_json('coach') ->> 'coaching') || '/' || (ops.role_definition_json('team_mom') ->> 'coaching')$$), 'true/false',
  '[IV] the role definition carries coaching');

select is(tests.q($$select count(*) from app.team_assignment a where a.team_id = tests.tm('Navy') and a.role_key = 'team_mom' and a.status = 'active'$$), '1',
  '[A1] the club admin invited her and she is on the team');
select is(tests.rb($$select tests.add_staff('Chargers', 'hal', 'tori', 'team_mom', tests.tm('Navy'))$$,
                   $$tests.q('select count(*) from app.team_assignment where team_id = tests.tm(''Navy'') and role_key = ''team_mom'' and status = ''active''')$$), '2',
  '[A1] a team can have more than one Team Mom');

-- ---------------------------------------------------------------------------------------------------------
-- A2, A4: what she can do
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q_as('amy', $$select (count(*) > 0)::text from app.my_chat_rooms(now()) where team_id = tests.chat_team('Navy')$$), 'true', '[A2] the team''s room is in her list');
select is(tests.q_as('amy', $$select (count(*) >= 6)::text from app.chat_posts(tests.chat_team('Navy'), null::bigint, null::bigint, null::uuid, 'latest', 100, now())$$), 'true',
  '[A2] she reads the chat');
select is(tests.rb('select 1', $$tests.err_as('amy', tests.send_sql139('Navy'))$$), 'none', '[A2] and posts in it');
select is(tests.q_as('amy', $$select (count(*) > 0)::text from app.team_schedule(tests.tm('Navy'), false)$$) || '/' ||
          tests.err_as('amy', $$select * from app.team_schedule(tests.tm('Gold'), false)$$), 'true/SM001',
  '[A4] she reads her own team''s schedule, and no other');
select is(tests.rb(tests.about139('luis', 'Navy'), $$tests.q_as('amy', 'select count(*) from app.chat_event_answers(tests.chat_team(''Navy''), array[tests.practice_id(''Navy'', 1)])')$$), '1',
  '[A4] so the event card''s count works for her');
select is(tests.q_as('amy', $$select (count(*) filter (where p.kind = 'staff') >= 3)::text from app.my_team_people(tests.tm('Navy')) p$$), 'true',
  '[A4] she reads the names of the team''s staff');

-- ---------------------------------------------------------------------------------------------------------
-- A4: what she cannot do (with a coach of the same team who can)
-- ---------------------------------------------------------------------------------------------------------
-- 'on' when she is on Navy: a refusal means nothing for someone on no team
create function tests.on139() returns text language sql as $f$
  select case when exists (select 1 from app.team_assignment a where a.adult_id = tests.uid('amy') and a.team_id = tests.tm('Navy') and a.status = 'active')
              then 'on' else 'not on the team' end $f$;
select is(tests.err_as('kendra', $$select * from app.my_team_roster(tests.tm('Navy'))$$) || '/' || tests.err_as('amy', $$select * from app.my_team_roster(tests.tm('Navy'))$$) || '/' || tests.on139(),
  'none/SM001/on', '[A4, II] no roster');
create function tests.emg139(p_who text) returns text language sql as $f$
  select tests.q_as(p_who, $q$select coalesce((select string_agg(t ->> 'teamId', ',') from jsonb_array_elements(j.v -> 'teams') t), 'none')
                               from (select app.take_emergency_details() as v) j$q$) $f$;
select is((tests.emg139('kendra') like '%' || tests.tm('Navy')::text || '%')::text || '/' || tests.emg139('amy') || '/' || tests.on139(), 'true/none/on', '[A4, II] no emergency details');
create function tests.practice139(p_who text) returns text language sql as $f$
  select format($q$select * from app.add_team_events(tests.org_id('Chargers'), tests.tm('Navy'), 'coach', tests.uid(%L), jsonb_build_object('kind', 'practice', 'date',
                     (select greatest(s.start_date + 10, app.org_today(s.organization_id) + 2)::text from app.season s join app.team t on t.season_id = s.id where t.id = tests.tm('Navy')),
                     'startTime', '18:00', 'endTime', '19:30', 'arriveTime', null, 'location', 'Field', 'notes', null), null)$q$, 't139:add:' || p_who) $f$;
-- the date is read as the owner, so the command text is built before the persona takes over
create function tests.tryadd139(p_who text) returns text language plpgsql as $f$
declare v_sql text := tests.practice139(p_who);
begin
  v_sql := replace(v_sql, '(select greatest(s.start_date + 10, app.org_today(s.organization_id) + 2)::text from app.season s join app.team t on t.season_id = s.id where t.id = tests.tm(''Navy''))',
                   quote_literal((select greatest(s.start_date + 10, app.org_today(s.organization_id) + 2)::text from app.season s join app.team t on t.season_id = s.id where t.id = tests.tm('Navy'))));
  return tests.rb('select 1', format('tests.err_as(%L, %L)', p_who, v_sql));
end $f$;
select is(tests.tryadd139('luis') || '/' || tests.tryadd139('amy') || '/' || tests.on139(), 'none/SM001/on', '[A4] she cannot set practices');
select is(tests.rb('select 1', $$tests.err_as('luis', format('select app.remove_chat_post(%L::uuid, null)', tests.chat_post('Navy', 1)))$$) || '/'
          || tests.rb('select 1', $$tests.err_as('amy', format('select app.remove_chat_post(%L::uuid, null)', tests.chat_post('Navy', 1)))$$) || '/' || tests.on139(),
  'none/SM001/on', '[A4] she cannot remove another person''s message');

-- ---------------------------------------------------------------------------------------------------------
-- A4, Principle I: the persona x table matrix for a Team Mom, against a coach of the same team
-- ---------------------------------------------------------------------------------------------------------
-- tables where she gets more rows than the assistant coach (notice is each adult's own, checked below)
create function tests.more139() returns text language plpgsql as $f$
declare t record; a text; k text; v text := '';
begin
  if not exists (select 1 from app.team_assignment x where x.adult_id = tests.uid('amy') and x.status = 'active') then return 'premise: amy is on no team'; end if;
  for t in select tbl from tests.matrix_tables() where tbl not in ('app.notice', 'audit.entry') order by ord loop
    a := tests.matrix_check('amy', t.tbl, 'SELECT', 'hidden');
    k := tests.matrix_check('kendra', t.tbl, 'SELECT', 'hidden');
    -- her own child (A6) is her family path, the same for any guardian
    if t.tbl in ('app.child', 'app.child_sensitive', 'app.guardianship', 'app.season_registration', 'app.team_spot', 'app.guardian_invite', 'app.consent_event') then continue; end if;
    if a <> 'hidden' and (k = 'hidden' or a !~ '^[0-9]+$' or a::bigint > k::bigint) then v := v || t.tbl || ':' || a || '>' || k || ' '; end if;
  end loop;
  return coalesce(nullif(btrim(v), ''), 'nothing more');
end $f$;
select is(tests.more139(), 'nothing more', '[A4, I] no table shows her more than it shows a coach of her team');
-- the family tables for a Team Mom with no child (tina, Gold): the role itself opens none of them (158 security review)
create function tests.family139() returns text language plpgsql as $f$
declare t text; r text; v text := '';
begin
  if not exists (select 1 from app.team_assignment x where x.adult_id = tests.uid('tina') and x.status = 'active') then return 'premise: tina is on no team'; end if;
  if exists (select 1 from app.guardianship g where g.adult_id = tests.uid('tina')) then return 'premise: tina has a child'; end if;
  foreach t in array array['app.child', 'app.child_sensitive', 'app.guardianship', 'app.season_registration', 'app.team_spot', 'app.guardian_invite'] loop
    r := tests.matrix_check('tina', t, 'SELECT', 'hidden');
    if r <> 'hidden' then v := v || t || ':' || r || ' '; end if;
  end loop;
  r := tests.q_as('tina', $q$select count(*) from app.consent_event where adult_id <> tests.uid('tina')$q$);
  if r <> '0' then v := v || 'app.consent_event:' || r; end if;
  perform tests.become_owner();
  return coalesce(nullif(btrim(v), ''), 'none');
end $f$;
select is(tests.family139(), 'none', '[A4, I, II] the role alone opens no family table: registrations, team spots, guardians, invites, consent');
-- the family tables: her own child's rows only
select is(tests.q_as('amy', $$select string_agg(first_name, ',') from app.child$$) || '/' ||
          tests.q_as('amy', $$select count(*) from app.child_sensitive where child_id <> tests.child_id('Ami')$$) || '/' ||
          tests.q_as('amy', $$select count(*) from app.guardianship where child_id <> tests.child_id('Ami')$$) || '/' || tests.on139(),
  'Ami/0/0/on', '[A4, II] no other family''s child on the team');
-- audit: only the entries about her own child, as any guardian
select is(tests.q_as('amy', $$select count(*) from audit.entry where child_id is distinct from tests.child_id('Ami')$$) || '/' || tests.on139(), '0/on', '[A4, I] no audit entry of the team or the club');
select is(tests.matrix_check('amy', 'app.notice', 'SELECT', 'own_only') || '/' || tests.on139(), 'own_only/on', '[I] notices: her own');
create function tests.writes139(p_who text) returns text language plpgsql as $f$
declare t record; o text; v text := '';
begin
  if not exists (select 1 from app.team_assignment x where x.adult_id = tests.uid(p_who) and x.status = 'active') then return 'premise: on no team'; end if;
  for t in select tbl from tests.matrix_tables() order by ord loop
    foreach o in array array['INSERT', 'UPDATE', 'DELETE'] loop
      if tests.matrix_check(p_who, t.tbl, o, '42501') <> '42501' then v := v || t.tbl || ':' || o || ' '; end if;
    end loop;
  end loop;
  return coalesce(nullif(btrim(v), ''), '<none>');
end $f$;
select is(tests.writes139('amy'), '<none>', '[I] she writes no table directly');

-- ---------------------------------------------------------------------------------------------------------
-- A5: other teams, other clubs, and after removal
-- ---------------------------------------------------------------------------------------------------------
create function tests.cross139(p_who text, p_own text, p_other text) returns text language sql as $f$
  select tests.rb(tests.about139('hal', 'Gold') || '; ' || tests.about139('luis', 'Navy') || '; ' || tests.about139('pia', 'Wim'),
    format($c$(tests.q_as(%1$L, format('select count(*) from app.chat_room_header(tests.chat_team(%%L))', %2$L)) || '|' || tests.nothing139(%1$L, %3$L) || '|' ||
               (tests.err_as(%1$L, tests.send_sql139(%3$L)) = tests.err_as('fay', tests.send_sql139(%3$L)))::text || '|' ||
               tests.err_as(%1$L, format('select * from app.my_team_people(tests.chat_team(%%L))', %3$L)) || '|' ||
               tests.err_as(%1$L, format('select * from app.team_schedule(tests.chat_team(%%L), false)', %3$L)))$c$,
           p_who, p_own, p_other)) $f$;
select is(tests.cross139('amy', 'Navy', 'Gold'), '1|none|true|SM001|SM001', '[A5] nothing of another team in her club: no room, posts, people, answers, send, staff or schedule');
select is(tests.cross139('amy', 'Navy', 'Wim'), '1|none|true|SM001|SM001', '[A5, I] nothing of another club''s team');
select is(tests.cross139('tina', 'Gold', 'Navy'), '1|none|true|SM001|SM001', '[A5] another team''s Team Mom gets nothing of Navy');
select is(tests.cross139('mona', 'Wim', 'Navy'), '1|none|true|SM001|SM001', '[A5, I] nor does another club''s Team Mom');

select is(tests.rb(tests.about139('luis', 'Navy'), $$tests.room139('amy', 'Navy') !~ '(^|/)0(/|$)'$$), 'true', 'premise: before removal she gets header, posts, people and answers');
select is(tests.rb(tests.about139('luis', 'Navy') || '; ' || tests.removed139('amy'), $$tests.nothing139('amy', 'Navy')$$), 'none',
  '[A5] taken off the team, she gets none of them on the next request');
select is(tests.rb(tests.removed139('amy'), $$(tests.err_as('amy', tests.send_sql139('Navy')) = tests.err_as('fay', tests.send_sql139('Navy')))::text || '/' ||
                     tests.stored139(tests.chat_id('Navy', 'amy', 'Snack list is up'))$$), 'true/team_staff/Team Mom/false',
  '[A5] she cannot post, and her old message keeps its tag and colour');

-- ---------------------------------------------------------------------------------------------------------
-- A2, A3, A7: what a post stores and what the membership functions say
-- ---------------------------------------------------------------------------------------------------------
select is(tests.stored139(tests.chat_id('Navy', 'amy', 'Snack list is up')), 'team_staff/Team Mom/false', '[A2, A3] her post: Team Mom, not coaching');
select is(tests.stored139(tests.chat_post('Navy', 1)), 'team_staff/Head coach/true', '[A3] a head coach''s post is coaching');
select is(tests.stored139(tests.chat_post('Navy', 3)), 'team_staff/Coach/true', '[A3] an assistant''s too');
select is(tests.stored139(tests.chat_post('Navy', 2)) || ' ' || tests.q($$select coalesce(sender_coaching::text, 'null') from app.chat_post where id = tests.chat_post('Navy', 6)$$),
  'family/null/null null', '[A3] a parent''s and an admin''s post have no coaching value');

create function tests.raw139(p_place text, p_tag text, p_coaching text) returns text language sql stable as $f$
  select format($q$insert into app.chat_post (id, team_id, organization_id, sender_adult_id, sender_place, sender_tag, sender_coaching, body)
                   values (gen_random_uuid(), tests.tm('Navy'), tests.org_id('Chargers'), tests.uid('luis'), %L, %L, %s, 'raw')$q$, p_place, p_tag, p_coaching) $f$;
select is(tests.rb('select 1', format('tests.err(%L)', tests.raw139('family', null, 'null'))) || '/' ||
          tests.rb('select 1', format('tests.err(%L)', tests.raw139('family', null, 'false'))) || '/' ||
          tests.rb('select 1', format('tests.err(%L)', tests.raw139('team_staff', 'Coach', 'null'))),
  'none/23514/23514', '[A3] the database holds coaching for team staff posts and only for them');

select is(tests.flag139(f, 'amy') || '/' || tests.flag139(f, 'luis') || '/' || tests.flag139(f, 'alice'), 'false/true/null',
  format('[A3] %s: Team Mom false, coach true, parent null', f))
  from unnest(array['rooms', 'place', 'people']) f;
select is(tests.flag139('people', 'hal'), 'null', '[A3] an admin who posted: null');

select is(tests.rb(tests.relabel139('team_mom', 'Coach helper') || '; select tests.chat_send(''amy'', ''Navy'', ''Renamed'')',
                   $$tests.stored139(tests.chat_id('Navy', 'amy', 'Renamed'))$$), 'team_staff/Coach helper/false',
  '[A3] the colour comes from the kind of role: a Team Mom label with "Coach" in it is still not coaching');
select is(tests.rb(tests.relabel139('coach', 'Team Mom') || '; select tests.chat_send(''kendra'', ''Navy'', ''Renamed'')',
                   $$tests.stored139(tests.chat_id('Navy', 'kendra', 'Renamed'))$$), 'team_staff/Team Mom/true',
  '[A3] and a coach role relabelled keeps its colour');

-- kendra holds both roles on Navy. The Team Mom label is renamed to one that sorts before "Coach", so the order of tags can't decide it.
create function tests.both139() returns text language sql as $f$
  select tests.relabel139('team_mom', 'Aide') || $q$; select tests.authenticate_as_adult('hal');
    select * from app.assign_staff(tests.org_id('Chargers'), tests.uid('t139:both'), tests.tm('Navy'), tests.uid('kendra'), 'team_mom', null);
    select tests.become_owner(); select tests.chat_send('kendra', 'Navy', 'Both hats')$q$ $f$;
select is(tests.rb(tests.both139(), $$tests.flag139('rooms', 'kendra') || '/' || tests.flag139('place', 'kendra') || '/' || tests.flag139('people', 'kendra') || '/' ||
                     tests.stored139(tests.chat_id('Navy', 'kendra', 'Both hats'))$$), 'true/true/true/team_staff/Coach/true',
  '[A3] someone with a coaching and a non-coaching role on one team shows as the coach');

-- ---------------------------------------------------------------------------------------------------------
-- A6: a Team Mom who is also a parent on the team
-- ---------------------------------------------------------------------------------------------------------
create function tests.childon139() returns text language sql as $f$
  select $q$select tests.authenticate_as_adult('hal');
    select app.set_registration_team(tests.org_id('Chargers'), tests.uid('reg:Ami:Chargers'), tests.reg_version(tests.uid('reg:Ami:Chargers')), tests.tm('Navy'));
    select tests.become_owner()$q$ $f$;
select is(tests.rb(tests.childon139() || '; select tests.chat_send(''amy'', ''Navy'', ''Parent too'')',
                   $$tests.stored139(tests.chat_id('Navy', 'amy', 'Parent too')) || ' ' || tests.flag139('place', 'amy')$$), 'team_staff/Team Mom/false false',
  '[A6] with a child on the team she is still team staff, tagged Team Mom');
select is(tests.rb(tests.childon139() || '; ' || tests.about139('luis', 'Navy'),
                   $$tests.q_as('amy', 'select string_agg(c ->> ''name'', '','') from app.chat_event_answers(tests.chat_team(''Navy''), array[tests.practice_id(''Navy'', 1)]) r, jsonb_array_elements(r.children) c') || '/' || tests.on139()$$), 'Ami/on',
  '[A6] the event card gives her her own child to answer for');

-- "first team role": a Team Mom made assistant coach afterwards is labelled as the coach on an event, whatever the order of assignment
select is(tests.rb($$select tests.authenticate_as_adult('hal');
    select * from app.assign_staff(tests.org_id('Chargers'), tests.uid('t139:later'), tests.tm('Navy'), tests.uid('amy'), 'coach', 'assistant');
    select tests.become_owner()$$, $$tests.q_as('amy', 'select my_role_label from app.team_event_detail(tests.practice_id(''Navy'', 1), now())')$$), 'Coach',
  '[A3] the event page names her by the coaching role');

select * from finish();
rollback;
