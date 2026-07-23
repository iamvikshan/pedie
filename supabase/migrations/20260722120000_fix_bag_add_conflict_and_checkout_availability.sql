-- Fix two bag bugs (unique-inventory model).
--
-- 1. add_to_bag: offers are one-of-one physical units, so re-adding the SAME
--    offer must NOT increment quantity (the old ON CONFLICT DO UPDATE made the
--    header counter climb per click while the bag showed one unit, and inflated
--    totals). ON CONFLICT now DO NOTHING — a second add of the same offer is a
--    no-op. A sibling add is a DIFFERENT offer_id, so it still inserts.
-- 2. checkout_bag availability guard: it required off.quantity > 0 for EVERY
--    offer, which wrongly rejected preorder/affiliate/offsite offers (legitimately
--    quantity 0) with "One or more items ... no longer available" — breaking
--    preorder checkout. Now only STANDARD offers need stock, matching
--    get_pdp_data's sellable predicate and the stock trigger's offer_type gate.
--
-- Both functions reproduced verbatim from their latest definitions
-- (add_to_bag: 20260721080000; checkout_bag: 20260721150000) with only the
-- two changes above.

CREATE OR REPLACE FUNCTION public.add_to_bag(
    p_order_id uuid,
    p_offer_id uuid,
    p_quantity integer DEFAULT 1,
    p_session_id text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_status public.order_status;
    v_bag_type public.bag_type;
    v_offer_type public.offer_type;
    v_required_bag public.bag_type;
BEGIN
    RAISE LOG 'add_to_bag: order=%, offer=%, qty=%', p_order_id, p_offer_id, p_quantity;

    IF p_quantity <= 0 THEN
        RAISE EXCEPTION 'Quantity must be positive' USING ERRCODE = 'check_violation';
    END IF;

    SELECT status, bag_type INTO v_status, v_bag_type
    FROM public.orders
    WHERE id = p_order_id AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    -- Resolve the offer's required bag. Only standard/preorder are baggable;
    -- affiliate/offsite offers are fulfilled off-platform and never enter a bag.
    SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = p_offer_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer not found';
    END IF;

    v_required_bag := CASE v_offer_type
        WHEN 'standard'::public.offer_type THEN 'standard'::public.bag_type
        WHEN 'preorder'::public.offer_type THEN 'preorder'::public.bag_type
        ELSE NULL
    END;

    IF v_required_bag IS NULL THEN
        RAISE EXCEPTION 'This offer is fulfilled off-platform and cannot be added to a bag';
    END IF;

    IF v_required_bag IS DISTINCT FROM v_bag_type THEN
        RAISE EXCEPTION 'Offer type % does not belong in a % bag', v_offer_type, v_bag_type
            USING ERRCODE = 'check_violation';
    END IF;

    INSERT INTO public.order_items (order_id, offer_id, quantity)
    VALUES (p_order_id, p_offer_id, p_quantity)
    ON CONFLICT (order_id, offer_id) DO NOTHING;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.add_to_bag(uuid, uuid, integer, text) TO anon, authenticated, service_role;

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
    v_rate numeric;
    v_gateway_currency text;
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

    IF EXISTS (
        SELECT 1 FROM public.order_items oi
        LEFT JOIN public.offers off ON oi.offer_id = off.id AND off.status = 'active'::public.offer_status AND (off.quantity > 0 OR off.offer_type <> 'standard'::public.offer_type)
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE EXCEPTION 'One or more items in your cart are no longer available';
    END IF;

    UPDATE public.order_items oi
    SET unit_price = off.price, updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    SELECT subtotal, discount_total, shipping_cost, amount_due_now, balance_due, kes_usd_rate, gateway_currency
    INTO v_sub, v_disc, v_ship, v_due, v_balance, v_rate, v_gateway_currency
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
        kes_usd_rate = v_rate,
        gateway_currency = v_gateway_currency,
        updated_at = now()
    WHERE id = p_order_id;

    RETURN p_order_id;
END;
$function$;
