-- Batch 3b: Move exchange rates and USD math to the database layer
-- 1. Insert KES to USD rate into store_config
INSERT INTO public.store_config (key, value, description)
VALUES ('kes_usd_rate', '130.00', 'Conversion rate from KES to USD (amount in KES per 1 USD)')
ON CONFLICT (key) DO NOTHING;

-- 2. Alter orders table to store exchange rate and generic Schema.org composition columns (avoiding suffixes/affixes)
ALTER TABLE public.orders ADD COLUMN kes_usd_rate numeric(12,2) DEFAULT 130.00;
ALTER TABLE public.orders ADD COLUMN gateway_currency text DEFAULT 'USD';
ALTER TABLE public.orders ADD COLUMN gateway_amount numeric(12,2) GENERATED ALWAYS AS (
    CASE
        WHEN gateway_currency = 'KES' THEN amount_due_now
        WHEN kes_usd_rate IS NULL OR kes_usd_rate = 0 THEN NULL
        ELSE ROUND(amount_due_now / kes_usd_rate, 2)
    END
) STORED;

-- 3. Recreate vw_bag_totals view to emit live and frozen gateway columns
DROP VIEW IF EXISTS public.vw_bag_totals CASCADE;

CREATE VIEW public.vw_bag_totals WITH (security_invoker = true) AS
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
),
live_totals AS (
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
            GREATEST(0, live.subtotal - COALESCE(LEAST(
                CASE
                    WHEN d.discount_type = 'percentage' THEN (live.subtotal * d.discount_value) / 100.0
                    WHEN d.discount_type = 'fixed' THEN d.discount_value
                    ELSE 0
                END, live.subtotal), 0))
        ) AS amount_due_now,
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
)
SELECT
    lt.order_id,
    lt.user_id,
    lt.sid,
    lt.bag_type,
    lt.subtotal,
    lt.shipping_cost,
    lt.discount_total,
    lt.amount_due_now,
    lt.balance_due,
    (SELECT COALESCE(NULLIF(value, ''), '130.00')::numeric FROM public.store_config WHERE key = 'kes_usd_rate') AS kes_usd_rate,
    'USD'::text AS gateway_currency,
    ROUND(lt.amount_due_now / (SELECT COALESCE(NULLIF(value, ''), '130.00')::numeric FROM public.store_config WHERE key = 'kes_usd_rate'), 2) AS gateway_amount
FROM live_totals lt

UNION ALL

SELECT
    o.id AS order_id,
    o.user_id,
    o.sid,
    o.bag_type,
    o.subtotal_amount AS subtotal,
    o.shipping_amount AS shipping_cost,
    o.discount_amount AS discount_total,
    o.amount_due_now,
    o.total_amount - o.amount_due_now AS balance_due,
    COALESCE(o.kes_usd_rate, 130.00) AS kes_usd_rate,
    o.gateway_currency,
    o.gateway_amount
FROM public.orders o
WHERE o.status = 'payment_due'::public.order_status;

GRANT SELECT ON public.vw_bag_totals TO authenticated, anon;

-- 4. Recreate checkout_bag() to freeze exchange rate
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
        LEFT JOIN public.offers off ON oi.offer_id = off.id AND off.status = 'active'::public.offer_status AND off.quantity > 0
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
