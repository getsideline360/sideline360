-- 102 (specs/146-going-not-going): a family's Going / Not going for one child and event. No row means not answered.
-- One answer per child, not per guardian. `going` is personal, not sensitive: whether the family expects the child there.
-- No audit entry: a family's plan, not attendance (Principle IV).

create table app.event_answer (
  event_id uuid not null references app.team_event (id) on delete cascade,
  child_id uuid not null references app.child (id) on delete cascade,
  going    boolean not null,
  primary key (event_id, child_id)
);
create index event_answer_child on app.event_answer (child_id);

alter table app.event_answer enable row level security;
create policy event_answer_select on app.event_answer for select to authenticated
  using (child_id in (select authz.my_active_child_ids()));
revoke all on app.event_answer from public, anon, authenticated, service_role, api_service;
grant select on app.event_answer to authenticated;

-- [{"childId","going"}]. SM009 bad list; SM001 missing event or a child who is not the caller's on the event's team (not
-- told apart); SM050 cancelled; SM049 started; SM022 the start is not the one the parent saw. All or nothing.
create function app.set_event_answers(p_event uuid, p_starts_at timestamptz, p_answers jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare e app.team_event; v_children uuid[];
begin
  perform app.require_actor();
  -- at most 20 (SET_ANSWERS_MAX in contracts; configured, not measured)
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) not between 1 and 20 then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  -- `case` so that the cast only sees text that has the shape of an id
  if exists (select 1 from jsonb_array_elements(p_answers) x(j)
              where jsonb_typeof(x.j) <> 'object'
                 or jsonb_typeof(x.j -> 'going') is distinct from 'boolean'
                 or coalesce(x.j ->> 'childId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  if (select count(*) <> count(distinct (x.j ->> 'childId')::uuid) from jsonb_array_elements(p_answers) x(j)) then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;

  v_children := array(select (x.j ->> 'childId')::uuid from jsonb_array_elements(p_answers) x(j));

  -- Lock order: event, then children by id. No other command holds a child and then waits for an event, and several children
  -- are locked in id order elsewhere too. `for share` on the event: a tap and a time change wait for each other, so no
  -- answer survives a new time.
  select * into e from app.team_event x where x.id = p_event for share;
  -- guardianship first, so an outsider never takes a child lock
  if e.id is null or exists (select 1 from unnest(v_children) k(id)
                              where k.id not in (select authz.my_active_child_ids())) then
    raise exception 'not_found' using errcode = 'SM001';
  end if;
  -- "No key": waits for a removal of a guardian (which locks the child), not for rows that only reference the child
  perform 1 from app.child c where c.id = any (v_children) order by c.id for no key update;
  -- checked again after the lock, so a removal that committed while we waited is seen
  if exists (select 1 from unnest(v_children) k(id)
              where k.id not in (select authz.my_active_child_ids())
                 or not exists (select 1 from app.season_registration sr
                                 where sr.child_id = k.id and sr.team_id = e.team_id and sr.status = 'active')) then
    raise exception 'not_found' using errcode = 'SM001';
  end if;
  if e.cancel_reason is not null then
    raise exception 'event_cancelled' using errcode = 'SM050';
  end if;
  if e.starts_at <= now() then
    raise exception 'event_ended' using errcode = 'SM049';
  end if;
  if p_starts_at is distinct from e.starts_at then
    raise exception 'edit_conflict' using errcode = 'SM022';
  end if;

  -- in child order, so two calls for the same siblings cannot deadlock
  insert into app.event_answer as a (event_id, child_id, going)
  select p_event, (x.j ->> 'childId')::uuid, (x.j ->> 'going')::boolean
    from jsonb_array_elements(p_answers) x(j)
   order by 2
  on conflict (event_id, child_id) do update set going = excluded.going
   where a.going is distinct from excluded.going;
end $$;
revoke all on function app.set_event_answers(uuid, timestamptz, jsonb) from public, anon, authenticated, service_role, api_service;
grant execute on function app.set_event_answers(uuid, timestamptz, jsonb) to authenticated;

-- A new date or start time clears the event's answers. No column list on the trigger: `starts_at` is set by the
-- `team_event_derive` trigger, not by the update statement.
create function app.team_event_clear_answers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.event_answer where event_id = new.id;
  return null;
end $$;
revoke all on function app.team_event_clear_answers() from public, anon, authenticated, service_role, api_service;
create trigger team_event_clear_answers after update on app.team_event
  for each row when (old.starts_at is distinct from new.starts_at) execute function app.team_event_clear_answers();

-- Body of migration 74, with each child's `going`.
create or replace function app.my_family_events(p_after_at timestamptz, p_after_id uuid, p_limit int, p_at timestamptz default now())
returns table (id uuid, version int, team_id uuid, kind app.team_event_kind, event_date date, start_time time, end_time time,
               arrive_time time, location text, opponent text, home_away app.home_away, notes text,
               cancel_reason app.event_cancel_reason, cancel_reason_text text, changed_was jsonb, ended boolean,
               within_day boolean, starts_at timestamptz, cancelled boolean,
               team_name text, org_today date, children jsonb)
language sql stable security definer set search_path = '' as $$
  select r.id, r.version, r.team_id, r.kind, r.event_date, r.start_time, r.end_time, r.arrive_time, r.location, r.opponent,
         r.home_away, r.notes, r.cancel_reason, r.cancel_reason_text, r.changed_was, r.ended, r.within_day, r.starts_at, r.cancelled,
         t.name, app.org_today(t.organization_id, p_at),
         (select jsonb_agg(jsonb_build_object('id', c.id, 'name', coalesce(c.preferred_name, c.first_name), 'going', a.going)
                           order by coalesce(c.preferred_name, c.first_name), c.id)
            from app.season_registration sr
            join app.child c on c.id = sr.child_id
            left join app.event_answer a on a.event_id = r.id and a.child_id = c.id
           where sr.team_id = r.team_id and sr.status = 'active'
             and sr.child_id in (select authz.my_active_child_ids()))
    from app.team_event_rows(array(select distinct sr.team_id
                                     from app.season_registration sr
                                    where sr.child_id in (select authz.my_active_child_ids())
                                      and sr.status = 'active' and sr.team_id is not null), p_at) r
    join app.team t on t.id = r.team_id
   where not r.ended
     and (p_after_at is null or (r.starts_at, r.id) > (p_after_at, p_after_id))
   order by r.starts_at, r.id
   limit greatest(least(coalesce(p_limit, 50), 100), 0) + 1
$$;

