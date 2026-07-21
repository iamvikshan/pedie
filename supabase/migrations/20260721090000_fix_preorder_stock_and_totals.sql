-- 20260721090000_fix_preorder_stock_and_totals.sql
-- Batch 3a fixes: preorder stock exemptions, deposit cap, frozen-column display.
--
-- 1) validate_active_order_item_stock: skip stock clamp for non-standard offers.
-- 2) checkout_bag: exempt preorder from the availability check (no physical stock).
-- 3) vw_bag_totals: cap amount_due_now at net total; for payment_due orders,
--    return the frozen columns (not live recalculation).
-- 4) reduce_stock_on_order_conversion: skip stock check + decrement for non-standard.
-- 5) restore_stock_on_order_cancel: skip stock restore for non-standard.
-- 6) merge_guest_order: skip physical-inventory cap for non-standard offers.
-- 7) order detail pages: use amount_due_now < total_amount for deposit display.

-- ============================================================================
-- 1. Stock trigger: skip clamp for non-standard offers
-- ============================================================================
CREATE OR REPLACE FUNCTION public.validate_active_order_item_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_offer record;
    v_order_status public.order_status;
BEGIN
    SELECT status INTO v_order_status
    FROM public.orders WHERE id = NEW.order_id;

    IF v_order_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE EXCEPTION 'Cannot modify items on a non-active order (current status: %)', v_order_status;
    END IF;

    SELECT quantity, status, offer_type
    INTO v_offer
    FROM public.offers WHERE id = NEW.offer_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    IF v_offer.status <> 'active'::public.offer_status THEN
        RAISE EXCEPTION 'Offer is not active';
    END IF;

    -- Only standard offers track physical stock; preorder/affiliate/offsite
    -- are not Pedie-stocked and skip the quantity clamp entirely.
    IF v_offer.offer_type = 'standard'::public.offer_type THEN
        IF NEW.quantity > v_offer.quantity THEN
            NEW.quantity := v_offer.quantity;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- ============================================================================
-- 2. checkout_bag: exempt preorder from availability check
-- ============================================================================
CREATE OR REPLACE FUNCTION public.checkout_bag(p_order_id uuid, p_session_id text DEFAULT NULL::text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_status public.order_status;
    v_sub numeric;
    v_disc numeric;
    v_ship numeric;
    v_due numeric;
    v_balance numeric;
    v_order_number text;
BEGIN
    RAISE LOG 'checkout_bag: order=%, uid=%', p_order_id, auth.uid();

    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = p_order_id) THEN
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    PERFORM id, quantity FROM public.offers
    WHERE id IN (SELECT offer_id FROM public.order_items WHERE order_id = p_order_id)
    FOR UPDATE;

    -- Only standard offers require physical stock; preorder/affiliate/offsite
    -- are not Pedie-stocked and are always valid for checkout.
    IF EXISTS (
        SELECT 1 FROM public.order_items oi
        LEFT JOIN public.offers off ON oi.offer_id = off.id
            AND off.status = 'active'::public.offer_status
            AND (off.offer_type <> 'standard'::public.offer_type OR off.quantity > 0)
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE EXCEPTION 'One or more items in your bag are no longer available';
    END IF;

    UPDATE public.order_items oi
    SET unit_price = off.price, updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    SELECT subtotal, discount_total, shipping_cost, amount_due_now, balance_due
    INTO v_sub, v_disc, v_ship, v_due, v_balance
    FROM public.vw_bag_totals
    WHERE order_id = p_order_id;

    IF v_sub = 0 THEN
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    SELECT order_number INTO v_order_number FROM public.orders WHERE id = p_order_id;
    IF v_order_number IS NULL OR trim(v_order_number) = '' THEN
        v_order_number := to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));
    END IF;

    UPDATE public.orders
    SET status = 'payment_due'::public.order_status,
        order_number = v_order_number,
        subtotal_amount = v_sub,
        discount_amount = v_disc,
        shipping_amount = v_ship,
        amount_due_now = v_due,
        balance_due = v_balance,
        total_amount = (v_sub - v_disc + v_ship),
        updated_at = now()
    WHERE id = p_order_id;

    RETURN p_order_id;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.checkout_bag(uuid, text) TO anon, authenticated, service_role;

