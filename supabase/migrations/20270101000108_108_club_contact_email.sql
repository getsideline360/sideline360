-- 108 (specs/185-club-contact-email): nullable club contact email, Org Admin write with audit,
-- and a season-open gate. Catalog-only on existing rows: no backfill. authenticated is not granted
-- SELECT of the new column. Nothing is added in public.

alter table app.organization
  add column contact_email text
    constraint organization_contact_email_valid check (
      contact_email is null
      or (
        lower(contact_email) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
        and char_length(contact_email) <= 254
      )
    );

-- audit: the live action list plus org.contact_email_changed
alter table audit.entry drop constraint entry_action_check;
alter table audit.entry add constraint entry_action_check check (action in (
  'adult.profile_created', 'adult.profile_updated', 'child.created', 'child.updated', 'invite.created',
  'invite.link_reissued', 'invite.revoked', 'invite.accepted', 'invite.declined', 'invite.closed_already_guardian',
  'invite.confirmed', 'invite.rejected', 'guardian.removed', 'guardian.left', 'guardian.managing_handed_off',
  'account.age_declined', 'account.abandoned_signups_deleted', 'league.created', 'league.renamed', 'org.created',
  'org.renamed', 'admin_invite.created', 'admin_invite.link_reissued', 'admin_invite.revoked',
  'admin_invite.declined', 'admin_invite.accepted', 'admin_invite.accepted_direct',
  'admin_invite.closed_already_admin', 'admin_invite.confirmed', 'admin_invite.rejected', 'admin.removed',
  'admin.left', 'admin.restored', 'admin.mfa_enrolled', 'admin.mfa_reset', 'admin.mfa_locked_out', 'season.created',
  'season.updated', 'season.archived', 'season.restored', 'season.deleted', 'division.added', 'division.updated',
  'division.removed', 'team.added', 'team.updated', 'team.archived', 'team.restored', 'team.deleted',
  'admin_invite.closed_already_on_team', 'staff.assigned', 'staff.position_changed', 'staff.unassigned',
  'staff.stepped_down', 'staff.removed', 'role.defined', 'role.changed', 'role.retired', 'staff.role_removed',
  'org.league_changed', 'league_invite.created', 'league_invite.accepted', 'league_invite.declined',
  'league_invite.revoked', 'league_invite.closed_already_admin', 'registration_window.opened',
  'registration_window.closed', 'registration_window.close_date_changed', 'registration.created',
  'registration.withdrawn', 'registration.placed', 'registration.moved', 'registration.removed',
  'registration.team_put_on', 'registration.team_moved', 'registration.team_taken_off', 'team_event.added',
  'team_event.changed', 'team_event.cancelled', 'team_event.deleted', 'chat_post.edited', 'chat_post.removed',
  'chat_report.made', 'chat_report.closed', 'fee.amount_changed', 'fee.stripe_connected', 'fee.marked_paid',
  'fee.mark_undone', 'fee.card_paid', 'fee.card_refunded', 'org.listing_changed', 'league.listing_changed',
  'season.questions_changed', 'child.details_changed', 'registration.private_opened', 'registration.address_hidden',
  'registration.address_shown', 'registration.emergency_sent', 'registration.emergency_opened',
  'season.waivers_changed', 'registration.waivers_signed', 'registration.waiver_opened',
  'registration.waitlist_joined', 'registration.waitlist_left', 'registration.waitlist_offered',
  'registration.waitlist_offer_taken_back', 'registration.waitlist_removed', 'season.waitlist_changed',
  'league.sent_again', 'league.approved', 'league.declined', 'org.sent_again', 'org.approved', 'org.declined',
  'org.contact_email_changed'));

