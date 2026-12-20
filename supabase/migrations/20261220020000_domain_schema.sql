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
      and order_status in ('WAITING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLING')
      and order_date is not null
      and display_no is not null
    )
    or (
      payment_status = 'REFUNDED'
      and order_status = 'CANCELLED'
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
  quantity integer not null check (quantity between 1 and 20),
  subtotal integer not null check (subtotal > 0),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  created_at timestamptz not null default now(),
  constraint order_items_line_total_matches_check check (subtotal = unit_price * quantity)
);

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
  order_ref text not null unique references public.orders(order_id) on delete cascade,
  seq integer not null check (seq > 0),
  created_at timestamptz not null default now(),
  unique (user_id, seq),
  unique (user_id, stamp_id)
);

create table public.coupons (
  coupon_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  stamp_id uuid not null unique,
  issued_at timestamptz not null default now(),
  foreign key (user_id, stamp_id) references public.stamps(user_id, stamp_id) on delete cascade
);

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

revoke all on all tables in schema public from public, anon, authenticated;
grant all on all tables in schema public to service_role;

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
