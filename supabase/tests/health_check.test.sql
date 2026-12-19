-- health_check() RPC 검사: 존재, true 반환, 역할별 EXECUTE 권한, SECURITY INVOKER(SEC-06).
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select has_function('public', 'health_check', array[]::text[], 'health_check 함수가 있다');
select results_eq('select public.health_check()', array[true], 'health_check()는 true를 돌려준다');

select is(
  (select prosecdef from pg_proc where proname = 'health_check' and pronamespace = 'public'::regnamespace),
  false,
  'health_check()는 SECURITY INVOKER다(SECURITY DEFINER 아님)'
);

select throws_ok(
  $$ set role anon; select public.health_check(); $$,
  '42501',
  null,
  'anon은 health_check를 실행할 수 없다'
);
reset role;
select throws_ok(
  $$ set role authenticated; select public.health_check(); $$,
  '42501',
  null,
  'authenticated는 health_check를 실행할 수 없다'
);
reset role;
select lives_ok(
  $$ set role service_role; select public.health_check(); $$,
  'service_role은 health_check를 실행할 수 있다'
);
reset role;

select * from finish();
rollback;
