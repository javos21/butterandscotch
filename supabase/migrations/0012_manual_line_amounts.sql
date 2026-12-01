-- Manual orders are priced per line, not per unit: "12 red label cupcakes, $500". The quantity is
-- kept for records. A line with line_total_cents set uses it as its total; every other line (all
-- website orders and manual orders created before this) still totals unit_price_cents * quantity.
-- Additive only: old code never reads the new column.

alter table order_items
  add column line_total_cents int check (line_total_cents is null or line_total_cents >= 0);

-- Same as 0010 except the order lines: unit_price_cents is 0 and line_total_cents carries the amount.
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
    quantity,
    line_total_cents
  )
  select
    new_order_id,
    null,
    item->>'item_name',
    null,
    'each',
    0,
    (item->>'quantity')::int,
    (item->>'line_total_cents')::int
  from jsonb_array_elements(items) as item;

  return query
    select o.id, o.order_number, o.access_token
    from orders o
    where o.id = new_order_id;
end;
$$;

revoke execute on function public.staff_create_manual_order(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.staff_create_manual_order(jsonb, jsonb) to service_role;
