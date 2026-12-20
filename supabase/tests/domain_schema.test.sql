-- A-01 도메인 스키마의 RLS, 권한, 핵심 무결성 제약 검사.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

select is(
  (
    select count(*)::integer
    from information_schema.tables
    where table_schema = 'public'
      and table_name = any(array[
        'menus', 'menu_options', 'menu_option_links', 'orders', 'order_items',
        'payment_attempts', 'daily_counters', 'payment_logs', 'guest_order_tokens',
        'admin_users', 'stamps', 'coupons'
      ])
  ),
  12,
  '12개 도메인 테이블이 모두 존재한다'
);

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
      and not has_table_privilege('service_role', relation.oid, privilege.name)
  ),
  'service_role은 모든 도메인 테이블 권한을 가진다'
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

select throws_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-paid-null-status', 'schema-paid-null-status-key', 1000, 'PAID', null, current_date, 90) $$,
  '23514',
  null,
  'PAID 주문은 NULL order_status를 허용하지 않는다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-paid-null-key', 1000, 'PAID', 'WAITING', current_date, 91) $$,
  '23514',
  null,
  'PAID 주문은 payment_key가 필요하다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-refunded-null-status', 'schema-refunded-null-status-key', 1000, 'REFUNDED', null, current_date, 92) $$,
  '23514',
  null,
  'REFUNDED 주문은 NULL order_status를 허용하지 않는다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, total_amount, payment_status, order_status, order_date, display_no, cancel_idempotency_key
     ) values ('schema-refunded-null-key', 1000, 'REFUNDED', 'CANCELLED', current_date, 93, gen_random_uuid()) $$,
  '23514',
  null,
  'REFUNDED 주문은 payment_key가 필요하다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no, cancel_idempotency_key
     ) values ('schema-paid-cancelled', 'schema-paid-cancelled-key', 1000, 'PAID', 'CANCELLED', current_date, 94, gen_random_uuid()) $$,
  '23514',
  null,
  'PAID와 CANCELLED 조합은 허용하지 않는다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-refunded-waiting', 'schema-refunded-waiting-key', 1000, 'REFUNDED', 'WAITING', current_date, 95) $$,
  '23514',
  null,
  'REFUNDED와 WAITING 조합은 허용하지 않는다'
);

select lives_ok(
  $$ insert into public.orders (order_id, total_amount) values ('schema-test-order', 1000) $$,
  'PENDING 주문은 미확정 상태로 저장할 수 있다'
);
select lives_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-paid-one', 'schema-paid-one-key', 1000, 'PAID', 'WAITING', current_date, 1) $$,
  'PAID 주문은 유효한 주문 상태와 주문번호로 저장할 수 있다'
);
select lives_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no, cancel_idempotency_key
     ) values ('schema-refunded-one', 'schema-refunded-one-key', 1000, 'REFUNDED', 'CANCELLED', current_date, 2, gen_random_uuid()) $$,
  'REFUNDED 주문은 CANCELLED 상태와 주문번호로 저장할 수 있다'
);

