-- Manual orders (custom and catering jobs created by staff). See
-- docs/superpowers/specs/2026-11-28-manual-orders-design.md.

-- 1. Where an order came from. Existing rows are website orders.
alter table orders
  add column source text not null default 'website'
  check (source in ('website', 'manual'));

-- 2. Manual orders have no customer policy acceptance. Website orders must still have it.
alter table orders alter column policy_accepted_at drop not null;
alter table orders
  add constraint orders_policy_when_website
  check (source = 'manual' or policy_accepted_at is not null);

-- 3. Free-text catering lines can be large. Website checkout keeps its own limits in app code.
alter table order_items drop constraint if exists order_items_quantity_check;
alter table order_items
  add constraint order_items_quantity_check check (quantity between 1 and 10000);

-- 4. Part payments: a log only. Recording one never changes the order status.
create table part_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  received_on date not null,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index part_payments_order_id_idx on part_payments (order_id);

alter table part_payments enable row level security;
create policy part_payments_staff_all on part_payments
  for all to authenticated
  using (is_staff()) with check (is_staff());

-- 5. Staff create a manual order. Same shape as create_order_with_items, but it skips the blocked-date
--    and daily-cap checks (she has taken the job), stores no customer policy acceptance, and leaves the
--    customer's broadcast opt-in alone. Only the service role may call it.
create or replace function public.staff_create_manual_order(order_data jsonb, items jsonb)
returns table (id uuid, order_number text, access_token text)
language plpgsql
set search_path = public
as $$
declare
  v_date date := (order_data->>'fulfil_date')::date;
  v_email text := lower(trim(order_data->>'email'));
  v_customer_id uuid;
  new_order_id uuid;
begin
  insert into customers (email, name, phone, first_order_at, last_order_at)
  values (v_email, order_data->>'customer_name', order_data->>'phone', now(), now())
  on conflict (email) do update set
    name = excluded.name,
    phone = excluded.phone,
    first_order_at = coalesce(customers.first_order_at, excluded.first_order_at),
    last_order_at = excluded.last_order_at
  returning customers.id into v_customer_id;

  insert into orders (
    access_token,
    idempotency_key,
    customer_id,
    customer_name,
    email,
    phone,
    fulfilment,
    delivery_address,
    pickup_location,
    fulfil_date,
    allergies,
    notes,
    marketing_opt_in,
    subtotal_cents,
    adjustments_cents,
    total_cents,
    status,
    payment_window_started_at,
    policy_version,
    policy_accepted_at,
    source
  )
  values (
    order_data->>'access_token',
    order_data->>'idempotency_key',
    v_customer_id,
    order_data->>'customer_name',
    v_email,
    coalesce(order_data->>'phone', ''),
    order_data->>'fulfilment',
    order_data->>'delivery_address',
    order_data->>'pickup_location',
    v_date,
    coalesce(order_data->>'allergies', 'None'),
    order_data->>'notes',
    false,
    (order_data->>'subtotal_cents')::int,
    0,
    (order_data->>'total_cents')::int,
    'awaiting_payment',
    now(),
    (order_data->>'policy_version')::int,
    null,
    'manual'
  )
  returning orders.id into new_order_id;

  insert into order_items (
    order_id,
    item_id,
    item_name,
    flavour,
    unit_label,
    unit_price_cents,
    quantity
  )
  select
    new_order_id,
    null,
    item->>'item_name',
    null,
    'each',
    (item->>'unit_price_cents')::int,
    (item->>'quantity')::int
  from jsonb_array_elements(items) as item;

  return query
    select o.id, o.order_number, o.access_token
    from orders o
    where o.id = new_order_id;
end;
$$;

revoke execute on function public.staff_create_manual_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.staff_create_manual_order(jsonb, jsonb) to service_role;
