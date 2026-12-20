begin;
select plan(6);
create extension if not exists pgtap with schema extensions;

-- The confirm RPCs are service_role only; anon/authenticated must not execute them.
select function_privs_are(
  'public', 'begin_payment_confirmation', array['text','text','integer'],
  'anon', '{}'::text[], 'anon cannot execute begin_payment_confirmation'
);
select function_privs_are(
  'public', 'begin_payment_confirmation', array['text','text','integer'],
  'authenticated', '{}'::text[], 'authenticated cannot execute begin_payment_confirmation'
);
select function_privs_are(
  'public', 'begin_payment_confirmation', array['text','text','integer'],
  'service_role', array['EXECUTE'], 'service_role can execute begin_payment_confirmation'
);
select function_privs_are(
  'public', 'finalize_payment_confirmation', array['text','text','boolean'],
  'anon', '{}'::text[], 'anon cannot execute finalize_payment_confirmation'
);
select function_privs_are(
  'public', 'finalize_payment_confirmation', array['text','text','boolean'],
  'authenticated', '{}'::text[], 'authenticated cannot execute finalize_payment_confirmation'
);
select function_privs_are(
  'public', 'finalize_payment_confirmation', array['text','text','boolean'],
  'service_role', array['EXECUTE'], 'service_role can execute finalize_payment_confirmation'
);

select * from finish();
rollback;