select throws_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-paid-two', 'schema-paid-two-key', 1000, 'PAID', 'WAITING', current_date, 1) $$,
  '23505',
  null,
  '같은 날짜의 주문번호는 중복될 수 없다'
);
select throws_ok(
  $$ insert into public.orders (
       order_id, payment_key, total_amount, payment_status, order_status, order_date, display_no
     ) values ('schema-duplicate-payment-key', 'schema-paid-one-key', 1000, 'PAID', 'WAITING', current_date, 4) $$,
  '23505',
  null,
  'orders.payment_key는 중복될 수 없다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 1000, 0, 1000, 21, 21000) $$,
  '23514',
  null,
  '주문 항목 수량은 문서화된 상한 20을 넘을 수 없다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 1000, 0, 1000, 2, 1999) $$,
  '23514',
  null,
  '주문 항목 소계는 단가와 수량의 곱이어야 한다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal, options
     ) values ('schema-test-order', 'Schema menu', 1000, 0, 1000, 1, 1000, '{}'::jsonb) $$,
  '23514',
  null,
  '주문 옵션 스냅샷은 JSON 배열이어야 한다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 1000, 500, 1000, 1, 1000) $$,
  '23514',
  null,
  '최종 1잔 단가는 기본 메뉴 가격과 옵션 가격 합계여야 한다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 0, 500, 500, 1, 500) $$,
  '23514',
  null,
  '기본 메뉴 단가 스냅샷은 양수여야 한다'
);
select throws_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal
     ) values ('schema-test-order', 'Schema menu', 1000, -1, 999, 1, 999) $$,
  '23514',
  null,
  '옵션 단가 스냅샷은 0 이상이어야 한다'
);
select lives_ok(
  $$ insert into auth.users (id, aud, role, email, encrypted_password)
     values (
       '00000000-0000-0000-0000-00000000a001',
       'authenticated',
       'authenticated',
       'domain-schema-test@example.test',
       ''
     ) $$,
  '적립 제약 테스트용 회원을 준비할 수 있다'
);
select lives_ok(
  $$ insert into public.orders (
       order_id, user_id, payment_key, payment_status, order_status, total_amount, order_date, display_no
     ) values (
       'schema-loyalty-order',
       '00000000-0000-0000-0000-00000000a001',
       'schema-loyalty-payment-key',
       'PAID',
       'WAITING',
       35000,
       current_date,
       3
     ) $$,
  '회원의 결제 완료 주문을 준비할 수 있다'
);
select lives_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal, options
     ) values (
       'schema-loyalty-order',
       'Schema latte',
       3000,
       500,
       3500,
       10,
       35000,
       '[{"option_id":"shot","name":"추가 샷","price":500}]'::jsonb
     ) $$,
  '기본 가격과 옵션 가격 스냅샷으로 최종 단가를 저장할 수 있다'
);
select lives_ok(
  $$ insert into public.order_items (
       order_ref, menu_name, base_unit_price, option_unit_price, unit_price, quantity, subtotal
     ) values ('schema-loyalty-order', 'Schema espresso', 1000, 0, 1000, 1, 1000) $$,
  '같은 주문에 별도 음료 항목을 저장할 수 있다'
);
select lives_ok(
  $$ insert into public.stamps (user_id, order_ref, order_item_ref, unit_index, seq)
     select
       '00000000-0000-0000-0000-00000000a001',
       'schema-loyalty-order',
       items.order_item_id,
       units.unit_index,
       units.unit_index
     from public.order_items as items
     cross join generate_series(1, 10) as units(unit_index)
     where items.order_ref = 'schema-loyalty-order'
       and items.menu_name = 'Schema latte' $$,
  '한 주문의 유료 음료 10잔에 각각 스탬프를 적립할 수 있다'
);
select is(
  (
    select stamp_unit_index_high_water
    from public.order_items
    where order_ref = 'schema-loyalty-order'
      and menu_name = 'Schema latte'
  ),
  10,
  '스탬프 트리거가 주문 항목의 최대 적립 잔 순번을 기록한다'
);
select throws_ok(
  $$ insert into public.stamps (user_id, order_ref, order_item_ref, unit_index, seq)
     values (
       '00000000-0000-0000-0000-00000000a001',
       'schema-loyalty-order',
       (select order_item_id from public.order_items where order_ref = 'schema-loyalty-order' and menu_name = 'Schema espresso'),
       1,
       1
     ) $$,
  '23505',
  null,
  '동일 회원의 스탬프 seq는 중복될 수 없다'
);
select throws_ok(
  $$ insert into public.stamps (user_id, order_ref, order_item_ref, unit_index, seq)
     values (
       '00000000-0000-0000-0000-00000000a001',
       'schema-paid-one',
       (select order_item_id from public.order_items where order_ref = 'schema-loyalty-order' and menu_name = 'Schema latte'),
       1,
       11
     ) $$,
  '23503',
  null,
  '스탬프의 주문과 주문 항목은 같은 주문에 속해야 한다'
);
select throws_ok(
  $$ insert into public.stamps (user_id, order_ref, order_item_ref, unit_index, seq)
     values (
       '00000000-0000-0000-0000-00000000a001',
       'schema-loyalty-order',
       (select order_item_id from public.order_items where order_ref = 'schema-loyalty-order' and menu_name = 'Schema latte'),
       1,
       11
     ) $$,
  '23505',
  null,
  '같은 주문 항목의 같은 음료 단위는 중복 적립할 수 없다'
);
select throws_ok(
  $$ insert into public.stamps (user_id, order_ref, order_item_ref, unit_index, seq)
     values (
       '00000000-0000-0000-0000-00000000a001',
       'schema-loyalty-order',
       (select order_item_id from public.order_items where order_ref = 'schema-loyalty-order' and menu_name = 'Schema latte'),
       11,
       11
     ) $$,
  '23514',
  null,
  'unit_index는 주문 항목 음료 수량을 초과할 수 없다'
);
select throws_ok(
  $$ update public.stamps
     set unit_index = 11
     where user_id = '00000000-0000-0000-0000-00000000a001'
       and order_ref = 'schema-loyalty-order'
       and seq = 10 $$,
  '23514',
  null,
  '기존 스탬프도 주문 항목 수량보다 큰 unit_index로 변경할 수 없다'
);
select throws_ok(
  $$ update public.order_items
     set quantity = 9, subtotal = unit_price * 9
     where order_ref = 'schema-loyalty-order'
       and menu_name = 'Schema latte' $$,
  '23514',
  null,
  '기존 적립 잔 순번보다 작은 수량으로 주문 항목을 변경할 수 없다'
);
select lives_ok(
  $$ insert into public.coupons (user_id, milestone_seq, source_stamp_id)
     select user_id, seq, stamp_id
     from public.stamps
     where user_id = '00000000-0000-0000-0000-00000000a001'
       and order_ref = 'schema-loyalty-order'
       and seq = 10 $$,
  '10번째 스탬프 기준으로 쿠폰을 발급할 수 있다'
);
select throws_ok(
  $$ insert into public.coupons (user_id, milestone_seq, source_stamp_id)
     select user_id, seq, stamp_id
     from public.stamps
     where user_id = '00000000-0000-0000-0000-00000000a001'
       and order_ref = 'schema-loyalty-order'
       and seq = 10 $$,
  '23505',
  null,
  '같은 10개 적립 기준 쿠폰을 중복 발급할 수 없다'
);
select throws_ok(
  $$ insert into public.coupons (user_id, milestone_seq, source_stamp_id)
     select user_id, 11, stamp_id
     from public.stamps
     where user_id = '00000000-0000-0000-0000-00000000a001'
       and order_ref = 'schema-loyalty-order'
       and seq = 10 $$,
  '23514',
  null,
  '쿠폰 발급 기준은 10개 단위여야 한다'
);
select throws_ok(
  $$ insert into public.coupons (user_id, milestone_seq, source_stamp_id)
     select user_id, 20, stamp_id
     from public.stamps
     where user_id = '00000000-0000-0000-0000-00000000a001'
       and order_ref = 'schema-loyalty-order'
       and seq = 10 $$,
  '23503',
  null,
  '쿠폰 기준 순번과 출처 스탬프 순번이 일치해야 한다'
);
select lives_ok(
  $$ insert into auth.users (id, aud, role, email, encrypted_password)
     values (
       '00000000-0000-0000-0000-00000000a002',
       'authenticated',
       'authenticated',
       'domain-schema-other-user@example.test',
       ''
     ) $$,
  '쿠폰 소유자 검증용 두 번째 회원을 준비할 수 있다'
);
select throws_ok(
  $$ insert into public.coupons (user_id, milestone_seq, source_stamp_id)
     select
       '00000000-0000-0000-0000-00000000a002',
       seq,
       stamp_id
     from public.stamps
     where user_id = '00000000-0000-0000-0000-00000000a001'
       and order_ref = 'schema-loyalty-order'
       and seq = 10 $$,
  '23503',
  null,
  '쿠폰은 다른 회원의 스탬프를 참조할 수 없다'
);
select lives_ok(
  $$ insert into public.payment_attempts (order_ref, payment_key, idempotency_key, amount)
     values (
       'schema-test-order',
       'schema-attempt-payment-key',
       '10000000-0000-0000-0000-000000000001',
       1000
     ) $$,
  '결제 시도를 고유 키와 양수 금액으로 저장할 수 있다'
);
select throws_ok(
  $$ insert into public.payment_attempts (order_ref, payment_key, idempotency_key, amount)
     values (
       'schema-test-order',
       'schema-attempt-payment-key',
       '10000000-0000-0000-0000-000000000002',
       1000
     ) $$,
  '23505',
  null,
  'payment_attempts.payment_key는 중복될 수 없다'
);
select throws_ok(
  $$ insert into public.payment_attempts (order_ref, payment_key, idempotency_key, amount)
     values (
       'schema-test-order',
       'schema-attempt-second-payment-key',
       '10000000-0000-0000-0000-000000000001',
       1000
     ) $$,
  '23505',
  null,
  'payment_attempts.idempotency_key는 중복될 수 없다'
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
