begin;

create type public.ebook_commerce_status as enum ('inactive', 'active');
create type public.ebook_order_status as enum (
  'pending_checkout',
  'processing',
  'paid',
  'fulfilled',
  'cancelled',
  'expired',
  'payment_failed',
  'refunded',
  'disputed',
  'fulfillment_error'
);
create type public.stripe_webhook_processing_status as enum (
  'received',
  'processing',
  'completed',
  'failed'
);

create table public.ebook_commerce (
  book_id uuid primary key references public.books (id) on delete restrict,
  stripe_product_id text not null unique
    check (stripe_product_id ~ '^prod_[A-Za-z0-9]+$'),
  stripe_price_id text not null unique
    check (stripe_price_id ~ '^price_[A-Za-z0-9]+$'),
  currency text not null check (currency ~ '^[a-z]{3}$'),
  status public.ebook_commerce_status not null default 'inactive',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ebook_orders (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete restrict,
  buyer_email text
    check (
      buyer_email is null
      or (
        buyer_email = lower(trim(buyer_email))
        and length(buyer_email) between 3 and 320
      )
    ),
  purchase_attempt_id uuid not null unique,
  stripe_checkout_session_id text unique
    check (
      stripe_checkout_session_id is null
      or stripe_checkout_session_id ~ '^cs_(test_|live_)?[A-Za-z0-9]+$'
    ),
  stripe_payment_intent_id text unique
    check (
      stripe_payment_intent_id is null
      or stripe_payment_intent_id ~ '^pi_[A-Za-z0-9]+$'
    ),
  expected_stripe_price_id text not null
    check (expected_stripe_price_id ~ '^price_[A-Za-z0-9]+$'),
  amount_total integer check (amount_total is null or amount_total >= 0),
  currency text not null check (currency ~ '^[a-z]{3}$'),
  status public.ebook_order_status not null default 'pending_checkout',
  checkout_expires_at timestamptz,
  paid_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index ebook_orders_buyer_email_idx
  on public.ebook_orders (buyer_email, created_at desc);
create index ebook_orders_status_idx
  on public.ebook_orders (status, created_at);
create index ebook_orders_book_id_idx
  on public.ebook_orders (book_id, created_at desc);

create table public.ebook_entitlements (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique
    references public.ebook_orders (id) on delete restrict,
  access_token_hash text not null unique
    check (access_token_hash ~ '^[a-f0-9]{64}$'),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null check (length(trim(event_type)) > 0),
  processing_status public.stripe_webhook_processing_status not null
    default 'received',
  attempts integer not null default 0 check (attempts >= 0),
  last_error text check (last_error is null or length(last_error) <= 1000),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index stripe_webhook_events_processing_idx
  on public.stripe_webhook_events (processing_status, received_at);

create function public.validate_ebook_commerce_reference()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.books
    where id = new.book_id
      and product_type = 'ebook'
  ) then
    raise exception 'Commerce records can only reference eBooks';
  end if;

  return new;
end;
$$;

create trigger ebook_commerce_validate_book
before insert or update of book_id on public.ebook_commerce
for each row execute function public.validate_ebook_commerce_reference();

create trigger ebook_orders_validate_book
before insert or update of book_id on public.ebook_orders
for each row execute function public.validate_ebook_commerce_reference();

create function public.prevent_commerce_book_type_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.product_type = 'ebook'
    and new.product_type <> 'ebook'
    and (
      exists (select 1 from public.ebook_commerce where book_id = old.id)
      or exists (select 1 from public.ebook_orders where book_id = old.id)
    )
  then
    raise exception 'An eBook with commerce history cannot be changed to a physical book';
  end if;

  return new;
end;
$$;

create trigger books_prevent_commerce_type_change
before update of product_type on public.books
for each row execute function public.prevent_commerce_book_type_change();

create trigger ebook_commerce_set_updated_at
before update on public.ebook_commerce
for each row execute function public.set_updated_at();

create trigger ebook_orders_set_updated_at
before update on public.ebook_orders
for each row execute function public.set_updated_at();

create trigger ebook_entitlements_set_updated_at
before update on public.ebook_entitlements
for each row execute function public.set_updated_at();

create trigger stripe_webhook_events_set_updated_at
before update on public.stripe_webhook_events
for each row execute function public.set_updated_at();

revoke all on function public.validate_ebook_commerce_reference() from public;
revoke all on function public.prevent_commerce_book_type_change() from public;

alter table public.ebook_commerce enable row level security;
alter table public.ebook_orders enable row level security;
alter table public.ebook_entitlements enable row level security;
alter table public.stripe_webhook_events enable row level security;

revoke all on table public.ebook_commerce from anon, authenticated;
revoke all on table public.ebook_orders from anon, authenticated;
revoke all on table public.ebook_entitlements from anon, authenticated;
revoke all on table public.stripe_webhook_events from anon, authenticated;

grant all on table public.ebook_commerce to service_role;
grant all on table public.ebook_orders to service_role;
grant all on table public.ebook_entitlements to service_role;
grant all on table public.stripe_webhook_events to service_role;

commit;
