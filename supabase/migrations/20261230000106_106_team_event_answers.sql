-- 106 (specs/156-coach-going): who is coming to one team event, for the team's staff and the club's admins. A definer read
-- (ADR 0015): the numbers and, for those allowed, the children's first and last names with their answers.
-- app.event_answer's policy, app.set_event_answers and the clearing trigger are unchanged. A function only: no row changes.

-- Counts need the team's schedule (the caller's own team, or schedules.read on the club). Names also need the team's roster
-- (own team, or registrations.read with schedules.read on the club); otherwise names is null. No row unless the event is on
-- p_team, not cancelled and not ended at p_at; those cases are not told apart. The roster is the team's active registrations.
create function app.team_event_answers(p_team uuid, p_event uuid, p_at timestamptz default now())
returns table (starts_at timestamptz, roster int, going int, not_going int, no_answer int, names jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_org uuid;
  v_club boolean;
  v_names boolean;
begin
  select t.organization_id into v_org from app.team t where t.id = p_team;
  v_club := authz.has_permission(v_org, 'schedules.read');
  if v_club is not true
     and (p_team in (select authz.my_team_ids_with('own_team_schedules.read'))) is not true then
    return;
  end if;
  v_names := (p_team in (select authz.my_team_ids_with('own_team_rosters.read'))) is true
             or (v_club is true and authz.has_permission(v_org, 'registrations.read'));
  return query
    select e.starts_at, r.roster, r.going, r.not_going, r.no_answer,
           case when v_names then r.names end
      from app.team_event e
     cross join lateral (
       select count(*)::int as roster,
              (count(*) filter (where a.going))::int as going,
              (count(*) filter (where not a.going))::int as not_going,
              (count(*) filter (where a.going is null))::int as no_answer,
              coalesce(jsonb_agg(jsonb_build_object('firstName', c.first_name, 'lastName', c.last_name, 'going', a.going)
                                 order by lower(c.last_name), lower(c.first_name), sr.id), '[]'::jsonb) as names
         from app.season_registration sr
         join app.child c on c.id = sr.child_id
         left join app.event_answer a on a.event_id = e.id and a.child_id = sr.child_id
        where sr.team_id = p_team and sr.status = 'active') r
     where e.id = p_event and e.team_id = p_team and e.cancelled_at is null and e.ends_at > p_at;
end $$;
revoke all on function app.team_event_answers(uuid, uuid, timestamptz) from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.team_event_answers(uuid, uuid, timestamptz) to authenticated;
