-- 104 (specs/179-chat-card-opponent-arrive): a post's event also says when to arrive, who the game is against, home or away, and, when it
-- changed after the post and hasn't ended, the values before the last change (as app.team_event_rows gives the schedule). Same guard as
-- migrations 84 and 85: readers of the team's schedule, not on a removed post. And a new opponent or home/away moves `rev` on the event's
-- posts, so an open room reads them again. A function and a trigger only: no row changes. Body copied from migration 85; changed lines are
-- marked "-- 179". No push: chat_queue_push is untouched (Principle VII).

create or replace function app.chat_post_rows(p_team uuid, p_ids uuid[], p_at timestamp with time zone)
 RETURNS TABLE(post_id uuid, seq text, rev text, version integer, sender_adult_id uuid, sender_name text, sender_place app.chat_place, sender_tag text, created_at timestamp with time zone, local_date date, local_time text, body text, removed boolean, edited boolean, quote_post_id uuid, quote_seq text, quote_sender_name text, quote_body text, quote_removed boolean, mentions jsonb, reactions jsonb, editable_until timestamp with time zone, can_edit boolean, can_remove boolean, can_report boolean, can_react boolean, reported_by_me boolean, event jsonb)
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
                        from app.team_event e where e.id = p.event_id and e.team_id = p.team_id) end
      from app.chat_post p
      left join app.chat_post q on q.id = p.quote_post_id
     where p.team_id = p_team and p.id = any (p_ids)
     order by p.seq;
end $function$;

-- 85's trigger, also on the opponent and home/away (the function is unchanged).
drop trigger team_event_touch_posts on app.team_event;
create trigger team_event_touch_posts after update on app.team_event
  for each row
  when ((old.event_date, old.start_time, old.end_time, old.arrive_time, old.location, old.opponent, old.home_away, old.cancelled_at)
        is distinct from
        (new.event_date, new.start_time, new.end_time, new.arrive_time, new.location, new.opponent, new.home_away, new.cancelled_at))
  execute function app.team_event_touch_posts();
