-- P0-03 guest order creation. Atomic insert of the PENDING order, its line snapshots,
-- and the guest lookup token. Server computes authoritative prices/totals (calculateTotals)
-- from the DB catalog and passes validated snapshots here; this function persists them in one
-- transaction. SECURITY INVOKER; execute granted to service_role only.
begin;

create function public.create_order(
  p_order_id text,
  p_total_amount integer,
  p_items jsonb,
  p_token_hash text,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sum integer;
  v_item jsonb;
begin
  if exists (select 1 from public.orders where order_id = p_order_id) then
    return jsonb_build_object('outcome', 'conflict');
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('outcome', 'invalid');
  end if;

  select coalesce(sum((elem ->> 'subtotal')::integer), 0)
    into v_sum
  from jsonb_array_elements(p_items) as elem;

  -- total must equal the sum of line subtotals; otherwise reject before any write.
  if v_sum <> p_total_amount then
    return jsonb_build_object('outcome', 'invalid');
  end if;

  insert into public.orders (order_id, total_amount)
  values (p_order_id, p_total_amount);

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    insert into public.order_items (
      order_ref, menu_ref, menu_name, unit_price, base_unit_price,
      option_unit_price, quantity, subtotal, options
    ) values (
      p_order_id,
      v_item ->> 'menu_ref',
      v_item ->> 'menu_name',
      (v_item ->> 'unit_price')::integer,
      (v_item ->> 'base_unit_price')::integer,
      (v_item ->> 'option_unit_price')::integer,
      (v_item ->> 'quantity')::integer,
      (v_item ->> 'subtotal')::integer,
      coalesce(v_item -> 'options', '[]'::jsonb)
    );
  end loop;

  insert into public.guest_order_tokens (order_ref, token_hash, expires_at)
  values (p_order_id, p_token_hash, p_expires_at);

  return jsonb_build_object('outcome', 'created', 'order_id', p_order_id, 'amount', p_total_amount);
end;
$$;

revoke execute on function public.create_order(text, integer, jsonb, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.create_order(text, integer, jsonb, text, timestamptz)
  to service_role;

commit;
