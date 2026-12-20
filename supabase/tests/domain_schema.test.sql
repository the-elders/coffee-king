-- A-01 도메인 스키마의 RLS, 권한, 핵심 무결성 제약 검사.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

select is_empty(
  $$
    select relname
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relname = any(array[
        'menus', 'menu_options', 'menu_option_links', 'orders', 'order_items',
        'payment_attempts', 'daily_counters', 'payment_logs', 'guest_order_tokens',
        'admin_users', 'stamps', 'coupons'
      ])
      and not relrowsecurity
  $$,
  '도메인 테이블은 모두 RLS가 켜져 있다'
);

select is_empty(
  $$
    select tablename
    from pg_policies
    where schemaname = 'public'
      and tablename = any(array[
        'menus', 'menu_options', 'menu_option_links', 'orders', 'order_items',
        'payment_attempts', 'daily_counters', 'payment_logs', 'guest_order_tokens',
        'admin_users', 'stamps', 'coupons'
      ])
  $$,
  '도메인 테이블에는 anon/authenticated 직접 접근 정책이 없다'
);

select ok(
  not exists (
    select 1
    from pg_class as relation
    cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) as privilege(name)
    where relation.relnamespace = 'public'::regnamespace
      and relation.relname = any(array[
        'menus', 'menu_options', 'menu_option_links', 'orders', 'order_items',
        'payment_attempts', 'daily_counters', 'payment_logs', 'guest_order_tokens',
        'admin_users', 'stamps', 'coupons'
      ])
      and (
        has_table_privilege('anon', relation.oid, privilege.name)
        or has_table_privilege('authenticated', relation.oid, privilege.name)
      )
  ),
  'anon과 authenticated는 도메인 테이블 권한이 없다'
);

select ok(
  has_table_privilege('service_role', 'public.menus', 'SELECT')
    and has_table_privilege('service_role', 'public.menus', 'INSERT')
    and has_table_privilege('service_role', 'public.menus', 'UPDATE')
    and has_table_privilege('service_role', 'public.menus', 'DELETE'),
  'service_role은 도메인 데이터를 관리할 수 있다'
);

create function public.domain_schema_acl_test()
returns integer
language sql
as $$
  select 1
$$;

select ok(
  not has_function_privilege('anon', 'public.domain_schema_acl_test()', 'EXECUTE'),
  '새 RPC는 anon이 실행할 수 없다'
);
select ok(
  not has_function_privilege('authenticated', 'public.domain_schema_acl_test()', 'EXECUTE'),
  '새 RPC는 authenticated가 실행할 수 없다'
);
select ok(
  has_function_privilege('service_role', 'public.domain_schema_acl_test()', 'EXECUTE'),
  '새 RPC는 service_role만 실행할 수 있다'
);

select throws_ok(
  $$ insert into public.menus (menu_id, name, price) values ('schema-bad-menu', 'Schema bad menu', 0) $$,
  '23514',
  null,
  '메뉴 가격은 양수여야 한다'
);
select throws_ok(
  $$ insert into public.menu_options (option_id, group_id, group_title, selection, label)
     values ('schema-bad-option', 'schema-group', 'Schema group', 'other', 'Schema label') $$,
  '23514',
  null,
  '옵션 선택 방식은 문서화된 값만 허용한다'
);
select throws_ok(
  $$ insert into public.menu_options (option_id, group_id, group_title, selection, label, price)
     values ('schema-negative-option', 'schema-group', 'Schema group', 'single', 'Schema label', -1) $$,
  '23514',
  null,
  '옵션 가격은 0 이상이어야 한다'
);
select throws_ok(
  $$ insert into public.menu_option_links (menu_id, option_id)
     values ('schema-missing-menu', 'schema-missing-option') $$,
  '23503',
  null,
  '메뉴 옵션 연결은 기존 메뉴와 옵션을 참조해야 한다'
);
select throws_ok(
  $$ insert into public.orders (order_id, total_amount) values ('short', 1000) $$,
  '23514',
  null,
  'order_id 길이는 6~64자여야 한다'
);
select throws_ok(
  $$ insert into public.orders (order_id, total_amount) values ('schema-zero-amount', 0) $$,
  '23514',
  null,
  '주문 금액은 양수여야 한다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, total_amount, payment_status, order_status
     ) values ('schema-invalid-state', 1000, 'PENDING', 'WAITING') $$,
  '23514',
  null,
  '결제 미확정 주문은 주문 상태와 번호를 가질 수 없다'
);

insert into public.orders (order_id, total_amount)
values ('schema-test-order', 1000);
insert into public.orders (
  order_id, total_amount, payment_status, order_status, order_date, display_no
)
values ('schema-paid-one', 1000, 'PAID', 'WAITING', current_date, 1);

select throws_ok(
  $$ insert into public.orders (
       order_id, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-paid-two', 1000, 'PAID', 'WAITING', current_date, 1) $$,
  '23505',
  null,
  '같은 날짜의 주문번호는 중복될 수 없다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 1000, 21, 21000) $$,
  '23514',
  null,
  '주문 항목 수량은 문서화된 상한 20을 넘을 수 없다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 1000, 2, 1999) $$,
  '23514',
  null,
  '주문 항목 소계는 단가와 수량의 곱이어야 한다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, unit_price, quantity, subtotal, options
     ) values ('schema-test-order', 'Schema menu', 1000, 1, 1000, '{}'::jsonb) $$,
  '23514',
  null,
  '주문 옵션 스냅샷은 JSON 배열이어야 한다'
);
select throws_ok(
  $$ insert into public.payment_attempts (order_ref, payment_key, idempotency_key, amount)
     values ('schema-test-order', 'schema-payment-key', gen_random_uuid(), 0) $$,
  '23514',
  null,
  '결제 시도 금액은 양수여야 한다'
);
select throws_ok(
  $$ insert into public.guest_order_tokens (order_ref, token_hash, expires_at)
     values ('schema-test-order', 'not-a-sha256-hash', now() + interval '1 day') $$,
  '23514',
  null,
  '비회원 토큰은 SHA-256 hex 해시 형식이어야 한다'
);
select throws_ok(
  $$ insert into public.guest_order_tokens (order_ref, token_hash, expires_at, created_at)
     values (
       'schema-test-order',
       repeat('a', 64),
       timestamptz '2026-12-20 00:00:00+00',
       timestamptz '2026-12-20 00:00:00+00'
     ) $$,
  '23514',
  null,
  '비회원 토큰 만료 시각은 생성 시각보다 뒤여야 한다'
);

select * from finish();
rollback;
