-- 105 (specs/158-team-mom-chat): a Team Mom. One role row (team_mom: the team's chat, schedule and staff names, nothing else), one fact on
-- roles (app.role.coaching) and the same fact copied onto each team-staff chat post (app.chat_post.sender_coaching), so chat can tag
-- staff who don't coach differently. No policy, grant or route is new. Re-created functions are copied from their live bodies
-- (pg_get_functiondef after a reset at migration 104); each changed line is marked "-- 158". Functions whose columns change are dropped
-- and created again, with the grants they had. Messages already sent by team staff are filled in as coaching: every one of them was a coach.

------------------------------------------------------------------------------------------------------------
-- Roles
------------------------------------------------------------------------------------------------------------
alter table app.role add column coaching boolean not null default false;
comment on column app.role.coaching is 'True when holders of this team role coach the team; chat tags them as coaches. Sensitivity: none.';

CREATE OR REPLACE FUNCTION ops.role_definition_json(p_role text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
           'key', r.key, 'label', r.label, 'pluralLabel', r.plural_label, 'description', r.description,
           'scope', r.scope, 'invitable', r.invitable,   -- 026
           'headLabel', r.head_label, 'assistantLabel', r.assistant_label, 'sortOrder', r.sort_order,
           'retired', r.retired_at is not null,
           'coaching', r.coaching,   -- 158
           'permissions', coalesce((select jsonb_agg(rp.permission_key order by rp.permission_key)
                                      from app.role_permission rp where rp.role_key = r.key), '[]'::jsonb))
         || case when exists (select 1 from app.role_position_permission pp where pp.role_key = r.key)   -- 011
                 then jsonb_build_object('positionPermissions', jsonb_build_object(   -- 011
                        'head', coalesce((select jsonb_agg(pp.permission_key order by pp.permission_key)   -- 011
                                            from app.role_position_permission pp where pp.role_key = r.key and pp.position = 'head'), '[]'::jsonb),   -- 011
                        'assistant', coalesce((select jsonb_agg(pp.permission_key order by pp.permission_key)   -- 011
                                                 from app.role_position_permission pp where pp.role_key = r.key and pp.position = 'assistant'), '[]'::jsonb)))   -- 011
                 else '{}'::jsonb end   -- 011
    from app.role r where r.key = p_role
$function$;

CREATE OR REPLACE FUNCTION ops.define_role(p_key text, p_label text, p_plural_label text, p_description text, p_scope app.role_scope, p_invitable boolean, p_head_label text, p_assistant_label text, p_sort_order smallint, p_permissions app.permission_key[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_old jsonb; v_new jsonb; v_exists boolean; v_perms jsonb; v_scope app.role_scope; v_retired boolean;
  v_coaching boolean;   -- 158
begin
  v_perms := coalesce((select jsonb_agg(d.p order by d.p) from (select distinct p from unnest(p_permissions) p) d), '[]'::jsonb);
  select r.scope, r.retired_at is not null, r.coaching into v_scope, v_retired, v_coaching from   -- 158
    app.role r where r.key = p_key for update;
  v_exists := found;
  if v_exists then
    v_old := ops.role_definition_json(p_key);
    if v_scope <> p_scope and (exists (select 1 from app.membership m where m.role = p_key)
                               or exists (select 1 from app.admin_invite i where i.role = p_key)
                               or exists (select 1 from app.league_membership m where m.role = p_key)   -- 008b
                               or exists (select 1 from app.league_invite i where i.role = p_key)) then   -- 008b
      raise exception 'validation_failed' using errcode = 'SM009';
    end if;
    v_new := jsonb_build_object(
      'key', p_key, 'label', p_label, 'pluralLabel', p_plural_label, 'description', p_description,
      'scope', p_scope, 'invitable', p_invitable,
      'headLabel', p_head_label, 'assistantLabel', p_assistant_label, 'sortOrder', p_sort_order,
      'retired', v_retired, 'permissions', v_perms,
      'coaching', v_coaching)   -- 158: not a parameter, so redefining a role keeps it
      || case when v_old ? 'positionPermissions' then jsonb_build_object('positionPermissions', v_old -> 'positionPermissions') else '{}'::jsonb end;   -- 011
    if v_new = v_old then
      return;
    end if;
    update app.role set label = p_label, plural_label = p_plural_label, description = p_description,   -- 026
           scope = p_scope, invitable = p_invitable, head_label = p_head_label, assistant_label = p_assistant_label,
           sort_order = p_sort_order, updated_at = now()
     where key = p_key;
  else
    insert into app.role (key, label, plural_label, description, scope, invitable, head_label, assistant_label, sort_order)   -- 026
    values (p_key, p_label, p_plural_label, p_description, p_scope, p_invitable, p_head_label, p_assistant_label, p_sort_order);   -- 026
  end if;
  delete from app.role_permission rp where rp.role_key = p_key and rp.permission_key <> all (coalesce(p_permissions, '{}'));
  insert into app.role_permission (role_key, permission_key)
  select p_key, d.p from (select distinct p from unnest(p_permissions) p) d
  on conflict do nothing;
  perform app.write_org_audit(case when v_exists then 'role.changed' else 'role.defined' end, 'operator', null, null,
    p_before => v_old, p_after => ops.role_definition_json(p_key));
end $function$;

do $$
declare v_old jsonb := ops.role_definition_json('coach');
begin
  update app.role set coaching = true, updated_at = now() where key = 'coach';
  perform app.write_org_audit('role.changed', 'operator', null, null, p_before => v_old, p_after => ops.role_definition_json('coach'));
end $$;

select ops.define_role('team_mom', 'Team Mom', 'Team Moms',
  'Sees the team''s chat, schedule and staff names. Not the roster or any player''s details.',
  'team', true, null, null, 30::smallint,
  array['own_teams.read', 'own_team_schedules.read', 'own_team_chat.participate']::app.permission_key[]);

------------------------------------------------------------------------------------------------------------
-- Chat posts. The guard is off for the fill (it refuses any change to a removed post); rev is not moved.
------------------------------------------------------------------------------------------------------------
alter table app.chat_post add column sender_coaching boolean;
comment on column app.chat_post.sender_coaching is 'Whether a team staff sender coached, as of sending; null for families and admins. Sensitivity: none.';
alter table app.chat_post disable trigger chat_post_guard;
update app.chat_post set sender_coaching = true where sender_place = 'team_staff';
alter table app.chat_post enable trigger chat_post_guard;
alter table app.chat_post add constraint chat_post_coaching_follows_place check ((sender_place = 'team_staff') = (sender_coaching is not null));

CREATE OR REPLACE FUNCTION app.chat_post_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if old.removed_at is not null then
    -- a removed post changes in no column; the one exception is the cascade of a deleted adult (removed_by_adult_id set null)
    if new.removed_by_adult_id is null and old.removed_by_adult_id is not null
       and (to_jsonb(new) - 'removed_by_adult_id') = (to_jsonb(old) - 'removed_by_adult_id') then
      return new;
    end if;
    -- 031: deleting the event drops the tag of a removed post as well (set null on event_id), and nothing else changes
    if new.event_id is null and old.event_id is not null
       and (to_jsonb(new) - 'event_id') = (to_jsonb(old) - 'event_id') then
      return new;
    end if;
    raise exception 'chat_post_removed' using errcode = 'SM051';
  end if;
  if new.id is distinct from old.id or new.team_id is distinct from old.team_id or new.organization_id is distinct from old.organization_id
     or new.seq is distinct from old.seq or new.sender_adult_id is distinct from old.sender_adult_id
     or new.sender_place is distinct from old.sender_place or new.sender_tag is distinct from old.sender_tag
     or new.sender_coaching is distinct from old.sender_coaching   -- 158
     or new.quote_post_id is distinct from old.quote_post_id or new.created_at is distinct from old.created_at then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  if new.event_id is distinct from old.event_id and new.event_id is not null then   -- 031: a tag is set when the post is sent, only the event delete drops it
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  if new.event_id is null and old.event_id is not null then
    new.rev := nextval('app.chat_rev_seq');   -- 031: readers pick the dropped tag up through chat_changes
  end if;
  return new;
end $function$;

------------------------------------------------------------------------------------------------------------
-- Membership. Someone with two team roles on one team shows the coaching one.
------------------------------------------------------------------------------------------------------------
drop function app.chat_member_rooms(uuid);
CREATE OR REPLACE FUNCTION app.chat_member_rooms(p_adult uuid)
 RETURNS TABLE(team_id uuid, organization_id uuid, place app.chat_place, tag text, joined_at timestamp with time zone, coaching boolean)   -- 158
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with paths as (
    select a.team_id, a.organization_id, 'team_staff'::app.chat_place as place,
           coalesce(case when a.position = 'head' then r.head_label else r.label end, r.label) as tag,
           greatest(a.created_at, m.started_at) as started,
           r.coaching   -- 158
      from app.team_assignment a
      join app.membership m on m.id = a.membership_id and m.status = 'active'
      join app.role r on r.key = m.role
     where a.adult_id = p_adult and a.status = 'active'
       and exists (select 1 from app.role_permission rp where rp.role_key = m.role and rp.permission_key = 'own_team_chat.participate')
    union all
    select s.team_id, s.organization_id, 'family'::app.chat_place, null::text, greatest(g.started_at, sp.started_at), null::boolean   -- 158
      from app.guardianship g
      join app.season_registration s on s.child_id = g.child_id and s.status = 'active' and s.team_id is not null
      join app.team_spot sp on sp.registration_id = s.id and sp.ended_at is null
     where g.adult_id = p_adult and g.status = 'active'
  )
  select distinct on (p.team_id) p.team_id, p.organization_id, p.place, p.tag,
         min(p.started) over (partition by p.team_id) as joined_at, p.coaching   -- 158
    from paths p
   order by p.team_id, (p.place = 'family'), p.coaching desc, p.tag   -- 158
$function$;
revoke all on function app.chat_member_rooms(uuid) from public, anon, authenticated, service_role, api_service, sm_operator;

drop function app.chat_member_place(uuid, uuid);
CREATE OR REPLACE FUNCTION app.chat_member_place(p_team uuid, p_adult uuid)
 RETURNS TABLE(place app.chat_place, tag text, joined_at timestamp with time zone, coaching boolean)   -- 158
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.place, m.tag, m.joined_at, m.coaching from app.chat_member_rooms(p_adult) m where m.team_id = p_team   -- 158
$function$;
revoke all on function app.chat_member_place(uuid, uuid) from public, anon, authenticated, service_role, api_service, sm_operator;

drop function app.chat_people(uuid);
CREATE OR REPLACE FUNCTION app.chat_people(p_team uuid)
 RETURNS TABLE(adult_id uuid, place app.chat_place, tag text, grp integer, position_rank integer, coaching boolean)   -- 158
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with t as (select x.id, x.organization_id from app.team x where x.id = p_team),
  staff as (
    select a.adult_id, 'team_staff'::app.chat_place as place,
           coalesce(case when a.position = 'head' then r.head_label else r.label end, r.label) as tag,
           1 as grp, case when a.position = 'head' then 0 else 1 end as position_rank,
           r.coaching   -- 158
      from app.team_assignment a
      join app.membership m on m.id = a.membership_id and m.status = 'active'
      join app.role r on r.key = m.role
     where a.team_id = p_team and a.status = 'active'
       and app.role_holds_permission(m.role, 'own_team_chat.participate')
  ), fam as (
    select g.adult_id, 'family'::app.chat_place as place, null::text as tag, 3 as grp, 1 as position_rank, null::boolean as coaching   -- 158
      from app.season_registration s
      join app.team_spot sp on sp.registration_id = s.id and sp.ended_at is null
      join app.guardianship g on g.child_id = s.child_id and g.status = 'active'
     where s.team_id = p_team and s.status = 'active'
  ), mem as (
    select distinct on (u.adult_id) u.adult_id, u.place, u.tag, u.grp, u.position_rank, u.coaching   -- 158
      from (select * from staff union all select * from fam) u
     order by u.adult_id, u.grp, u.coaching desc, u.position_rank, u.tag   -- 158
  ), adm as (
    select s.adult_id, 'org_moderator'::app.chat_place as place, app.chat_moderator_tag(t.organization_id, s.adult_id) as tag,
           2 as grp, 1 as position_rank, null::boolean as coaching   -- 158
      from app.chat_room_state s cross join t
     where s.team_id = p_team and s.admin_posted_at is not null
       and app.adult_holds_permission(s.adult_id, t.organization_id, 'team_chats.read')
       and s.adult_id not in (select m.adult_id from mem m)
  )
  select m.adult_id, m.place, m.tag, m.grp, m.position_rank, m.coaching from mem m   -- 158
  union all
  select a.adult_id, a.place, a.tag, a.grp, a.position_rank, a.coaching from adm a   -- 158
$function$;
revoke all on function app.chat_people(uuid) from public, anon, authenticated, service_role, api_service, sm_operator;

drop function app.chat_room_people(uuid);
CREATE OR REPLACE FUNCTION app.chat_room_people(p_team uuid)
 RETURNS TABLE(adult_id uuid, name text, place app.chat_place, tag text, grp integer, coaching boolean)   -- 158
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select cp.adult_id, app.display_name(cp.adult_id), cp.place, cp.tag, cp.grp, cp.coaching   -- 158
    from app.chat_people(p_team) cp
   where authz.can_read_chat(p_team)
   order by cp.grp, cp.position_rank, app.display_name(cp.adult_id), cp.adult_id
$function$;
revoke all on function app.chat_room_people(uuid) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.chat_room_people(uuid) to authenticated;

------------------------------------------------------------------------------------------------------------
-- Sending and reading posts
------------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.send_chat_post(p_team uuid, p_post uuid, p_text text, p_quote uuid, p_mentions uuid[], p_event uuid DEFAULT NULL::uuid)
 RETURNS TABLE(post_id uuid, replayed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_actor uuid := app.require_actor();
  v_existing app.chat_post; v_org uuid; v_place app.chat_place; v_tag text; v_room app.chat_room;
  v_coaching boolean;   -- 158
  v_text text; v_quote app.chat_post; v_event uuid; v_fk text; v_mentions uuid[]; v_seq bigint; v_arch text; v_m uuid;
begin
  if p_post is null then
    raise exception 'validation_failed' using errcode = 'SM009', detail = 'postId:required';
  end if;
  select * into v_existing from app.chat_post x where x.id = p_post;
  if found then
    if v_existing.sender_adult_id = v_actor and v_existing.team_id = p_team then
      return query select p_post, true;
      return;
    end if;
    raise exception 'validation_failed' using errcode = 'SM009', detail = 'postId:taken';
  end if;

  select m.place, m.tag, m.coaching into v_place, v_tag, v_coaching from app.chat_member_place(p_team, v_actor) m;   -- 158
  if v_place is null then
    select t.organization_id into v_org from app.team t where t.id = p_team;
    if v_org is null then
      raise exception 'not_found' using errcode = 'SM001';
    end if;
    if not authz.holds_permission(v_org, 'team_chats.moderate') then   -- 036: refused before the room is locked
      raise exception 'not_found' using errcode = 'SM001';
    end if;
    perform app.chat_room_lock(p_team);   -- 036: the room before the organization, like every other command
    perform app.require_permission(v_org, 'team_chats.moderate');
    v_place := 'org_moderator';
    v_tag := app.chat_moderator_tag(v_org, v_actor);
  end if;

  v_room := app.chat_room_lock(p_team);
  v_arch := app.chat_room_archived(p_team);
  if v_arch = 'season' then
    raise exception 'season_archived' using errcode = 'SM026';
  elsif v_arch = 'team' then
    raise exception 'team_archived' using errcode = 'SM030';
  end if;

  v_text := app.chat_normalize_text(p_text);
  if v_text is null then
    raise exception 'validation_failed' using errcode = 'SM009', detail = 'text:required';
  end if;
  if char_length(v_text) > 1000 then
    raise exception 'validation_failed' using errcode = 'SM009', detail = 'text:too_long';
  end if;

  if p_quote is not null then
    select * into v_quote from app.chat_post q where q.id = p_quote and q.team_id = p_team;
    if not found then
      raise exception 'validation_failed' using errcode = 'SM009', detail = 'quotePostId:invalid';
    end if;
    if v_quote.removed_at is not null then
      raise exception 'chat_post_removed' using errcode = 'SM051';
    end if;
  end if;

  if p_event is not null then   -- 031: only an event of this room's team; one detail for "missing", "other team" and "other org"
    select e.id into v_event from app.team_event e where e.id = p_event and e.team_id = p_team;
    if v_event is null then
      raise exception 'validation_failed' using errcode = 'SM009', detail = 'eventId:invalid';
    end if;
  end if;

  v_mentions := app.chat_check_mentions(p_team, v_actor, v_place, v_text, p_mentions);

  begin   -- 031: the event may be deleted between the check above and this insert; the foreign key then refuses it the same way
    insert into app.chat_post (id, team_id, organization_id, sender_adult_id, sender_place, sender_tag, sender_coaching, body, quote_post_id, event_id)   -- 158
    values (p_post, p_team, v_room.organization_id, v_actor, v_place, v_tag, v_coaching, v_text, p_quote, v_event)   -- 158
    returning seq into v_seq;
  exception when foreign_key_violation then
    get stacked diagnostics v_fk = constraint_name;
    if v_fk = 'chat_post_event_id_team_id_fkey' then
      raise exception 'validation_failed' using errcode = 'SM009', detail = 'eventId:invalid';
    end if;
    raise;
  end;
  foreach v_m in array v_mentions loop
    insert into app.chat_mention (post_id, adult_id, team_id, organization_id, snapshot)
    values (p_post, v_m, p_team, v_room.organization_id, app.display_name(v_m));
  end loop;

  insert into app.chat_room_state (team_id, adult_id, organization_id, read_seq, admin_posted_at)
  values (p_team, v_actor, v_room.organization_id, v_seq, case when v_place = 'org_moderator' then now() end)
  on conflict (team_id, adult_id) do update
    set read_seq = greatest(app.chat_room_state.read_seq, excluded.read_seq),
        admin_posted_at = coalesce(app.chat_room_state.admin_posted_at, excluded.admin_posted_at),
        updated_at = now();

  perform app.chat_queue_push(p_post, null);
  perform app.chat_live(p_team);
  return query select p_post, false;
end $function$;

drop function app.chat_post_rows(uuid, uuid[], timestamp with time zone);
CREATE OR REPLACE FUNCTION app.chat_post_rows(p_team uuid, p_ids uuid[], p_at timestamp with time zone)
 RETURNS TABLE(post_id uuid, seq text, rev text, version integer, sender_adult_id uuid, sender_name text, sender_place app.chat_place, sender_tag text, created_at timestamp with time zone, local_date date, local_time text, body text, removed boolean, edited boolean, quote_post_id uuid, quote_seq text, quote_sender_name text, quote_body text, quote_removed boolean, mentions jsonb, reactions jsonb, editable_until timestamp with time zone, can_edit boolean, can_remove boolean, can_report boolean, can_react boolean, reported_by_me boolean, event jsonb, sender_coaching boolean)   -- 158
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_me uuid := authz.current_adult_id();
  v_org uuid; v_zone text; v_archived boolean; v_head boolean; v_admin boolean; v_can_post boolean; v_sched boolean;
begin
  select t.organization_id into v_org from app.team t where t.id = p_team;
  v_zone := app.org_time_zone(v_org);
  v_archived := app.chat_room_archived(p_team) is not null;
  v_head := p_team in (select authz.my_team_ids_with('own_team_chat.moderate'));
  v_admin := authz.has_permission(v_org, 'team_chats.moderate');
  v_can_post := authz.can_post_chat(p_team);
  v_sched := authz.can_read_team_schedule(p_team);   -- event details only for readers of the team's schedule
  return query
    with people as materialized (select cp.adult_id from app.chat_people(p_team) cp)
    select p.id, p.seq::text, p.rev::text, p.version, p.sender_adult_id, app.display_name(p.sender_adult_id), p.sender_place, p.sender_tag,
           p.created_at, (p.created_at at time zone v_zone)::date, to_char(p.created_at at time zone v_zone, 'HH24:MI'),
           p.body, p.removed_at is not null, p.edited_at is not null,
           p.quote_post_id, q.seq::text, case when q.id is not null then app.display_name(q.sender_adult_id) end, q.body, q.removed_at is not null,
           case when p.removed_at is not null then '[]'::jsonb
                else coalesce((select jsonb_agg(jsonb_build_object('adultId', mn.adult_id, 'name', app.display_name(mn.adult_id),
                                                                    'snapshot', mn.snapshot,
                                                                    'inRoom', mn.adult_id in (select pe.adult_id from people pe))
                                                order by mn.snapshot, mn.adult_id)
                                 from app.chat_mention mn where mn.post_id = p.id), '[]'::jsonb) end,
           case when p.removed_at is not null then '[]'::jsonb
                else coalesce((select jsonb_agg(jsonb_build_object('emoji', e.emoji, 'count', e.n, 'mine', e.mine) order by e.emoji)
                                 from (select rx.emoji, count(*) as n, bool_or(rx.adult_id = v_me) as mine
                                         from app.chat_reaction rx where rx.post_id = p.id group by rx.emoji) e), '[]'::jsonb) end,
           case when p.sender_adult_id = v_me and p.removed_at is null and p.created_at + interval '15 minutes' > p_at
                then p.created_at + interval '15 minutes' end,
           p.sender_adult_id = v_me and p.removed_at is null and not v_archived and p.created_at + interval '15 minutes' > p_at,
           p.removed_at is null and not v_archived and (p.sender_adult_id = v_me or v_head or v_admin),
           p.sender_adult_id <> v_me and p.removed_at is null
             and not exists (select 1 from app.chat_report r where r.post_id = p.id and r.reporter_adult_id = v_me),
           p.removed_at is null and not v_archived and v_can_post,
           exists (select 1 from app.chat_report r where r.post_id = p.id and r.reporter_adult_id = v_me),
           case when p.event_id is not null and p.removed_at is null and v_sched
                then (select jsonb_build_object('id', e.id, 'kind', e.kind, 'date', e.event_date, 'startTime', to_char(e.start_time, 'HH24:MI'),
                                                'cancelled', e.cancelled_at is not null, 'ended', e.ends_at <= p_at,
                                                'endsAt', to_char(e.ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                                                'location', e.location,
                                                'arriveTime', to_char(e.arrive_time, 'HH24:MI'), 'opponent', e.opponent, 'homeAway', e.home_away,   -- 179
                                                'changed', coalesce(e.last_change_at > p.created_at, false),
                                                'was', case when e.last_change_at > p.created_at and e.ends_at > p_at then e.last_change_was end,   -- 179
                                                'cancel', case when e.cancelled_at is not null
                                                               then jsonb_build_object('reason', e.cancel_reason, 'reasonText', e.cancel_reason_text,
                                                                                       'afterPost', e.cancelled_at > p.created_at) end)
                        from app.team_event e where e.id = p.event_id and e.team_id = p.team_id) end,
           p.sender_coaching   -- 158
      from app.chat_post p
      left join app.chat_post q on q.id = p.quote_post_id
     where p.team_id = p_team and p.id = any (p_ids)
     order by p.seq;
end $function$;
revoke all on function app.chat_post_rows(uuid, uuid[], timestamp with time zone) from public, anon, authenticated, service_role, api_service, sm_operator;

drop function app.chat_post(uuid, timestamp with time zone);
CREATE OR REPLACE FUNCTION app.chat_post(p_post uuid, p_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(post_id uuid, seq text, rev text, version integer, sender_adult_id uuid, sender_name text, sender_place app.chat_place, sender_tag text, created_at timestamp with time zone, local_date date, local_time text, body text, removed boolean, edited boolean, quote_post_id uuid, quote_seq text, quote_sender_name text, quote_body text, quote_removed boolean, mentions jsonb, reactions jsonb, editable_until timestamp with time zone, can_edit boolean, can_remove boolean, can_report boolean, can_react boolean, reported_by_me boolean, event jsonb, sender_coaching boolean)   -- 158
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare v_team uuid;
begin
  select x.team_id into v_team from app.chat_post x where x.id = p_post;
  if v_team is null or not authz.can_read_chat(v_team) then
    return;
  end if;
  return query select * from app.chat_post_rows(v_team, array[p_post], p_at);
end $function$;
revoke all on function app.chat_post(uuid, timestamp with time zone) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.chat_post(uuid, timestamp with time zone) to authenticated;

drop function app.chat_posts(uuid, bigint, bigint, uuid, text, integer, timestamp with time zone);
CREATE OR REPLACE FUNCTION app.chat_posts(p_team uuid, p_before bigint, p_after bigint, p_around uuid, p_anchor text, p_limit integer, p_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(post_id uuid, seq text, rev text, version integer, sender_adult_id uuid, sender_name text, sender_place app.chat_place, sender_tag text, created_at timestamp with time zone, local_date date, local_time text, body text, removed boolean, edited boolean, quote_post_id uuid, quote_seq text, quote_sender_name text, quote_body text, quote_removed boolean, mentions jsonb, reactions jsonb, editable_until timestamp with time zone, can_edit boolean, can_remove boolean, can_report boolean, can_react boolean, reported_by_me boolean, event jsonb, sender_coaching boolean, more_before boolean, more_after boolean)   -- 158
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_me uuid := authz.current_adult_id();
  v_n int := greatest(1, least(coalesce(p_limit, 50), 100));
  v_modes int := (p_before is not null)::int + (p_after is not null)::int + (p_around is not null)::int + (p_anchor is not null)::int;
  v_anchor text := p_anchor;
  v_at_seq bigint; v_ids uuid[]; v_min bigint; v_max bigint; v_state app.chat_room_state; v_joined timestamptz; v_first bigint;
begin
  if p_team is null or not authz.can_read_chat(p_team) then
    return;
  end if;
  if v_modes <> 1 or (p_anchor is not null and p_anchor <> all (array['unread', 'latest'])) then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  if p_before is not null then
    select array_agg(x.id), min(x.seq), max(x.seq) into v_ids, v_min, v_max
      from (select p.id, p.seq from app.chat_post p where p.team_id = p_team and p.seq < p_before order by p.seq desc limit v_n) x;
  elsif p_after is not null then
    select array_agg(x.id), min(x.seq), max(x.seq) into v_ids, v_min, v_max
      from (select p.id, p.seq from app.chat_post p where p.team_id = p_team and p.seq > p_after order by p.seq limit v_n) x;
  elsif p_around is not null then
    select p.seq into v_at_seq from app.chat_post p where p.team_id = p_team and p.id = p_around;
    if v_at_seq is null then
      raise exception 'validation_failed' using errcode = 'SM009', detail = 'around:invalid';
    end if;
    select array_agg(x.id), min(x.seq), max(x.seq) into v_ids, v_min, v_max
      from ((select p.id, p.seq from app.chat_post p where p.team_id = p_team and p.seq <= v_at_seq order by p.seq desc limit 26)
            union all
            (select p.id, p.seq from app.chat_post p where p.team_id = p_team and p.seq > v_at_seq order by p.seq limit 25)) x;
  else
    if v_anchor = 'unread' then
      select * into v_state from app.chat_room_state st where st.team_id = p_team and st.adult_id = v_me;
      select coalesce((select m.joined_at from app.chat_member_place(p_team, v_me) m), v_state.admin_posted_at) into v_joined;
      select min(p.seq) into v_first from app.chat_post p
       where p.team_id = p_team and p.sender_adult_id <> v_me and p.removed_at is null
         and p.seq > app.chat_unread_floor(p_team, coalesce(v_state.read_seq, 0), v_joined);
      if v_first is null then
        v_anchor := 'latest';
      end if;
    end if;
    if v_anchor = 'unread' then
      select array_agg(x.id), min(x.seq), max(x.seq) into v_ids, v_min, v_max
        from ((select p.id, p.seq from app.chat_post p where p.team_id = p_team and p.seq < v_first order by p.seq desc limit 25)
              union all
              (select p.id, p.seq from app.chat_post p where p.team_id = p_team and p.seq >= v_first order by p.seq limit v_n)) x;
    else
      select array_agg(x.id), min(x.seq), max(x.seq) into v_ids, v_min, v_max
        from (select p.id, p.seq from app.chat_post p where p.team_id = p_team order by p.seq desc limit v_n) x;
    end if;
  end if;
  if v_ids is null then
    return;
  end if;
  return query
    select r.*,
           exists (select 1 from app.chat_post p where p.team_id = p_team and p.seq < v_min),
           exists (select 1 from app.chat_post p where p.team_id = p_team and p.seq > v_max)
      from app.chat_post_rows(p_team, v_ids, p_at) r;
end $function$;
revoke all on function app.chat_posts(uuid, bigint, bigint, uuid, text, integer, timestamp with time zone) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.chat_posts(uuid, bigint, bigint, uuid, text, integer, timestamp with time zone) to authenticated;

drop function app.chat_changes(uuid, bigint, integer, timestamp with time zone);
CREATE OR REPLACE FUNCTION app.chat_changes(p_team uuid, p_since_rev bigint, p_limit integer, p_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(post_id uuid, seq text, rev text, version integer, sender_adult_id uuid, sender_name text, sender_place app.chat_place, sender_tag text, created_at timestamp with time zone, local_date date, local_time text, body text, removed boolean, edited boolean, quote_post_id uuid, quote_seq text, quote_sender_name text, quote_body text, quote_removed boolean, mentions jsonb, reactions jsonb, editable_until timestamp with time zone, can_edit boolean, can_remove boolean, can_report boolean, can_react boolean, reported_by_me boolean, event jsonb, sender_coaching boolean, max_rev text, more boolean)   -- 158
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_n int := greatest(1, least(coalesce(p_limit, 200), 200));
  v_ids uuid[]; v_last bigint; v_more boolean; v_current bigint;
begin
  if p_team is null or not authz.can_read_chat(p_team) then
    return;
  end if;
  select array_agg(x.id), max(x.rev) into v_ids, v_last
    from (select p.id, p.rev from app.chat_post p where p.team_id = p_team and p.rev > coalesce(p_since_rev, 0) order by p.rev limit v_n) x;
  if v_ids is null then
    return;
  end if;
  v_more := exists (select 1 from app.chat_post p where p.team_id = p_team and p.rev > v_last);
  select max(p.rev) into v_current from app.chat_post p where p.team_id = p_team;
  return query
    select r.*, (case when v_more then v_last else v_current end)::text, v_more
      from app.chat_post_rows(p_team, v_ids, p_at) r
     order by r.rev::bigint;
end $function$;
revoke all on function app.chat_changes(uuid, bigint, integer, timestamp with time zone) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.chat_changes(uuid, bigint, integer, timestamp with time zone) to authenticated;

drop function app.chat_report_detail(uuid, uuid, timestamp with time zone);
CREATE OR REPLACE FUNCTION app.chat_report_detail(p_org uuid, p_report uuid, p_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(report_id uuid, version integer, created_at timestamp with time zone, local_date date, local_time text, note text, reporter_name text, reporter_place app.chat_place, reporter_tag text, closed_at timestamp with time zone, closed_local_date date, closed_local_time text, closed_by_name text, team_id uuid, team_name text, season_name text, archived boolean, post_id uuid, post_seq text, sender_name text, sender_place app.chat_place, sender_tag text, post_created_at timestamp with time zone, post_local_date date, post_local_time text, removed boolean, current_text text, removed_text text, earlier_texts jsonb, can_remove boolean, can_close boolean, sender_coaching boolean)   -- 158
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare v_me uuid := authz.current_adult_id(); v_zone text;
begin
  -- p_at is the caller's clock, as every chat read takes; a null clock reads nothing
  if p_at is null or p_org is null or not authz.has_permission(p_org, 'chat_reports.manage') then
    return;
  end if;
  v_zone := app.org_time_zone(p_org);
  return query
    select r.id, r.version, r.created_at, (r.created_at at time zone v_zone)::date, to_char(r.created_at at time zone v_zone, 'HH24:MI'),
           r.note, app.display_name(r.reporter_adult_id), r.reporter_place,
           (select cp.tag from app.chat_people(r.team_id) cp where cp.adult_id = r.reporter_adult_id),
           r.closed_at, (r.closed_at at time zone v_zone)::date, to_char(r.closed_at at time zone v_zone, 'HH24:MI'),
           app.display_name(r.closed_by_adult_id),
           t.id, t.name, s.name, (t.archived_at is not null or s.archived_at is not null),
           p.id, p.seq::text, app.display_name(p.sender_adult_id), p.sender_place, p.sender_tag,
           p.created_at, (p.created_at at time zone v_zone)::date, to_char(p.created_at at time zone v_zone, 'HH24:MI'),
           p.removed_at is not null, p.body,
           (select h.body from app.chat_post_history h where h.post_id = p.id and h.kind = 'removed' order by h.id desc limit 1),
           coalesce((select jsonb_agg(jsonb_build_object('text', h.body, 'localDate', (h.recorded_at at time zone v_zone)::date,
                                                          'localTime', to_char(h.recorded_at at time zone v_zone, 'HH24:MI')) order by h.id)
                       from app.chat_post_history h where h.post_id = p.id and h.kind = 'edited'), '[]'::jsonb),
           p.removed_at is null and (t.archived_at is null and s.archived_at is null) and authz.has_permission(p_org, 'team_chats.moderate'),
           r.closed_at is null,
           p.sender_coaching   -- 158
      from app.chat_report r
      join app.chat_post p on p.id = r.post_id
      join app.team t on t.id = r.team_id
      join app.season s on s.id = t.season_id
     where r.id = p_report and r.organization_id = p_org and p.sender_adult_id <> v_me;
end $function$;
revoke all on function app.chat_report_detail(uuid, uuid, timestamp with time zone) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.chat_report_detail(uuid, uuid, timestamp with time zone) to authenticated;

------------------------------------------------------------------------------------------------------------
-- "First team role": someone who is coach and Team Mom of one team is labelled as the coach, whichever was added first.
------------------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app.notify_schedule(p_actor uuid, p_as app.schedule_actor, p_team uuid, p_event uuid, p_entry bigint, p_change text, p_urgent boolean, p_params jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  t app.team; v_params jsonb; v_adult uuid; v_child uuid; v_names jsonb; v_id uuid; v_n int := 0; v_seen uuid[] := array[p_actor];
  v_g app.notice_kind; v_s app.notice_kind; e record;
begin
  if p_change is null or p_change <> all (array['added', 'changed', 'cancelled', 'removed']) then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  select * into t from app.team x where x.id = p_team;
  v_g := ('schedule_event_' || p_change)::app.notice_kind;
  v_s := ('staff_schedule_event_' || p_change)::app.notice_kind;
  v_params := coalesce(p_params, '{}'::jsonb)
              || jsonb_build_object('orgName', (select o.name from app.organization o where o.id = t.organization_id), 'teamName', t.name);
  if p_as <> 'org' then   -- the coach path (the only other label of app.schedule_actor; a role key is never named in a function body, 037)
    v_params := v_params || jsonb_build_object(
      'actorName', app.display_name(p_actor),
      'actorRoleLabel', (select ro.label from app.team_assignment a
                           join app.membership m on m.id = a.membership_id and m.status = 'active'
                           join app.role ro on ro.key = a.role_key
                          where a.team_id = p_team and a.adult_id = p_actor and a.status = 'active'
                          order by ro.coaching desc, a.created_at, a.id limit 1));   -- 158
  end if;
  -- the whitelist: exactly these keys, with these shapes
  for e in select x.key, x.value from jsonb_each(v_params) x loop
    if e.key <> all (array['orgName', 'teamName', 'actorName', 'actorRoleLabel', 'eventKind', 'eventCount', 'eventDate', 'startTime',
                           'opponent', 'changes', 'cancelReason', 'cancelReasonText'])
       or (e.key = 'eventCount' and (jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^[1-9][0-9]*$'))
       or (e.key = 'changes' and (jsonb_typeof(e.value) <> 'object'
                                  or exists (select 1 from jsonb_object_keys(e.value) c where c <> all (array['fields', 'was', 'now']))
                                  or not (e.value ?& array['fields', 'was', 'now'])))
       or (e.key not in ('eventCount', 'changes') and jsonb_typeof(e.value) <> 'string') then
      raise exception 'validation_failed' using errcode = 'SM009';
    end if;
  end loop;

  for v_adult, v_child, v_names in
    select g.adult_id, (array_agg(c.id order by c.first_name, c.id))[1], jsonb_agg(c.first_name order by c.first_name, c.id)
      from app.season_registration r
      join app.guardianship g on g.child_id = r.child_id and g.status = 'active'
      join app.child c on c.id = r.child_id
     where r.team_id = p_team and r.status = 'active' and g.adult_id <> p_actor
     group by g.adult_id
     order by min(c.first_name), g.adult_id
  loop
    insert into app.notice (recipient_adult_id, kind, audience, child_id, team_id, team_event_id, audit_entry_id, urgent, params, created_at)
    values (v_adult, v_g, 'guardian', v_child, p_team, p_event, p_entry, p_urgent,
            v_params || jsonb_build_object('childFirstNames', v_names), clock_timestamp())
    returning id into v_id;
    insert into app.push_outbox (notice_id, push_registration_id)
    select v_id, r.id from app.push_registration r where r.adult_id = v_adult;
    v_seen := v_seen || v_adult;
    v_n := v_n + 1;
  end loop;

  for v_adult in
    select distinct a.adult_id
      from app.team_assignment a
      join app.membership m on m.id = a.membership_id and m.status = 'active'
      join app.role_permission rp on rp.role_key = m.role and rp.permission_key = 'own_team_schedules.read'
     where a.team_id = p_team and a.status = 'active' and a.adult_id <> all (v_seen)
     order by a.adult_id
  loop
    insert into app.notice (recipient_adult_id, kind, audience, organization_id, team_id, team_event_id, audit_entry_id, urgent, params, created_at)
    values (v_adult, v_s, 'subject', t.organization_id, p_team, p_event, p_entry, p_urgent, v_params, clock_timestamp())
    returning id into v_id;
    insert into app.push_outbox (notice_id, push_registration_id)
    select v_id, r.id from app.push_registration r where r.adult_id = v_adult;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION app.team_event_detail(p_event uuid, p_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(id uuid, version integer, team_id uuid, kind app.team_event_kind, event_date date, start_time time without time zone, end_time time without time zone, arrive_time time without time zone, location text, opponent text, home_away app.home_away, notes text, cancel_reason app.event_cancel_reason, cancel_reason_text text, changed_was jsonb, ended boolean, within_day boolean, team_name text, team_archived boolean, division_id uuid, division_name text, season_id uuid, season_name text, season_start date, season_end date, season_archived boolean, org_id uuid, org_name text, my_name text, my_role_label text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare v_team uuid;
begin
  select x.team_id into v_team from app.team_event x where x.id = p_event;
  if not found or not authz.can_read_team_schedule(v_team) then
    raise exception 'not_found' using errcode = 'SM001';
  end if;
  return query
    select r.id, r.version, r.team_id, r.kind, r.event_date, r.start_time, r.end_time, r.arrive_time, r.location, r.opponent,
           r.home_away, r.notes, r.cancel_reason, r.cancel_reason_text, r.changed_was, r.ended, r.within_day,
           t.name, t.archived_at is not null, t.division_id, d.name, s.id, s.name, s.start_date, s.end_date, s.archived_at is not null,
           o.id, o.name,
           case when m.label is not null then app.display_name(authz.current_adult_id()) end, m.label
      from app.team_event_rows(array[v_team], p_at) r
      join app.team t on t.id = r.team_id
      join app.division d on d.id = t.division_id
      join app.season s on s.id = t.season_id
      join app.organization o on o.id = t.organization_id
      left join lateral (select ro.label from app.team_assignment a
                           join app.membership mm on mm.id = a.membership_id and mm.status = 'active'
                           join app.role ro on ro.key = a.role_key
                          where a.team_id = r.team_id and a.adult_id = authz.current_adult_id() and a.status = 'active'
                          order by ro.coaching desc, a.created_at, a.id limit 1) m on true   -- 158
     where r.id = p_event;
end $function$;
