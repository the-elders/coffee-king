-- P0/P1 도메인 데이터 기반. 상태와 필드 정책은 docs/03-domain-model.md를 따른다.
begin;

create table public.menus (
  menu_id text primary key,
  name text not null unique,
  description text not null default '',
  price integer not null check (price > 0),
  image_url text,
  is_sold_out boolean not null default false,
  is_coupon_eligible boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.menu_options (
  option_id text primary key,
  group_id text not null,
  group_title text not null,
  selection text not null check (selection in ('single', 'multiple')),
  label text not null,
  price integer not null default 0 check (price >= 0)
);

create table public.menu_option_links (
  menu_id text not null references public.menus(menu_id) on delete cascade,
  option_id text not null references public.menu_options(option_id) on delete cascade,
  primary key (menu_id, option_id)
);

create table public.orders (
  order_id text primary key check (char_length(order_id) between 6 and 64),
  user_id uuid references auth.users(id) on delete set null,
  payment_key text unique,
  payment_status text not null default 'PENDING'
    check (payment_status in ('PENDING', 'CONFIRMING', 'PAID', 'FAILED', 'REFUNDED')),
  order_status text
    check (order_status in ('WAITING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLING', 'CANCELLED')),
  total_amount integer not null check (total_amount > 0),
  order_date date,
  display_no integer check (display_no is null or display_no > 0),
  estimated_ready_at timestamptz,
  cancel_idempotency_key uuid,
  cancel_reason text check (cancel_reason in ('OUT_OF_STOCK', 'TOO_BUSY', 'CLOSED', 'OTHER')),
  created_at timestamptz not null default now(),
  constraint orders_order_number_unique unique (order_date, display_no),
  constraint orders_payment_order_state_check check (
    (
      payment_status in ('PENDING', 'CONFIRMING', 'FAILED')
      and order_status is null
      and order_date is null
      and display_no is null
    )
    or (
      payment_status = 'PAID'
      and order_status is not null
      and order_status in ('WAITING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLING')
      and payment_key is not null
      and order_date is not null
      and display_no is not null
    )
    or (
      payment_status = 'REFUNDED'
      and order_status is not null
      and order_status = 'CANCELLED'
      and payment_key is not null
      and order_date is not null
      and display_no is not null
    )
  ),
  constraint orders_cancel_idempotency_check check (
    order_status not in ('CANCELLING', 'CANCELLED') or cancel_idempotency_key is not null
  )
);

create table public.order_items (
  order_item_id uuid primary key default gen_random_uuid(),
  order_ref text not null references public.orders(order_id) on delete cascade,
  menu_ref text references public.menus(menu_id) on delete set null,
  menu_name text not null,
  unit_price integer not null check (unit_price > 0),
  base_unit_price integer not null check (base_unit_price > 0),
  option_unit_price integer not null default 0 check (option_unit_price >= 0),
  quantity integer not null check (quantity between 1 and 20),
  stamp_unit_index_high_water integer not null default 0,
  subtotal integer not null check (subtotal > 0),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  created_at timestamptz not null default now(),
  constraint order_items_price_snapshot_check
    check (unit_price = base_unit_price + option_unit_price),
  constraint order_items_stamp_unit_index_high_water_check
    check (stamp_unit_index_high_water between 0 and quantity),
  constraint order_items_order_ref_item_id_unique unique (order_ref, order_item_id),
  constraint order_items_line_total_matches_check check (subtotal = unit_price * quantity)
);

comment on column public.order_items.base_unit_price is
  '주문 시점 기본 메뉴의 1잔 가격 스냅샷(정수 KRW)';
comment on column public.order_items.option_unit_price is
  '주문 시점 선택 옵션 가격 합계의 1잔 스냅샷(정수 KRW)';
comment on column public.order_items.unit_price is
  '옵션 가격을 포함한 최종 1잔 단가(정수 KRW)';
comment on column public.order_items.options is
  '주문 시점 선택 옵션의 이름과 가격 스냅샷을 담는 JSON 배열';
comment on column public.order_items.stamp_unit_index_high_water is
  '이미 스탬프 적립에 사용한 가장 큰 잔 순번. 스탬프 중복 적립을 막기 위해 감소시키지 않는다.';

create table public.payment_attempts (
  payment_attempt_id uuid primary key default gen_random_uuid(),
  order_ref text not null references public.orders(order_id) on delete cascade,
  payment_key text not null unique,
  idempotency_key uuid not null unique,
  amount integer not null check (amount > 0),
  created_at timestamptz not null default now()
);

create table public.daily_counters (
  order_date date primary key,
  last_display_no integer not null default 0 check (last_display_no >= 0)
);

create table public.payment_logs (
  payment_log_id uuid primary key default gen_random_uuid(),
  order_ref text not null references public.orders(order_id) on delete cascade,
  from_payment_status text
    check (from_payment_status in ('PENDING', 'CONFIRMING', 'PAID', 'FAILED', 'REFUNDED')),
  to_payment_status text
    check (to_payment_status in ('PENDING', 'CONFIRMING', 'PAID', 'FAILED', 'REFUNDED')),
  from_order_status text
    check (from_order_status in ('WAITING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLING', 'CANCELLED')),
  to_order_status text
    check (to_order_status in ('WAITING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLING', 'CANCELLED')),
  error_code text,
  created_at timestamptz not null default now()
);

create table public.guest_order_tokens (
  guest_order_token_id uuid primary key default gen_random_uuid(),
  order_ref text not null unique references public.orders(order_id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint guest_order_tokens_expiry_check check (expires_at > created_at)
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.stamps (
  stamp_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_ref text not null,
  order_item_ref uuid not null,
  unit_index integer not null check (unit_index between 1 and 20),
  seq integer not null check (seq > 0),
  created_at timestamptz not null default now(),
  constraint stamps_order_item_fkey
    foreign key (order_ref, order_item_ref)
    references public.order_items(order_ref, order_item_id) on delete cascade,
  constraint stamps_earning_unit_unique unique (order_ref, order_item_ref, unit_index),
  unique (user_id, seq),
  unique (user_id, stamp_id),
  unique (user_id, seq, stamp_id)
);

create table public.coupons (
  coupon_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  milestone_seq integer not null check (milestone_seq >= 10 and milestone_seq % 10 = 0),
  source_stamp_id uuid not null,
  issued_at timestamptz not null default now(),
  constraint coupons_user_milestone_unique unique (user_id, milestone_seq),
  constraint coupons_source_stamp_fkey
    foreign key (user_id, milestone_seq, source_stamp_id)
    references public.stamps(user_id, seq, stamp_id) on delete cascade
);

create function public.record_stamp_unit_index()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.order_items
  set stamp_unit_index_high_water = greatest(stamp_unit_index_high_water, new.unit_index)
  where order_ref = new.order_ref
    and order_item_id = new.order_item_ref
    and quantity >= new.unit_index;

  if found then
    return new;
  end if;

  if exists (
    select 1
    from public.order_items
    where order_ref = new.order_ref
      and order_item_id = new.order_item_ref
  ) then
    raise exception 'stamp unit index exceeds order item quantity'
      using errcode = '23514',
        constraint = 'order_items_stamp_unit_index_high_water_check';
  end if;

  return new;
end;
$$;

create trigger stamps_record_unit_index
before insert or update of order_ref, order_item_ref, unit_index
on public.stamps
for each row execute function public.record_stamp_unit_index();

revoke execute on function public.record_stamp_unit_index() from public, anon, authenticated;
grant execute on function public.record_stamp_unit_index() to service_role;

create index orders_created_at_status_idx on public.orders (created_at, order_status);
create index order_items_order_ref_idx on public.order_items (order_ref);
create index payment_attempts_order_ref_idx on public.payment_attempts (order_ref);
create index payment_logs_order_ref_idx on public.payment_logs (order_ref);
create index guest_order_tokens_expires_at_idx on public.guest_order_tokens (expires_at);

alter table public.menus enable row level security;
alter table public.menu_options enable row level security;
alter table public.menu_option_links enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.daily_counters enable row level security;
alter table public.payment_logs enable row level security;
alter table public.guest_order_tokens enable row level security;
alter table public.admin_users enable row level security;
alter table public.stamps enable row level security;
alter table public.coupons enable row level security;

revoke all on table
  public.menus,
  public.menu_options,
  public.menu_option_links,
  public.orders,
  public.order_items,
  public.payment_attempts,
  public.daily_counters,
  public.payment_logs,
  public.guest_order_tokens,
  public.admin_users,
  public.stamps,
  public.coupons
from public, anon, authenticated;
grant all on table
  public.menus,
  public.menu_options,
  public.menu_option_links,
  public.orders,
  public.order_items,
  public.payment_attempts,
  public.daily_counters,
  public.payment_logs,
  public.guest_order_tokens,
  public.admin_users,
  public.stamps,
  public.coupons
to service_role;

alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  grant all on tables to service_role;
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public
  grant execute on functions to service_role;

commit;
