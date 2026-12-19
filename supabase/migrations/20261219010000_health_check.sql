-- GET /api/health의 DB 연결 확인용 읽기 전용 RPC(docs/04-api-contract.md, ADR 0010).
-- 업무 스키마가 없으므로 이 함수만 둔다. service_role만 실행한다(SEC-06).
-- SELECT true만 실행하므로 최소권한 원칙에 따라 SECURITY INVOKER를 쓴다.
create or replace function public.health_check()
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select true;
$$;

revoke execute on function public.health_check() from public;
revoke execute on function public.health_check() from anon;
revoke execute on function public.health_check() from authenticated;
grant execute on function public.health_check() to service_role;
