-- 136_provider_invite_address.sql  (059 A5, tests-first; Principles I, V)
-- An invite is accepted only by the address it was sent to, also when the sign-in's only identity is a provider
-- (ADR 0025 unchanged). No schema change in 059: these pin behaviour that must stay.
-- People (025 world): gran and stan, made Google-only; hid, an Apple "Hide My Email" sign-in.
begin;
select plan(11);

select tests.seed_invites_025_or_diag();

select tests._ensure_session('hid', 'main');  -- makes the user too
select tests.profile('hid', 'Hid', 'Test', '+14155559999');
select tests.become_owner();
update auth.users set email = 'x7k2@privaterelay.appleid.com' where id = tests.uid('hid');

update auth.users u
   set raw_app_meta_data = jsonb_build_object('provider', p.provider, 'providers', jsonb_build_array(p.provider)),
       encrypted_password = null
  from (values (tests.uid('gran'), 'google'), (tests.uid('stan'), 'google'), (tests.uid('hid'), 'apple')) p(id, provider)
 where u.id = p.id;
delete from auth.identities where user_id in (tests.uid('gran'), tests.uid('stan'), tests.uid('hid'));
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select u.id::text || '-sub', u.id,
       jsonb_build_object('sub', u.id::text || '-sub', 'email', u.email, 'email_verified', true),
       u.raw_app_meta_data ->> 'provider', now(), now()
  from auth.users u where u.id in (tests.uid('gran'), tests.uid('stan'), tests.uid('hid'));

select is(tests.q($$select string_agg(provider, ',') from auth.identities where user_id = tests.uid('gran')$$), 'google',
  'machinery: gran''s only identity is Google');
select is(tests.q($$select app.invite_address_state('email', 'gran@pgtap.example.test', tests.uid('gran'))$$), 'match',
  '[059 A5] a provider sign-in with the invited address: match');
select is(tests.q($$select app.invite_address_state('email', 'gran@pgtap.example.test', tests.uid('stan'))$$), 'wrong_address',
  '[059 A5] another provider sign-in: wrong_address');
select is(tests.q($$select app.invite_address_state('email', 'gran@pgtap.example.test', tests.uid('hid'))$$), 'wrong_address',
  '[059 A4, A5] a relay address does not match an invite to an ordinary address');

select is(tests.err($$select tests.invite_to('Kit', 'gwen', 'gran', 'gran@pgtap.example.test', 'grandparent')$$), 'none',
  'machinery: gwen invites gran');
select is(tests.err_as('stan', tests.accept_sql('guardian', 'gran')), 'SM058', '[059 A5] stan cannot take gran''s invite');
select is(tests.err_as('hid', tests.accept_sql('guardian', 'gran')), 'SM058', '[059 A5] nor can the relay sign-in');
select is(tests.invite_status_of('guardian', 'gran'), 'pending', '[059 A5] the refusals did not use up the invite');
select is(tests.q($$select count(*) from app.guardianship where child_id = tests.child_of('gwen', 'Kit')
                      and adult_id in (tests.uid('stan'), tests.uid('hid'))$$), '0', '[059 A5] neither became a guardian');
select is(tests.err_as('gran', tests.accept_sql('guardian', 'gran')), 'none', '[059 A5] gran, signed in by Google, accepts');
select is(tests.q_as('gran', $$select first_name from app.child where first_name = 'Kit'$$), 'Kit', '[059 A5] and reads the child');

select * from finish();
rollback;
