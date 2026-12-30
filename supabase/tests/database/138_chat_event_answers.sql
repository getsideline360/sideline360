-- 138_chat_event_answers.sql  (157, tests-first; A2-A5, A7, A8; Principles I, II, V, VI, VII; specs/157-going-in-chat/brief.md "Database", "Tests first")
-- app.chat_event_answers(team, events, at): for the events on a room's cards, the number of children going, the post that carries the bar,
-- and the caller's own children with their answers. A definer read; app.event_answer's policy is unchanged.
-- World: seed_all_012 (helpers) plus three families: olga's Oz on Chargers Navy (ANOTHER FAMILY ON THE SAME TEAM), evan's Ed on Chargers Gold
--   (ANOTHER TEAM'S PARENT, same club) and coach luis's own child Lu on Navy.
--   alice: guardian of C1 (Navy, Wim) and C4 (Gold). bob: co-guardian of C1. gus: removed guardian of C1. kendra: Navy coach with no child.
--   hal: Chargers admin. dana: family and admin of another club (Mustangs). pia: admin of another club (Wimberley).
-- Navy events: P1, P2 (cancelled), P3, P4, a game. Posts about them: P1 has 'one' (luis) then 'two' (alice); P3 'three'; P2 'off'; the game none.
--   Gold game: 'gold' (ray). Wim practice: 'wim' (pia).
-- The function is named only inside strings, so a missing function fails one check, not the file (red state).
begin;
select plan(46);

select tests.seed_all_012();

-- ---------------------------------------------------------------------------------------------------------
-- fixture: three more children, through the public commands
-- ---------------------------------------------------------------------------------------------------------
create function tests.join157(p_who text, p_first text, p_team text) returns void language plpgsql as $f$
declare v_reg uuid := tests.uid('reg:' || p_first || ':Chargers');
begin
  perform tests.authenticate_as_adult(p_who);
  perform app.create_child(p_first, 'Other', null, current_date - 3300, 'mother'::app.relationship);
  perform app.register_child(v_reg, tests.code('Chargers'), tests.child_id(p_first), '3'::app.school_grade,
                             tests.division_id('Chargers', 'Reg Fall', '3rd–4th'), 'registration.sharing.v1');
  perform tests.authenticate_as_adult('hal');
  perform app.set_registration_team(tests.org_id('Chargers'), v_reg, tests.reg_version(v_reg), tests.tm(p_team));
  perform tests.become_owner();
end $f$;
select tests.join157('olga', 'Oz', 'Navy');
select tests.join157('evan', 'Ed', 'Gold');
select tests.join157('luis', 'Lu', 'Navy');

-- ---------------------------------------------------------------------------------------------------------
-- machinery (lives only in this transaction). The builders are called as the owner and return SQL text with literal values.
-- ---------------------------------------------------------------------------------------------------------
create function tests.p1() returns uuid language sql stable as $f$ select tests.practice_id('Navy', 1) $f$;
create function tests.p3() returns uuid language sql stable as $f$ select tests.practice_id('Navy', 3) $f$;
create function tests.p2() returns uuid language sql stable as $f$ select tests.event_id('Navy', 2) $f$;
create function tests.wimp() returns uuid language sql stable as $f$ select tests.practice_id('Wim', 1) $f$;
create function tests.starts157(p_event uuid) returns timestamptz language sql stable security definer set search_path = '' as $f$
  select e.starts_at from app.team_event e where e.id = p_event $f$;
create function tests.ends157(p_event uuid) returns timestamptz language sql stable security definer set search_path = '' as $f$
  select e.ends_at from app.team_event e where e.id = p_event $f$;
create function tests.post157(p_who text, p_team text, p_body text, p_event uuid) returns void language plpgsql as $f$
begin
  perform tests.authenticate_as_adult(p_who);
  perform app.send_chat_post(tests.chat_team(p_team), tests.chat_id(p_team, p_who, p_body), p_body, null, '{}'::uuid[], p_event);
  perform tests.become_owner();
end $f$;
-- a setup statement: p_sql as p_who
create function tests.as157(p_who text, p_sql text) returns text language sql stable as $f$
  select format('select tests.authenticate_as_adult(%L); %s; select tests.become_owner()', p_who, p_sql) $f$;
-- one child's answer by p_who, as a setup statement
create function tests.say157(p_who text, p_child text, p_going boolean, p_event uuid default null) returns text language sql stable as $f$
  select tests.as157(p_who, format('select app.set_event_answers(%L::uuid, %L::timestamptz, %L::jsonb)', coalesce(p_event, tests.p1()),
           tests.starts157(coalesce(p_event, tests.p1())), jsonb_build_array(jsonb_build_object('childId', tests.child_id(p_child), 'going', p_going)))) $f$;
-- on P1: C1 and Oz go, Lu does not
create function tests.answered157() returns text language sql stable as $f$
  select tests.say157('alice', 'C1', true) || '; ' || tests.say157('olga', 'Oz', true) || '; ' || tests.say157('luis', 'Lu', false) $f$;
create function tests.lab157(p_event uuid) returns text language sql stable as $f$
  select case p_event when tests.p1() then 'P1' when tests.p2() then 'P2' when tests.p3() then 'P3' when tests.game_id('Navy') then 'Game'
                      when tests.game_id('Gold') then 'Gold' when tests.wimp() then 'Wim' else 'other' end $f$;
create function tests.call157(p_team text, p_events uuid[], p_at timestamptz default null) returns text language sql stable as $f$
  select format('app.chat_event_answers(%L::uuid, %L::uuid[]%s)', tests.chat_team(p_team), p_events,
                case when p_at is null then '' else format(', %L::timestamptz', p_at) end) $f$;
-- What p_who is given: 'event=going/bar post/children' per row, sorted by event; '-' for no rows. A bar post is named by its text,
-- children as 'name:answer' in the order returned ('[]' for none).
create function tests.read157(p_who text, p_team text default 'Navy', p_events uuid[] default null, p_at timestamptz default null) returns text language plpgsql as $f$
declare v_events uuid[] := coalesce(p_events, array[tests.p1(), tests.p2(), tests.p3(), tests.game_id('Navy')]);
        v_posts jsonb; v_names jsonb;
begin
  select jsonb_object_agg(tests.chat_id(x.team, x.who, x.body)::text, x.body) into v_posts
    from (values ('Navy', 'luis', 'one'), ('Navy', 'alice', 'two'), ('Navy', 'luis', 'three'), ('Navy', 'luis', 'off'), ('Navy', 'luis', 'newer'),
                 ('Gold', 'ray', 'gold'), ('Wim', 'pia', 'wim')) x(team, who, body);
  select jsonb_object_agg(e::text, tests.lab157(e)) into v_names from unnest(v_events) e;
  return tests.q_as(p_who, format($q$
    select coalesce(string_agg(concat_ws('/', (%L::jsonb ->> r.event_id::text) || '=' || r.going, coalesce(%L::jsonb ->> r.bar_post_id::text, 'unknown post'),
                                         coalesce((select string_agg((c.j ->> 'name') || ':' || coalesce(c.j ->> 'going', 'null'), ',' order by c.n)
                                                     from jsonb_array_elements(r.children) with ordinality c(j, n)),
                                                  case when r.children = '[]'::jsonb then '[]' else 'not an array' end)),
                               ';' order by %L::jsonb ->> r.event_id::text), '-')
      from %s r$q$, v_names, v_posts, v_names, tests.call157(p_team, v_events, p_at)));
end $f$;
-- the same, after p_setup, all rolled back
create function tests.after157(p_setup text, p_who text, p_events uuid[] default null) returns text language plpgsql as $f$
begin
  return tests.rb(p_setup, format('tests.read157(%L, %L, %L::uuid[])', p_who, 'Navy', coalesce(p_events, array[tests.p1()])));
end $f$;

select tests.post157('luis', 'Navy', 'one', tests.p1());
select tests.post157('alice', 'Navy', 'two', tests.p1());
select tests.post157('luis', 'Navy', 'three', tests.p3());
select tests.post157('luis', 'Navy', 'off', tests.p2());
select tests.post157('ray', 'Gold', 'gold', tests.game_id('Gold'));
select tests.post157('pia', 'Wim', 'wim', tests.wimp());

select is(tests.q($$select string_agg(c.first_name, ',' order by c.first_name) from app.season_registration sr join app.child c on c.id = sr.child_id
                     where sr.team_id = tests.tm('Navy') and sr.status = 'active'$$), 'C1,Lu,Oz', 'premise: three children of three families are on Navy');
select is(tests.q($$select count(*) from app.chat_post where event_id in (tests.p1(), tests.p2(), tests.p3(), tests.game_id('Gold'), tests.wimp())$$), '6',
  'premise: the posts about events were sent');

-- ---------------------------------------------------------------------------------------------------------
-- shape and grants
-- ---------------------------------------------------------------------------------------------------------
select is(tests.q($$select p.prosecdef::text || '/' || p.provolatile::text || '/' || coalesce((p.proconfig = array['search_path=""'])::text, '-')
                      from pg_proc p where p.oid = 'app.chat_event_answers(uuid, uuid[], timestamptz)'::regprocedure$$), 'true/s/true',
  'stable, security definer, empty search_path');
select is(tests.q($$select string_agg(r.n || ':' || has_function_privilege(r.n, 'app.chat_event_answers(uuid, uuid[], timestamptz)', 'execute')::text, ',' order by r.n)
                      from (values ('anon'), ('api_service'), ('authenticated'), ('service_role')) r(n)$$),
  'anon:false,api_service:false,authenticated:true,service_role:false', '[I] only authenticated executes it');
-- the output columns: nothing that could carry another family's child
select is(tests.q($$select string_agg(a.name, ',' order by a.name collate "C") from pg_proc p, unnest(p.proargnames, p.proargmodes) a(name, mode)
                     where p.oid = 'app.chat_event_answers(uuid, uuid[], timestamptz)'::regprocedure and a.mode = 't'$$),
  'bar_post_id,children,event_id,going,starts_at', '[A5, II] the result has no column for other children');

-- ---------------------------------------------------------------------------------------------------------
-- A3, A4, A6: who gets the count, the bar post and which children
-- ---------------------------------------------------------------------------------------------------------
select is(tests.read157('alice'), 'P1=0/two/C1:null;P3=0/three/C1:null',
  '[A2, A3] before anyone answers: zero, the newest post of each event, own child unanswered; no row for a cancelled event or one with no post');
select is(tests.after157(tests.answered157(), w.who), 'P1=2/two/' || w.kids, format('[A3, A4] %s', w.label))
  from (values ('alice', 'C1:true', 'a parent gets the count and her own child only'),
               ('bob', 'C1:true', 'a co-guardian gets the same'),
               ('olga', 'Oz:true', 'the other family on the team gets the same count and its own child only'),
               ('luis', 'Lu:false', 'a coach with a child on the team gets that child'),
               ('kendra', '[]', 'a coach with no child there gets the count and an empty list'),
               ('hal', '[]', 'the club''s admin gets the count and an empty list')) w(who, kids, label);
select is(tests.rb(tests.answered157(), $$tests.q_as('alice', format('select string_agg(k, '','' order by k collate "C") from %s r, jsonb_array_elements(r.children) c(j), jsonb_object_keys(c.j) k',
                     tests.call157('Navy', array[tests.p1()])))$$), 'going,id,name', '[A5, II] a child is id, name and going');
select is(tests.rb(tests.answered157(), $$tests.q_as('alice', format('select (r.children #>> ''{0,id}'') || ''/'' || (r.starts_at = %L::timestamptz)::text from %s r',
                     tests.starts157(tests.p1()), tests.call157('Navy', array[tests.p1()])))$$), tests.child_id('C1')::text || '/true',
  '[A1] the child''s id and the event''s start, as an answer needs them');
select is(tests.rb(tests.answered157() || '; ' || tests.say157('olga', 'Oz', false), $$tests.read157('kendra', 'Navy', array[tests.p1()])$$), 'P1=1/two/[]',
  '[A3] "not going" is not counted');
select is(tests.rb(tests.answered157(), $$tests.read157('alice', 'Navy', array[tests.p3()])$$), 'P3=0/three/C1:null', '[A3] an answer belongs to one event only');
-- siblings on one team
select is(tests.after157(tests.as157('hal', $q$select app.set_registration_team(tests.org_id('Chargers'), tests.rid('C4'), tests.reg_version(tests.rid('C4')), tests.tm('Navy'))$q$)
                         || '; ' || tests.say157('alice', 'C1', true), 'alice'), 'P1=1/two/C1:true,C4:null', '[A6] two children on the team are both listed');

-- ---------------------------------------------------------------------------------------------------------
-- A5: everyone else gets no rows
-- ---------------------------------------------------------------------------------------------------------
select is(tests.read157('evan', 'Gold', array[tests.game_id('Gold')]), 'Gold=0/gold/Ed:null', 'premise: the other team''s parent reads his own room');
select is(tests.read157('pia', 'Wim', array[tests.wimp()]), 'Wim=0/wim/[]', 'premise: the other club''s admin reads its own room');
select is(tests.after157(tests.answered157(), w.who), '-', format('[A5] %s gets no rows', w.label))
  from (values ('evan', 'another team''s parent'), ('dana', 'a parent and admin of another club'), ('pia', 'another club''s admin'),
               ('gus', 'a removed guardian'), ('fay', 'an adult with nothing to do with the club')) w(who, label);
select is(tests.after157(tests.answered157() || '; ' || tests.as157('alice', $$select app.remove_guardian(tests.gship_id('C1', 'bob'))$$), 'bob'), '-',
  '[A5, V] a guardian removed after answering gets neither bar nor count');
-- both gates: a chat reader without the schedule, and a schedule reader without the chat
create function tests.role157(p_key text, p_perm text) returns text language sql stable as $f$
  select format($s$select ops.define_role(%L, 'Reader', 'Readers', 'Reads one thing', 'org', true, null, null, 90::smallint, array['season_setup.read', %L]::app.permission_key[]);
                   select tests.add_staff('Chargers', 'hal', 'fay', %L, null, null, %L)$s$, p_key, p_perm, p_key, 'fay_' || p_key) $f$;
select is(tests.rb(tests.role157('chatreader', 'team_chats.read'),
                   $$tests.q_as('fay', 'select authz.can_read_chat(tests.chat_team(''Navy''))::text || ''/'' || authz.can_read_team_schedule(tests.chat_team(''Navy''))::text')$$),
  'true/false', 'premise: a role that reads the chat and not the schedule');
select is(tests.after157(tests.role157('chatreader', 'team_chats.read'), 'fay'), '-', '[A5, I] reading the chat without the schedule gives no rows');
select is(tests.rb(tests.role157('schedreader', 'schedules.read'),
                   $$tests.q_as('fay', 'select authz.can_read_chat(tests.chat_team(''Navy''))::text || ''/'' || authz.can_read_team_schedule(tests.chat_team(''Navy''))::text')$$),
  'false/true', 'premise: a role that reads the schedule and not the chat');
select is(tests.after157(tests.role157('schedreader', 'schedules.read'), 'fay'), '-', '[A5, I] reading the schedule without the chat gives no rows');
select is(tests.q($$select ('app.chat_event_answers(uuid, uuid[], timestamptz)'::regprocedure is not null)::text$$) || '/' ||
          tests.err_as('anon', 'select * from ' || tests.call157('Navy', array[tests.p1()])), 'true/42501', '[A5] a signed-out caller cannot run it');

-- an event of another team, another club, or none: no row, and the caller's own events still come
select is(tests.read157('alice', 'Navy', array[tests.p1(), tests.game_id('Gold'), tests.wimp(), tests.uid('t157:nothing')]), 'P1=0/two/C1:null',
  '[A5] events of another team (even one the caller reads) or of another club, and unknown ids, give no row');
select is(tests.read157('pia', 'Wim', array[tests.p1()]), '-', '[A5, I] another club cannot ask for this team''s event through its own room');
select is(tests.read157('evan', 'Gold', array[tests.p1()]), '-', '[A5, I] nor can another team''s parent');

-- ---------------------------------------------------------------------------------------------------------
-- A3, A7: withdrawn and moved children, cancelled and ended events, a new time
-- ---------------------------------------------------------------------------------------------------------
select is(tests.after157(tests.answered157() || '; ' || tests.as157('alice', $$select app.withdraw_registration(tests.rid('C1'))$$), 'hal'), 'P1=1/two/[]',
  '[A3] a withdrawn child is not counted');
select is(tests.after157(tests.answered157() || '; ' || tests.as157('hal', $$select app.set_registration_team(tests.org_id('Chargers'), tests.rid('C1'), tests.reg_version(tests.rid('C1')), tests.tm('Gold'))$$), 'hal'),
  'P1=1/two/[]', '[A3] a child moved to another team is not counted');
select is(tests.after157(tests.answered157() || '; ' || tests.as157('hal', tests.sql_cancel('Chargers', tests.p1(), 'org', 'weather')), w.who), '-',
  format('[A7] a cancelled event gives %s no row', w.who))
  from (values ('alice'), ('hal')) w(who);
select is(tests.rb(tests.answered157(), $$tests.read157('alice', 'Navy', array[tests.p1()], tests.ends157(tests.p1()))$$), '-',
  '[A7] an event that has ended at p_at gives no row');
select is(tests.rb(tests.answered157(), $$tests.read157('alice', 'Navy', array[tests.p1()], tests.ends157(tests.p1()) - interval '1 second')$$), 'P1=2/two/C1:true',
  '[A7] one that has started and not ended still has its row (the card shows it locked)');
select is(tests.after157(tests.answered157() || '; ' || tests.as157('hal', tests.sql_change('Chargers', tests.p1(), 'org', '{"startTime":"17:00"}')), 'alice'),
  'P1=0/two/C1:null', '[A7] a new time: zero, and unanswered');

-- ---------------------------------------------------------------------------------------------------------
-- A2: the post that carries the bar
-- ---------------------------------------------------------------------------------------------------------
create function tests.remove157(p_who text, p_body text) returns text language sql stable as $f$
  select tests.as157('luis', format('select app.remove_chat_post(%L::uuid, null)', tests.chat_id('Navy', p_who, p_body))) $f$;
select is(tests.after157(tests.remove157('alice', 'two'), 'alice'), 'P1=0/one/C1:null', '[A2] a removed post is skipped');
select is(tests.after157($$select tests.post157('luis', 'Navy', 'newer', tests.p1())$$, 'alice'), 'P1=0/newer/C1:null', '[A2] a newer post takes the bar');
select is(tests.after157(tests.remove157('alice', 'two') || '; ' || tests.remove157('luis', 'one'), 'alice'), '-', '[A2] no post left: no row');

-- ---------------------------------------------------------------------------------------------------------
-- at most 50 ids
-- ---------------------------------------------------------------------------------------------------------
create function tests.many157(p_n int) returns uuid[] language sql stable as $f$
  select array[tests.p1()] || array(select tests.uid('t157:many' || i) from generate_series(2, p_n) i) $f$;
select is(tests.read157('alice', 'Navy', tests.many157(50)), 'P1=0/two/C1:null', '50 ids are answered');
select is(tests.err_as('alice', 'select * from ' || tests.call157('Navy', tests.many157(51))), 'SM009', '51 ids are SM009');

-- ---------------------------------------------------------------------------------------------------------
-- A8: answering never touches the chat. (Passes before this brief: app.set_event_answers is unchanged. It pins that.)
-- ---------------------------------------------------------------------------------------------------------
create table tests.live157 (team uuid);
-- joins moved back, so the posts above are unread; app.chat_live records its calls. Undone by tests.rb.
create function tests.watch157() returns void language plpgsql as $f$
begin
  perform tests.chat_age_paths();
  execute $q$create or replace function app.chat_live(p_team uuid) returns void language sql security definer set search_path = ''
             as 'insert into tests.live157 values (p_team)'$q$;
end $f$;
-- every post's rev and version, each reader's unread counts and badge, the push queue, the notices, the live signals
create function tests.chat157() returns text language sql as $f$
  select concat_ws(' | ',
    (select md5(string_agg(p.id::text || ':' || p.rev || ':' || p.version, ',' order by p.id)) from app.chat_post p),
    (select string_agg(w.who || ':' || tests.q_as(w.who, 'select string_agg(unread::text || ''/'' || mention::text, '','' order by team_id) from app.my_chat_rooms(now())')
                       || ':' || tests.q_as(w.who, 'select unread::text || ''/'' || mention::text from app.my_chat_badge()'), ' ' order by w.who)
       from (values ('alice'), ('bob'), ('kendra'), ('luis'), ('olga')) w(who)),
    (select 'push ' || count(*) from app.push_outbox),
    (select 'notices ' || count(*) from app.notice),
    (select 'live ' || count(*) from tests.live157)) $f$;
create table tests.before157 (s text);
create function tests.a8157() returns text language plpgsql as $f$
declare v_before text;
begin
  perform tests.watch157();
  v_before := tests.chat157();
  if tests.q_as('olga', 'select (unread > 0)::text from app.my_chat_badge()') <> 'true' then return 'premise failed: nothing is unread'; end if;
  execute tests.answered157() || '; ' || tests.say157('alice', 'C1', false);
  if (select count(*) from app.event_answer where event_id = tests.p1()) <> 3 then return 'premise failed: not answered'; end if;
  return case when tests.chat157() = v_before then 'unchanged' else v_before || ' => ' || tests.chat157() end;
end $f$;
select is(tests.rb('select 1', 'tests.a8157()'), 'unchanged', '[A8] answering moves no rev, unread count, push, notice or live signal');

select * from finish();
rollback;
