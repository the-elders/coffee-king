begin;
select plan(6);
create extension if not exists pgtap with schema extensions;

-- Fixtures: one PENDING order (amount 5000), order_status null per state constraint.
insert into public.orders (order_id, total_amount) values ('ORD-begin-01', 5000);

-- begin_payment_confirmation must exist.
select has_function(
  'public', 'begin_payment_confirmation', array['text','text','integer'],
  'begin_payment_confirmation(text,text,integer) exists'
);

-- PENDING + matching amount -> proceed (first call also moves order to CONFIRMING).
select is(
  (select public.begin_payment_confirmation('ORD-begin-01', 'pk_begin_01', 5000) ->> 'outcome'),
  'proceed',
  'PENDING order with matching amount returns proceed'
);

select is(
  (select payment_status from public.orders where order_id = 'ORD-begin-01'),
  'CONFIRMING',
  'order transitioned to CONFIRMING'
);

-- A payment_attempts row is recorded for this payment_key with the order amount.
select is(
  (select amount from public.payment_attempts where payment_key = 'pk_begin_01'),
  5000,
  'payment_attempts records the amount for the payment_key'
);

-- The recorded attempt carries a non-null idempotency key.
select isnt(
  (select idempotency_key::text from public.payment_attempts where payment_key = 'pk_begin_01'),
  null,
  'payment_attempts stores an idempotency key'
);

-- Re-calling begin on a now-CONFIRMING order returns in_progress (no double proceed).
select is(
  (select public.begin_payment_confirmation('ORD-begin-01', 'pk_begin_01', 5000) ->> 'outcome'),
  'in_progress',
  'second begin on CONFIRMING order returns in_progress'
);

select * from finish();
rollback;
