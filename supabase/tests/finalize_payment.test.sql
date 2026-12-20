begin;
select plan(10);
create extension if not exists pgtap with schema extensions;

-- Capture RPC results in a temp table so each mutating call runs as its own
-- statement before the assertion reads the resulting order state (avoids
-- evaluation-order coupling between a mutating call and a state read).
create temp table r (k text primary key, v jsonb);

insert into public.orders (order_id, total_amount) values
  ('ORD-fin-01', 5000), ('ORD-fin-02', 3000), ('ORD-fin-03', 4000), ('ORD-fin-04', 2000);
select public.begin_payment_confirmation('ORD-fin-01', 'pk_fin_01', 5000);
select public.begin_payment_confirmation('ORD-fin-02', 'pk_fin_02', 3000);
select public.begin_payment_confirmation('ORD-fin-03', 'pk_fin_03', 4000);
-- ORD-fin-04 left PENDING (never begun) for the conflict case.

select has_function(
  'public', 'finalize_payment_confirmation', array['text','text','boolean'],
  'finalize_payment_confirmation(text,text,boolean) exists'
);

-- Paid finalize: CONFIRMING -> PAID with board state + issued display_no.
insert into r values ('fin01', public.finalize_payment_confirmation('ORD-fin-01', 'pk_fin_01', true));
select is((select v ->> 'outcome' from r where k = 'fin01'), 'paid', 'finalize paid returns paid');
select is(
  (select payment_status || '/' || coalesce(order_status, 'null') from public.orders where order_id = 'ORD-fin-01'),
  'PAID/WAITING', 'paid order is PAID with order_status WAITING'
);
select isnt(
  (select display_no from public.orders where order_id = 'ORD-fin-01'),
  null, 'paid order got a display_no'
);
select is(
  (select to_payment_status from public.payment_logs
     where order_ref = 'ORD-fin-01' and from_payment_status = 'CONFIRMING'),
  'PAID', 'payment_logs records CONFIRMING -> PAID'
);

-- order_number in the result matches the stored display_no.
insert into r values ('fin02', public.finalize_payment_confirmation('ORD-fin-02', 'pk_fin_02', true));
select is(
  (select v ->> 'order_number' from r where k = 'fin02'),
  (select display_no::text from public.orders where order_id = 'ORD-fin-02'),
  'returned order_number matches stored display_no'
);

-- Display numbers increase within the same order_date.
select cmp_ok(
  (select display_no from public.orders where order_id = 'ORD-fin-02'),
  '>',
  (select display_no from public.orders where order_id = 'ORD-fin-01'),
  'second paid order gets a higher display_no the same day'
);

-- Idempotent re-finalize of a PAID order: already_paid (and no new display_no).
insert into r values ('fin01b', public.finalize_payment_confirmation('ORD-fin-01', 'pk_fin_01', true));
select is((select v ->> 'outcome' from r where k = 'fin01b'), 'already_paid',
  're-finalize of a PAID order returns already_paid');

-- Rejected finalize: CONFIRMING -> FAILED, order_status stays null.
insert into r values ('fin03', public.finalize_payment_confirmation('ORD-fin-03', 'pk_fin_03', false));
select is(
  (select v ->> 'outcome' from r where k = 'fin03')
    || '|' || (select payment_status || '/' || coalesce(order_status, 'null') from public.orders where order_id = 'ORD-fin-03'),
  'failed|FAILED/null', 'rejected finalize sets FAILED with null order_status'
);

-- Finalize on a non-CONFIRMING (still PENDING) order is a conflict, no state change.
insert into r values ('fin04', public.finalize_payment_confirmation('ORD-fin-04', 'pk_none', true));
select is(
  (select v ->> 'outcome' from r where k = 'fin04')
    || '|' || (select payment_status from public.orders where order_id = 'ORD-fin-04'),
  'conflict|PENDING', 'finalize on a PENDING order returns conflict and does not change it'
);

select * from finish();
rollback;
