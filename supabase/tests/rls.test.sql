-- SEC-05: public 스키마의 모든 테이블은 RLS를 켠다. 테이블이 늘어도 그대로 쓴다.
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
select is_empty(
  $$
    select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity
  $$,
  'public 스키마에 RLS가 꺼진 테이블이 없다'
);
select * from finish();
rollback;
