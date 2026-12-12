-- Add explicit custom SQLSTATE codes to checkout_bag so API callers can
-- classify domain rejections without brittle P0001 message matching.
-- Pre-dates 20261204171652_payment_hardening.sql; those ERRCODEs are also
-- carried forward when checkout_bag is redefined upstack in #455.

CREATE OR REPLACE FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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
        RAISE EXCEPTION 'Order not found or access denied'
            USING ERRCODE = 'P0404';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=not_a_bag, status=%', p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag'
            USING ERRCODE = 'P0409';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = p_order_id) THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=empty_order_items', p_order_id;
        RAISE EXCEPTION 'Cannot checkout an empty order'
            USING ERRCODE = 'P0400';
    END IF;

    PERFORM off.id FROM public.offers off
    WHERE off.id IN (SELECT offer_id FROM public.order_items WHERE order_id = p_order_id)
    ORDER BY off.id
    FOR UPDATE OF off;

    IF EXISTS (
        SELECT 1 FROM public.order_items oi
        LEFT JOIN public.offers off ON oi.offer_id = off.id AND off.status = 'active'::public.offer_status AND (off.quantity > 0 OR off.offer_type <> 'standard'::public.offer_type)
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=items_unavailable', p_order_id;
        RAISE EXCEPTION 'One or more items in your cart are no longer available'
            USING ERRCODE = 'P0409';
    END IF;

    UPDATE public.order_items oi
    SET unit_price = off.sale_price, updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    SELECT subtotal, discount_total, shipping_cost, amount_due_now, balance_due, kes_usd_rate, gateway_currency
    INTO v_sub, v_disc, v_ship, v_due, v_balance, v_rate, v_gateway_currency
    FROM public.vw_bag_totals
    WHERE order_id = p_order_id;

    IF v_sub = 0 THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=zero_subtotal', p_order_id;
        RAISE EXCEPTION 'Cannot checkout an empty order'
            USING ERRCODE = 'P0400';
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
$$;