-- Trim and lower-case the whole address, then apply the column check. SM009 when it is not an email.
create function app.normalized_contact_email(p_email text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := lower(btrim(p_email));
begin
  if v is null or v = '' or char_length(v) > 254 or v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'validation_failed' using errcode = 'SM009';
  end if;
  return v;
end $$;

-- staff.manage read of the column authenticated cannot SELECT (ADR 0015).
-- STABLE, like the other permissioned reads: authz.has_permission, not the locking require_permission.
create function app.organization_contact_email(p_org uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v text;
begin
  if p_org is null or not authz.has_permission(p_org, 'staff.manage') then
    raise exception 'not_found' using errcode = 'SM001';
  end if;
  select o.contact_email into v from app.organization o where o.id = p_org;
  return v;
end $$;

drop function if exists app.set_organization_contact_email(uuid, text);

create function app.set_organization_contact_email(p_org uuid, p_email text, p_expected text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_email text;
  v_before text;
  v_expected_norm text;
begin
  perform app.require_permission(p_org, 'staff.manage');
  v_actor := authz.current_adult_id();

  select o.contact_email into v_before from app.organization o where o.id = p_org;

  if p_expected is null then
    v_expected_norm := null;
  else
    v_expected_norm := app.normalized_contact_email(p_expected);
  end if;

  if v_before is distinct from v_expected_norm then
    raise exception 'edit_conflict' using errcode = 'SM022';
  end if;

  v_email := app.normalized_contact_email(p_email);
  if v_before is not distinct from v_email then
    return v_email;
  end if;

  update app.organization
     set contact_email = v_email, updated_at = now()
   where id = p_org;

  perform app.write_org_audit(
    'org.contact_email_changed',
    'adult',
    v_actor,
    array[p_org],
    p_before => jsonb_build_object('contact_email', v_before),
    p_after => jsonb_build_object('contact_email', v_email)
  );
  return v_email;
end $$;

-- Live body from migration 63, plus the contact-email gate after the existing refusals (185).
create or replace function app.open_registration(p_org uuid, p_season uuid, p_expected_version int, p_close_date date, p_code text)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; s app.season; w app.registration_window; v_state text; v_today date; v_version int;
begin
  perform app.require_permission(p_org, 'registrations.manage');
  v_actor := authz.current_adult_id();

  select * into s from app.season x where x.id = p_season and x.organization_id = p_org for share;
  if not found then
    raise exception 'gone' using errcode = 'SM023';
  end if;
  if s.archived_at is not null then
    raise exception 'season_archived' using errcode = 'SM026';
  end if;
  select * into w from app.registration_window x where x.season_id = s.id for update;
  if (found and p_expected_version is distinct from w.version) or (not found and p_expected_version is not null) then
    raise exception 'edit_conflict' using errcode = 'SM022';
  end if;

  v_state := app.registration_state(s, w);
  if v_state = 'open' then
    raise exception 'validation_failed' using errcode = 'SM009', detail = 'already_open';
  end if;
  if v_state = 'ended' then
    raise exception 'season_ended' using errcode = 'SM044';
  end if;
  if not exists (select 1 from app.division d where d.season_id = s.id) then
    raise exception 'no_divisions' using errcode = 'SM043';
  end if;
  v_today := app.org_today(p_org);
  if p_close_date is not null and (p_close_date < v_today or p_close_date > s.end_date) then
    raise exception 'validation_failed' using errcode = 'SM009', detail = 'closeDate';
  end if;

  if w.season_id is null then
    if p_code is null or p_code !~ '^[A-Za-z0-9_-]{22}$' then
      raise exception 'validation_failed' using errcode = 'SM009', detail = 'code';
    end if;
  end if;

  -- 185: a season cannot open, or reopen, without a club contact email. Already-open seasons stay open.
  -- An unapproved club still hits the window trigger (SM069) first, so a missing email does not hide that refusal.
  if exists (select 1 from app.organization o where o.id = p_org and o.approval = 'approved')
     and not exists (select 1 from app.organization o where o.id = p_org and o.contact_email is not null) then
    raise exception 'club_contact_email_required' using errcode = 'SM074';
  end if;

  if w.season_id is null then
    begin
      insert into app.registration_window (season_id, organization_id, code, status, close_date, opened_by_adult_id, opened_at,
                                           updated_by_adult_id)
      values (s.id, p_org, p_code, 'open', p_close_date, v_actor, now(), v_actor)
      returning version into v_version;
    exception when unique_violation then
      raise exception 'validation_failed' using errcode = 'SM009', detail = 'code';
    end;
    perform app.write_registration_audit('registration_window.opened', v_actor, p_org, s.id, null, null, null,
      jsonb_build_object('status', 'open', 'closeDate', p_close_date, 'seasonName', s.name));
  else
    update app.registration_window set status = 'open', close_date = p_close_date, opened_by_adult_id = v_actor, opened_at = now(),
           closed_by_adult_id = null, closed_at = null, closed_reason = null, updated_by_adult_id = v_actor
     where season_id = s.id
    returning version into v_version;
    perform app.write_registration_audit('registration_window.opened', v_actor, p_org, s.id, null, null,
      jsonb_build_object('status', w.status, 'closeDate', w.close_date),
      jsonb_build_object('status', 'open', 'closeDate', p_close_date, 'seasonName', s.name));
  end if;
  return v_version;
end $$;

revoke all on function app.normalized_contact_email(text) from public, anon, authenticated, service_role, api_service, sm_operator;
revoke all on function app.organization_contact_email(uuid), app.set_organization_contact_email(uuid, text, text)
  from public, anon, authenticated, service_role, api_service, sm_operator;
grant execute on function app.organization_contact_email(uuid), app.set_organization_contact_email(uuid, text, text)
  to authenticated;
