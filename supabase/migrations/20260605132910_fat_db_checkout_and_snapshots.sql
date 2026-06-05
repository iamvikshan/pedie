-- Phase 4.1.4a -- Fat DB Checkout, Snapshots & Type Alignment

-- Add columns to public.order_items
ALTER TABLE public.order_items 
ADD COLUMN IF NOT EXISTS listing_snapshot JSONB,
ADD COLUMN IF NOT EXISTS savings_kes NUMERIC NOT NULL DEFAULT 0;

-- Create helper function to calculate pre-order deposit
CREATE OR REPLACE FUNCTION public.calculate_deposit_kes(price_kes numeric)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF price_kes >= 70000 THEN
    RETURN round(price_kes * 0.10);
  ELSE
    RETURN round(price_kes * 0.05);
  END IF;
END;
$$;

-- Create process_checkout_transaction RPC function
CREATE OR REPLACE FUNCTION public.process_checkout_transaction(payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_shipping_address jsonb;
  v_payment_method text;
  v_notes text;
  v_items jsonb;
  v_order_id uuid;
  v_subtotal numeric := 0;
  v_deposit_total numeric := 0;
  v_total numeric := 0;
  v_balance_due numeric := 0;
  v_shipping_fee numeric := 0;
  v_item record;
  v_listing record;
  v_item_subtotal numeric;
  v_item_deposit numeric;
  v_item_savings numeric;
  v_snapshot jsonb;
  v_temp_item record;
BEGIN
  -- Extract properties from JSON payload
  v_user_id := (payload->>'user_id')::uuid;
  v_shipping_address := payload->'shipping_address';
  v_payment_method := payload->>'payment_method';
  v_notes := payload->>'notes';
  v_items := payload->'items';

  -- Security check: Verify user matches auth.uid()
  IF auth.uid() IS NULL OR auth.uid() <> v_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user_id does not match authenticated user';
  END IF;

  -- Validate input items
  IF v_items IS NULL OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Cart items cannot be empty';
  END IF;

  -- Create a temporary table to hold validated listings and avoid double-reads or race conditions
  CREATE TEMP TABLE temp_checkout_items (
    sku text,
    quantity int,
    effective_price_kes numeric,
    local_price_kes numeric,
    listing_type text,
    product_name text,
    snapshot jsonb
  ) ON COMMIT DROP;

  -- 1. Calculate order totals and validate/lock listings
  FOR v_item IN SELECT * FROM jsonb_to_recordset(v_items) AS x(listing_sku text, quantity int) LOOP
    SELECT l.*, p.name AS product_name
    INTO v_listing
    FROM public.listings l
    JOIN public.products p ON l.product_id = p.id
    WHERE l.sku = v_item.listing_sku
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Listing not found for SKU: %', v_item.listing_sku;
    END IF;

    -- Only active listings can be checked out
    IF v_listing.status <> 'active'::public.listing_status THEN
      RAISE EXCEPTION 'Listing is not active: %', v_item.listing_sku;
    END IF;

    -- Validate stock quantity
    IF v_listing.quantity < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for SKU: %', v_item.listing_sku;
    END IF;

    v_item_subtotal := COALESCE(v_listing.effective_price_kes, 0) * v_item.quantity;
    v_subtotal := v_subtotal + v_item_subtotal;

    IF v_listing.listing_type = 'preorder' THEN
      v_item_deposit := public.calculate_deposit_kes(v_listing.effective_price_kes) * v_item.quantity;
      v_deposit_total := v_deposit_total + v_item_deposit;
    END IF;

    -- Store validated listing in the temp table
    INSERT INTO temp_checkout_items (
      sku,
      quantity,
      effective_price_kes,
      local_price_kes,
      listing_type,
      product_name,
      snapshot
    ) VALUES (
      v_item.listing_sku,
      v_item.quantity,
      v_listing.effective_price_kes,
      v_listing.local_price_kes,
      v_listing.listing_type,
      v_listing.product_name,
      to_jsonb(v_listing)
    );
  END LOOP;

  v_shipping_fee := 0; -- SHIPPING_FEE_KES is 0
  v_total := v_subtotal + v_shipping_fee;
  v_balance_due := v_total - v_deposit_total;

  -- 2. Insert into orders
  INSERT INTO public.orders (
    user_id,
    subtotal_kes,
    total_kes,
    deposit_amount_kes,
    balance_due_kes,
    shipping_fee_kes,
    shipping_address,
    payment_method,
    notes,
    status
  ) VALUES (
    v_user_id,
    v_subtotal,
    v_total,
    v_deposit_total,
    v_balance_due,
    v_shipping_fee,
    v_shipping_address,
    v_payment_method::public.payment_method,
    v_notes,
    'pending'
  ) RETURNING id INTO v_order_id;

  -- 3. Insert into order_items and update inventory from temp table
  FOR v_temp_item IN SELECT * FROM temp_checkout_items LOOP
    v_item_subtotal := COALESCE(v_temp_item.effective_price_kes, 0);
    v_item_deposit := CASE WHEN v_temp_item.listing_type = 'preorder' THEN public.calculate_deposit_kes(v_temp_item.effective_price_kes) ELSE 0 END;
    v_item_savings := GREATEST(COALESCE(v_temp_item.local_price_kes, 0) - COALESCE(v_temp_item.effective_price_kes, 0), 0) * v_temp_item.quantity;

    INSERT INTO public.order_items (
      order_id,
      listing_sku,
      product_name,
      quantity,
      unit_price_kes,
      deposit_kes,
      listing_snapshot,
      savings_kes
    ) VALUES (
      v_order_id,
      v_temp_item.sku,
      v_temp_item.product_name,
      v_temp_item.quantity,
      v_item_subtotal,
      v_item_deposit,
      v_temp_item.snapshot,
      v_item_savings
    );

    -- Decrement inventory and update status to 'sold' if quantity <= 0
    UPDATE public.listings
    SET quantity = quantity - v_temp_item.quantity,
        status = CASE 
          WHEN (quantity - v_temp_item.quantity) <= 0 THEN 'sold'::public.listing_status 
          ELSE status 
        END
    WHERE sku = v_temp_item.sku;
  END LOOP;

  RETURN v_order_id;
END;
$$;

ALTER FUNCTION public.process_checkout_transaction(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.process_checkout_transaction(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_checkout_transaction(jsonb) TO authenticated;

-- Create get_user_lifetime_impact RPC function
CREATE OR REPLACE FUNCTION public.get_user_lifetime_impact(user_uid uuid)
RETURNS TABLE (
  devices_refurbished integer,
  total_saved_kes numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Security check: Ensure user requests own data or is admin
  IF auth.uid() IS NULL OR (auth.uid() <> user_uid AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(SUM(oi.quantity)::integer, 0) AS devices_refurbished,
    COALESCE(SUM(oi.savings_kes), 0) AS total_saved_kes
  FROM public.orders o
  JOIN public.order_items oi ON o.id = oi.order_id
  WHERE o.user_id = user_uid
    AND o.status NOT IN ('cancelled', 'refunded');
END;
$$;

ALTER FUNCTION public.get_user_lifetime_impact(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_user_lifetime_impact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_lifetime_impact(uuid) TO authenticated;
