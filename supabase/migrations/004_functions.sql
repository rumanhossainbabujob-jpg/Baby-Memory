-- Baby Memory — Transactional PostgreSQL RPC for Guest Order Creation
-- Guarantees atomic creation across customers, orders, order_items, custom_designs,
-- fabric_submissions, payments, and order_status_history.

create or replace function public.create_guest_order_atomic(
  p_order_code text,
  p_idempotency_key text,
  p_customer jsonb,
  p_items jsonb,
  p_custom_design jsonb,
  p_payment jsonb,
  p_subtotal numeric,
  p_customization_fee numeric,
  p_delivery_charge numeric,
  p_discount_amount numeric,
  p_total_amount numeric,
  p_currency text,
  p_customer_notes text,
  p_courier_instructions_ack boolean,
  p_terms_accepted boolean,
  p_coupon_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_order public.orders%rowtype;
  v_customer_id uuid;
  v_order_id uuid;
  v_first_item_id uuid;
  v_item jsonb;
  v_payment_status text;
  v_initial_status text := 'Awaiting Clothes';
begin
  if not p_terms_accepted or not p_courier_instructions_ack then
    raise exception 'Terms and physical baby clothes courier acknowledgment are required';
  end if;

  -- Idempotency check to prevent duplicate submissions
  if p_idempotency_key is not null and char_length(p_idempotency_key) > 0 then
    select * into v_existing_order
    from public.orders
    where idempotency_key = p_idempotency_key;

    if found then
      return jsonb_build_object(
        'order_id', v_existing_order.id,
        'order_code', v_existing_order.order_code,
        'duplicate', true
      );
    end if;
  end if;

  insert into public.customers (
    full_name, phone, alt_phone, email, full_address, district, area, postal_code
  )
  values (
    p_customer->>'full_name',
    p_customer->>'phone',
    nullif(p_customer->>'alt_phone', ''),
    nullif(p_customer->>'email', ''),
    p_customer->>'full_address',
    p_customer->>'district',
    p_customer->>'area',
    nullif(p_customer->>'postal_code', '')
  )
  returning id into v_customer_id;

  v_payment_status := case
    when p_payment is not null and (
      coalesce(p_payment->>'transaction_id', '') <> '' or
      coalesce(p_payment->>'proof_path', '') <> ''
    ) then 'Pending Verification'
    else 'Unpaid'
  end;

  insert into public.orders (
    order_code, customer_id, coupon_id, status, payment_status,
    subtotal, customization_fee, delivery_charge, discount_amount, total_amount,
    currency, customer_notes, courier_instructions_ack, terms_accepted, idempotency_key
  )
  values (
    p_order_code, v_customer_id, p_coupon_id, v_initial_status, v_payment_status,
    p_subtotal, p_customization_fee, p_delivery_charge, p_discount_amount, p_total_amount,
    p_currency, nullif(p_customer_notes, ''), p_courier_instructions_ack, p_terms_accepted,
    nullif(p_idempotency_key, '')
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    insert into public.order_items (
      order_id, product_id, blanket_size_id, product_title, size_label, dimensions,
      quantity, unit_price, customization_fee, line_total
    )
    values (
      v_order_id,
      nullif(v_item->>'product_id', '')::uuid,
      nullif(v_item->>'blanket_size_id', '')::uuid,
      v_item->>'product_title',
      v_item->>'size_label',
      v_item->>'dimensions',
      (v_item->>'quantity')::integer,
      (v_item->>'unit_price')::numeric,
      coalesce((v_item->>'customization_fee')::numeric, 0),
      (v_item->>'line_total')::numeric
    )
    returning id into v_first_item_id;
  end loop;

  if p_custom_design is not null then
    insert into public.custom_designs (
      order_id, order_item_id, blanket_size_label, baby_name, baby_dob,
      preferred_color, design_preference, special_message,
      clothes_count, clothes_types, reference_photo_path, additional_instructions
    )
    values (
      v_order_id,
      v_first_item_id,
      coalesce(p_custom_design->>'blanket_size_label', 'Custom'),
      nullif(p_custom_design->>'baby_name', ''),
      nullif(p_custom_design->>'baby_dob', '')::date,
      nullif(p_custom_design->>'preferred_color', ''),
      nullif(p_custom_design->>'design_preference', ''),
      nullif(p_custom_design->>'special_message', ''),
      coalesce((p_custom_design->>'clothes_count')::integer, 0),
      nullif(p_custom_design->>'clothes_types', ''),
      nullif(p_custom_design->>'reference_photo_path', ''),
      nullif(p_custom_design->>'additional_instructions', '')
    );
  end if;

  insert into public.fabric_submissions (
    order_id, customer_declared_qty, clothes_description, status
  )
  values (
    v_order_id,
    coalesce((p_custom_design->>'clothes_count')::integer, 0),
    nullif(p_custom_design->>'clothes_types', ''),
    'Awaiting Clothes'
  );

  if p_payment is not null and coalesce(p_payment->>'payment_method', '') <> '' then
    insert into public.payments (
      order_id, payment_method, sender_number, transaction_id, amount, proof_path, status
    )
    values (
      v_order_id,
      p_payment->>'payment_method',
      nullif(p_payment->>'sender_number', ''),
      nullif(p_payment->>'transaction_id', ''),
      p_total_amount,
      nullif(p_payment->>'proof_path', ''),
      v_payment_status
    );
  end if;

  insert into public.order_status_history (order_id, status, note)
  values
    (v_order_id, 'Order Placed', 'Order received. Unique Order ID generated.'),
    (v_order_id, 'Awaiting Clothes', 'Waiting for customer to pack and courier baby clothes to Baby Memory studio.');

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_code', p_order_code,
    'duplicate', false
  );
end;
$$;
