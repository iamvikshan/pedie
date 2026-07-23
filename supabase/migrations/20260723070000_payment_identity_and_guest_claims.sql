-- Unify guest and authenticated order ownership without treating contact email as identity.
--
-- A shopper may hold both a valid Supabase user session and the store_session cookie
-- that owns a guest order. Payment and account-claiming flows must accept either
-- credential independently. Claiming preserves the current guest bag/order id so an
-- in-progress checkout never loses its URL or entered contact and delivery details.

DROP FUNCTION IF EXISTS public.merge_guest_order(uuid, text);

CREATE OR REPLACE FUNCTION public.claim_guest_orders(
    p_user_id uuid,
    p_session_id text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_guest_order record;
    v_auth_bag_id uuid;
    v_auth_discount_id uuid;
    v_claimed integer := 0;
BEGIN
    IF p_user_id IS NULL OR p_session_id IS NULL OR btrim(p_session_id) = '' THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required';
    END IF;

    IF p_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE LOG 'claim_guest_orders denied: user=%, uid=%, sid_hash=%',
            p_user_id, auth.uid(), md5(p_session_id);
        RAISE EXCEPTION 'Unauthorized order claim';
    END IF;

    FOR v_guest_order IN
        SELECT id, status, bag_type, discount_id
        FROM public.orders
        WHERE sid = p_session_id
        ORDER BY created_at
        FOR UPDATE
    LOOP
        IF v_guest_order.status = 'bag'::public.order_status THEN
            SELECT id, discount_id
            INTO v_auth_bag_id, v_auth_discount_id
            FROM public.orders
            WHERE user_id = p_user_id
              AND status = 'bag'::public.order_status
              AND bag_type = v_guest_order.bag_type
              AND id <> v_guest_order.id
            FOR UPDATE;

            IF v_auth_bag_id IS NOT NULL THEN
                INSERT INTO public.order_items (order_id, offer_id, quantity)
                SELECT v_guest_order.id, offer_id, quantity
                FROM public.order_items
                WHERE order_id = v_auth_bag_id
                ON CONFLICT (order_id, offer_id) DO NOTHING;

                IF v_guest_order.discount_id IS NULL AND v_auth_discount_id IS NOT NULL THEN
                    UPDATE public.orders
                    SET discount_id = v_auth_discount_id,
                        updated_at = now()
                    WHERE id = v_guest_order.id;
                END IF;

                DELETE FROM public.orders WHERE id = v_auth_bag_id;
            END IF;
        END IF;

        UPDATE public.orders
        SET user_id = p_user_id,
            sid = NULL,
            updated_at = now()
        WHERE id = v_guest_order.id;

        v_claimed := v_claimed + 1;
        v_auth_bag_id := NULL;
        v_auth_discount_id := NULL;
    END LOOP;

    RAISE LOG 'claim_guest_orders completed: user=%, sid_hash=%, claimed=%',
        p_user_id, md5(p_session_id), v_claimed;

    RETURN v_claimed;
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_guest_orders(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_guest_orders(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.email_has_account(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM auth.users
        WHERE lower(email) = lower(btrim(p_email))
    );
$function$;

REVOKE ALL ON FUNCTION public.email_has_account(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.email_has_account(text) TO service_role;

DROP FUNCTION IF EXISTS public.get_order_receipt_json(uuid);

CREATE OR REPLACE FUNCTION public.get_order_receipt_json(
    p_order_id uuid,
    p_session_id text DEFAULT NULL::text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_receipt json;
BEGIN
    RAISE LOG 'get_order_receipt_json: order=%, uid=%, sid_hash=%',
        p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));

    SELECT json_build_object(
        'id', o.id,
        'order_number', o.order_number,
        'discount_code', o.discount_code,
        'discount_value', o.discount_amount,
        'subtotal', o.subtotal_amount,
        'shipping_cost', o.shipping_amount,
        'total_due', o.total_amount,
        'status', o.status,
        'payment_method', o.payment_method,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'customer', CASE
            WHEN p.id IS NOT NULL THEN json_build_object(
                'id', p.id,
                'email', p.email,
                'first_name', p.first_name,
                'last_name', p.last_name,
                'phone', p.phone,
                'avatar_url', p.avatar_url
            )
            ELSE json_build_object(
                'id', NULL,
                'email', o.contact_email,
                'first_name', COALESCE(
                    o.shipping_address->>'recipientName',
                    o.shipping_address->>'recipient_name',
                    ''
                ),
                'last_name', '',
                'phone', o.contact_phone,
                'avatar_url', NULL
            )
        END,
        'shipping_address', o.shipping_address,
        'billing_address', o.billing_address,
        'items', COALESCE(
            (
                SELECT json_agg(
                    json_build_object(
                        'id', oi.id,
                        'order_quantity', oi.quantity,
                        'unit_price', oi.unit_price,
                        'total_price', oi.total_price,
                        'offer_id', oi.offer_id,
                        'product_name', product.name,
                        'offer_images', offer.images,
                        'sku', offer.sku
                    )
                )
                FROM public.order_items AS oi
                LEFT JOIN public.offers AS offer ON oi.offer_id = offer.id
                LEFT JOIN public.product_variants AS variant ON offer.variant_id = variant.id
                LEFT JOIN public.products AS product ON variant.product_id = product.id
                WHERE oi.order_id = o.id
            ),
            '[]'::json
        )
    )
    INTO v_receipt
    FROM public.orders AS o
    LEFT JOIN public.profiles AS p ON o.user_id = p.id
    WHERE o.id = p_order_id
      AND (
          (auth.uid() IS NOT NULL AND o.user_id = auth.uid())
          OR (p_session_id IS NOT NULL AND o.sid = p_session_id)
          OR public.is_admin()
      );

    IF NOT FOUND THEN
        RAISE LOG 'get_order_receipt_json denied: order=%, uid=%, sid_hash=%',
            p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    RETURN v_receipt;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_order_receipt_json(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_receipt_json(uuid, text) TO anon, authenticated, service_role;
