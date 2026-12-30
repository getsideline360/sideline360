-- 103 (specs/157-going-in-chat): what the event cards in a team chat need for Going / Not going. A definer read (ADR 0015):
-- the number of children going, the post that carries the bar, and the caller's own children with their answers.
-- app.event_answer's policy, app.set_event_answers and the clearing trigger are unchanged. A function only: no row changes.

-- No rows unless the caller reads both the room and the team's schedule. One row per id that is an event of the team, not
-- cancelled, not ended at p_at and with a post in the room that isn't removed; other ids give no row, not told apart.
-- SM009: more than 50 ids (CHAT_EVENT_ANSWERS_MAX in contracts; configured, not measured).
create function app.chat_event_answers(p_team uuid, p_events uuid[], p_at timestamptz default now())
returns table (event_id uuid, starts_at timestamptz, going int, bar_post_id uuid, children jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if cardinality(p_events) > 50 then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  if authz.can_read_chat(p_team) is not true or authz.can_read_team_schedule(p_team) is not true then
    return;
  end if;
  return query
    select e.id, e.starts_at,
           (select count(*)::int
              from app.event_answer a
             where a.event_id = e.id and a.going
               and exists (select 1 from app.season_registration sr
                            where sr.child_id = a.child_id and sr.team_id = p_team and sr.status = 'active')),
           bar.id,
           coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', coalesce(c.preferred_name, c.first_name), 'going', a.going)
                                      order by coalesce(c.preferred_name, c.first_name), c.id)
                       from app.season_registration sr
                       join app.child c on c.id = sr.child_id
                       left join app.event_answer a on a.event_id = e.id and a.child_id = c.id
                      where sr.team_id = p_team and sr.status = 'active'
                        and sr.child_id in (select authz.my_active_child_ids())), '[]'::jsonb)
      from app.team_event e
     cross join lateral (select p.id from app.chat_post p
                          where p.team_id = p_team and p.event_id = e.id and p.removed_at is null
                          order by p.seq desc
                          limit 1) bar
     where e.id = any (p_events) and e.team_id = p_team and e.cancelled_at is null and e.ends_at > p_at;
end $$;
revoke all on function app.chat_event_answers(uuid, uuid[], timestamptz) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.chat_event_answers(uuid, uuid[], timestamptz) to authenticated;