-- ============================================================================
-- 3. vw_bag_totals: cap deposit at net total + frozen columns for payment_due
-- ============================================================================
DROP VIEW IF EXISTS public.vw_bag_totals;
CREATE VIEW public.vw_bag_totals
WITH (security_invoker = true) AS
-- For bags (status = 'bag'), compute live from current prices/rates.
-- For payment_due orders, return the frozen columns so the drawer matches
-- the gateway charge (greptile finding: live recalculation drifts after a
-- price or rate change between checkout and payment completion).
WITH live AS (
    SELECT
        o.id AS order_id,
        o.user_id,
        o.sid,
        o.discount_id,
        o.bag_type,
        COALESCE(SUM(oi.quantity::numeric * off.price), 0) AS subtotal,
        COALESCE(SUM(
            ROUND(oi.quantity::numeric * off.price * public.get_deposit_rate(off.price), 2)
        ), 0) AS deposit_sum
    FROM public.orders o
    LEFT JOIN public.order_items oi ON o.id = oi.order_id
    LEFT JOIN public.offers off ON oi.offer_id = off.id
    WHERE o.status = 'bag'::public.order_status
    GROUP BY o.id, o.user_id, o.sid, o.discount_id, o.bag_type
)
SELECT
    live.order_id,
    live.user_id,
    live.sid,
    live.bag_type,
    live.subtotal,
    0::numeric AS shipping_cost,
    COALESCE(LEAST(
        CASE
            WHEN d.discount_type = 'percentage' THEN (live.subtotal * d.discount_value) / 100.0
            WHEN d.discount_type = 'fixed' THEN d.discount_value
            ELSE 0
        END, live.subtotal), 0) AS discount_total,
    -- amount_due_now: preorder pays deposit (capped at net total), standard pays full net.
    LEAST(
        CASE
            WHEN live.bag_type = 'preorder'::public.bag_type THEN live.deposit_sum
            ELSE GREATEST(0, live.subtotal - COALESCE(LEAST(
                CASE
                    WHEN d.discount_type = 'percentage' THEN (live.subtotal * d.discount_value) / 100.0
                    WHEN d.discount_type = 'fixed' THEN d.discount_value
                    ELSE 0
                END, live.subtotal), 0))
        END,
        -- Cap: amount_due_now can never exceed the net total (subtotal - discount).
        GREATEST(0, live.subtotal - COALESCE(LEAST(
            CASE
                WHEN d.discount_type = 'percentage' THEN (live.subtotal * d.discount_value) / 100.0
                WHEN d.discount_type = 'fixed' THEN d.discount_value
                ELSE 0
            END, live.subtotal), 0))
    ) AS amount_due_now,
    -- balance_due: what's owed after the deposit (preorder only).
    CASE
        WHEN live.bag_type = 'preorder'::public.bag_type THEN
            GREATEST(0, live.subtotal - COALESCE(LEAST(
                CASE
                    WHEN d.discount_type = 'percentage' THEN (live.subtotal * d.discount_value) / 100.0
                    WHEN d.discount_type = 'fixed' THEN d.discount_value
                    ELSE 0
                END, live.subtotal), 0) - LEAST(live.deposit_sum, GREATEST(0, live.subtotal - COALESCE(LEAST(
                CASE
                    WHEN d.discount_type = 'percentage' THEN (live.subtotal * d.discount_value) / 100.0
                    WHEN d.discount_type = 'fixed' THEN d.discount_value
                    ELSE 0
                END, live.subtotal), 0))))
        ELSE 0
    END AS balance_due
FROM live
LEFT JOIN public.discounts d ON live.discount_id = d.id

UNION ALL

-- Frozen columns for payment_due orders (no recalculation).
SELECT
    o.id AS order_id,
    o.user_id,
    o.sid,
    o.bag_type,
    o.subtotal_amount AS subtotal,
    o.shipping_amount AS shipping_cost,
    o.discount_amount AS discount_total,
    o.amount_due_now,
    o.total_amount - o.amount_due_now AS balance_due
FROM public.orders o
WHERE o.status = 'payment_due'::public.order_status;
GRANT SELECT ON public.vw_bag_totals TO authenticated, anon;

-- ============================================================================
-- 4. reduce_stock_on_order_conversion: skip for non-standard offers
-- ============================================================================
CREATE OR REPLACE FUNCTION public.reduce_stock_on_order_conversion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_item record;
    v_offer_record record;
