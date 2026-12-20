begin;
select plan(8);
create extension if not exists pgtap with schema extensions;

create temp table r (k text primary key, v jsonb);

-- Happy path: one americano-hot line, qty 2, +1 shot (500) => unit 2500, subtotal 5000.
insert into r values ('ok', public.create_order(
  'ORD-cr-01',
  5000,
  '[{"menu_ref":"americano-hot","menu_name":"아메리카노 (HOT)","base_unit_price":2000,"option_unit_price":500,"unit_price":2500,"quantity":2,"subtotal":5000,"options":[{"option_id":"americano-hot-shot-one","label":"1개","price":500}]}]'::jsonb,
  repeat('a', 64),
  now() + interval '24 hours'
));

select is((select v ->> 'outcome' from r where k = 'ok'), 'created', 'create_order returns created');
select is((select payment_status from public.orders where order_id = 'ORD-cr-01'), 'PENDING', 'order is PENDING');
select is((select total_amount from public.orders where order_id = 'ORD-cr-01'), 5000, 'order total_amount persisted');
select is((select count(*)::int from public.order_items where order_ref = 'ORD-cr-01'), 1, 'one order_item inserted');
select is((select subtotal from public.order_items where order_ref = 'ORD-cr-01'), 5000, 'order_item subtotal snapshot');
select is((select jsonb_array_length(options) from public.order_items where order_ref = 'ORD-cr-01'), 1, 'option snapshot stored');
select is((select token_hash from public.guest_order_tokens where order_ref = 'ORD-cr-01'), repeat('a', 64), 'guest token hash stored');

-- Total mismatch is rejected atomically (no order row created).
insert into r values ('bad', public.create_order(
  'ORD-cr-02',
  9999,
  '[{"menu_ref":"americano-hot","menu_name":"아메리카노 (HOT)","base_unit_price":2000,"option_unit_price":500,"unit_price":2500,"quantity":2,"subtotal":5000,"options":[]}]'::jsonb,
  repeat('b', 64),
  now() + interval '24 hours'
));
select is(
  (select v ->> 'outcome' from r where k = 'bad')
    || '|' || (select count(*)::int from public.orders where order_id = 'ORD-cr-02')::text,
  'invalid|0',
  'total mismatch returns invalid and creates no order'
);

select * from finish();
rollback;
