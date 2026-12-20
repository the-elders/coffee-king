-- P0-05~P0-08 payment confirmation RPCs.
-- begin_payment_confirmation: validates and reserves a PENDING order for a Toss confirm call.
-- Runs SECURITY INVOKER; execute granted to service_role only (callers already hold table grants).
begin;

create function public.begin_payment_confirmation(
  p_order_id text,
  p_payment_key text,
  p_amount integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_total integer;
  v_display_no integer;
  v_idempotency_key uuid;
begin
  select payment_status, total_amount, display_no
    into v_status, v_total, v_display_no
  from public.orders
  where order_id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  if v_total <> p_amount then
    return jsonb_build_object('outcome', 'amount_mismatch');
  end if;

  if v_status = 'PAID' then
    return jsonb_build_object(
      'outcome', 'already_paid',
      'order_number', case when v_display_no is null then null else v_display_no::text end
    );
  elsif v_status = 'CONFIRMING' then
    return jsonb_build_object('outcome', 'in_progress');
  elsif v_status = 'PENDING' then
    update public.orders
      set payment_status = 'CONFIRMING',
          payment_key = p_payment_key
      where order_id = p_order_id;

    -- One attempt per payment_key; retries of the same key reuse the same idempotency key.
    insert into public.payment_attempts (order_ref, payment_key, idempotency_key, amount)
    values (p_order_id, p_payment_key, gen_random_uuid(), p_amount)
    on conflict (payment_key) do nothing;

    select idempotency_key
      into v_idempotency_key
    from public.payment_attempts
    where payment_key = p_payment_key;

    insert into public.payment_logs (order_ref, from_payment_status, to_payment_status)
    values (p_order_id, 'PENDING', 'CONFIRMING');

    return jsonb_build_object(
      'outcome', 'proceed',
      'idempotency_key', v_idempotency_key::text
    );
  else
    -- FAILED or REFUNDED: terminal, not retried here.
    return jsonb_build_object('outcome', 'rejected');
  end if;
end;
$$;

revoke execute on function public.begin_payment_confirmation(text, text, integer)
  from public, anon, authenticated;
grant execute on function public.begin_payment_confirmation(text, text, integer)
  to service_role;

-- finalize_payment_confirmation: applies the provider outcome to a CONFIRMING order.
-- paid -> PAID + WAITING with a day-scoped display_no; rejected -> FAILED.
-- UNKNOWN provider results must NOT call this (the order stays CONFIRMING for recovery).
create function public.finalize_payment_confirmation(
  p_order_id text,
  p_payment_key text,
  p_paid boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_display_no integer;
  v_payment_key text;
  v_today date;
  v_new_display integer;
begin
  select payment_status, display_no, payment_key
    into v_status, v_display_no, v_payment_key
  from public.orders
  where order_id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  if v_status = 'PAID' then
    return jsonb_build_object(
      'outcome', 'already_paid',
      'order_number', case when v_display_no is null then null else v_display_no::text end
    );
  end if;

  if v_status <> 'CONFIRMING' or v_payment_key is distinct from p_payment_key then
    return jsonb_build_object('outcome', 'conflict');
  end if;

  if p_paid then
    v_today := (now() at time zone 'Asia/Seoul')::date;

    insert into public.daily_counters (order_date, last_display_no)
    values (v_today, 1)
    on conflict (order_date) do update
      set last_display_no = public.daily_counters.last_display_no + 1
    returning last_display_no into v_new_display;

    update public.orders
      set payment_status = 'PAID',
          order_status = 'WAITING',
          order_date = v_today,
          display_no = v_new_display
      where order_id = p_order_id;

    insert into public.payment_logs
      (order_ref, from_payment_status, to_payment_status, from_order_status, to_order_status)
    values (p_order_id, 'CONFIRMING', 'PAID', null, 'WAITING');

    return jsonb_build_object('outcome', 'paid', 'order_number', v_new_display::text);
  else
    update public.orders
      set payment_status = 'FAILED'
      where order_id = p_order_id;

    insert into public.payment_logs (order_ref, from_payment_status, to_payment_status)
    values (p_order_id, 'CONFIRMING', 'FAILED');

    return jsonb_build_object('outcome', 'failed');
  end if;
end;
$$;

revoke execute on function public.finalize_payment_confirmation(text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.finalize_payment_confirmation(text, text, boolean)
  to service_role;

commit;