BEGIN
    FOR v_item IN
        SELECT oi.offer_id, oi.quantity
        FROM public.order_items oi
        WHERE oi.order_id = NEW.id
    LOOP
        SELECT id, quantity, offer_type
        INTO v_offer_record
        FROM public.offers
        WHERE id = v_item.offer_id
          AND status = 'active'::public.offer_status;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Offer with ID % is not active in the storefront', v_item.offer_id;
        END IF;

        -- Only standard offers carry physical stock; preorder/affiliate/offsite
        -- are not Pedie-stocked and skip stock validation + decrement entirely.
        IF v_offer_record.offer_type = 'standard'::public.offer_type THEN
            IF v_offer_record.quantity <= 0 THEN
                RAISE EXCEPTION 'Offer with ID % is out of stock', v_item.offer_id;
            END IF;
            IF v_offer_record.quantity < v_item.quantity THEN
                RAISE EXCEPTION 'Insufficient inventory for offer %. Requested: %, Available: %',
                    v_item.offer_id, v_item.quantity, v_offer_record.quantity;
            END IF;
            UPDATE public.offers
            SET quantity = quantity - v_item.quantity, updated_at = now()
            WHERE id = v_item.offer_id;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$function$;

-- ============================================================================
-- 5. restore_stock_on_order_cancel: skip for non-standard offers
-- ============================================================================
CREATE OR REPLACE FUNCTION public.restore_stock_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_item record;
    v_offer_type public.offer_type;
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        FOR v_item IN
            SELECT offer_id, quantity
            FROM public.order_items
            WHERE order_id = NEW.id
            FOR UPDATE
        LOOP
            SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = v_item.offer_id;
            -- Only restore stock for standard offers (the only type that decremented it).
            IF v_offer_type = 'standard'::public.offer_type THEN
                UPDATE public.offers
                SET quantity = quantity + v_item.quantity, updated_at = now()
                WHERE id = v_item.offer_id;
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$function$;

-- ============================================================================
-- 6. merge_guest_order: skip physical-inventory cap for non-standard offers
-- ============================================================================
CREATE OR REPLACE FUNCTION public.merge_guest_order(p_user_id uuid, p_session_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_guest_order RECORD;
    v_auth_order_id uuid;
    v_auth_discount uuid;
    v_item RECORD;
    v_offer_type public.offer_type;
BEGIN
    RAISE LOG 'merge_guest_order: user=%, sid_hash=%', p_user_id, md5(coalesce(p_session_id, ''));

    IF p_user_id IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required for merging';
    END IF;

    FOR v_guest_order IN
        SELECT id, discount_id, bag_type
        FROM public.orders
        WHERE sid = p_session_id AND status = 'bag'::public.order_status
        FOR UPDATE
    LOOP
        v_auth_order_id := ((public.get_or_create_bag(p_user_id, NULL, v_guest_order.bag_type)) ->> 'order_id')::uuid;

        IF v_auth_order_id = v_guest_order.id THEN
            CONTINUE;
        END IF;

        SELECT discount_id INTO v_auth_discount FROM public.orders WHERE id = v_auth_order_id;
        IF v_auth_discount IS NULL AND v_guest_order.discount_id IS NOT NULL THEN
            UPDATE public.orders SET discount_id = v_guest_order.discount_id WHERE id = v_auth_order_id;
        END IF;

        FOR v_item IN
            SELECT offer_id, quantity FROM public.order_items WHERE order_id = v_guest_order.id
        LOOP
            SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = v_item.offer_id;

            INSERT INTO public.order_items (order_id, offer_id, quantity)
            VALUES (v_auth_order_id, v_item.offer_id, v_item.quantity)
            ON CONFLICT (order_id, offer_id)
            DO UPDATE SET
                quantity = CASE
                    -- Standard offers cap at physical inventory; non-standard merge freely.
                    WHEN v_offer_type = 'standard'::public.offer_type THEN
                        LEAST(
                            public.order_items.quantity + EXCLUDED.quantity,
                            (SELECT quantity FROM public.offers WHERE id = EXCLUDED.offer_id)
                        )
                    ELSE public.order_items.quantity + EXCLUDED.quantity
                END,
                updated_at = now();
        END LOOP;

        DELETE FROM public.orders WHERE id = v_guest_order.id;
        RAISE LOG 'merge_guest_order: merged guest % (%) into %', v_guest_order.id, v_guest_order.bag_type, v_auth_order_id;
    END LOOP;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.merge_guest_order(uuid, text) TO anon, authenticated, service_role;
