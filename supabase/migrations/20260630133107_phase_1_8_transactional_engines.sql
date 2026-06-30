-- Create or replace storefront cart items composite view
DROP VIEW IF EXISTS public.vw_storefront_cart_items;
CREATE OR REPLACE VIEW public.vw_storefront_cart_items
WITH (security_invoker = true) AS
SELECT 
    ci.id AS cart_item_id,
    ci.cart_id,
    ci.quantity,
    ci.created_at AS added_at,
    ci.updated_at AS item_updated_at,
    g.*
FROM public.cart_items ci
LEFT JOIN public.vw_storefront_offer_grid g ON ci.offer_id = g.offer_id;

-- Grant select permission for public client-facing API
GRANT SELECT ON public.vw_storefront_cart_items TO authenticated, anon;

-- get_or_create_cart RPC function
CREATE OR REPLACE FUNCTION public.get_or_create_cart(
    p_user_id uuid DEFAULT NULL,
    p_session_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_cart_id uuid;
BEGIN
    -- Guard clause: both cannot be null
    IF p_user_id IS NULL AND p_session_id IS NULL THEN
        RAISE EXCEPTION 'Either p_user_id or p_session_id must be provided';
    END IF;

    IF p_user_id IS NOT NULL AND p_user_id IS DISTINCT FROM auth.uid() THEN 
        RAISE EXCEPTION 'Unauthorized cart access'; 
    END IF;

    IF p_user_id IS NOT NULL THEN
        -- Strictly fetch active cart for user
        SELECT id INTO v_cart_id
        FROM public.carts
        WHERE person_id = p_user_id AND status = 'active'::public.cart_status;
        
        IF v_cart_id IS NOT NULL THEN
            RETURN v_cart_id;
        END IF;

        -- Idempotently create active cart for user
        BEGIN
            INSERT INTO public.carts (person_id, status)
            VALUES (p_user_id, 'active'::public.cart_status)
            RETURNING id INTO v_cart_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_cart_id
            FROM public.carts
            WHERE person_id = p_user_id AND status = 'active'::public.cart_status;
        END;
    ELSE
        -- Strictly fetch active cart for session
        SELECT id INTO v_cart_id
        FROM public.carts
        WHERE sid = p_session_id AND status = 'active'::public.cart_status;
        
        IF v_cart_id IS NOT NULL THEN
            RETURN v_cart_id;
        END IF;

        -- Idempotently create active cart for session
        BEGIN
            INSERT INTO public.carts (sid, status)
            VALUES (p_session_id, 'active'::public.cart_status)
            RETURNING id INTO v_cart_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_cart_id
            FROM public.carts
            WHERE sid = p_session_id AND status = 'active'::public.cart_status;
        END;
    END IF;

    RETURN v_cart_id;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.get_or_create_cart(uuid, text) TO authenticated, anon;

-- merge_guest_cart RPC function
CREATE OR REPLACE FUNCTION public.merge_guest_cart(
    p_user_id uuid,
    p_session_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_guest_cart_id uuid;
    v_auth_cart_id uuid;
    v_item RECORD;
BEGIN
    -- Guard clause: both must be provided
    IF p_user_id IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required for merging';
    END IF;

    -- Verify session matches HTTP header (if in HTTP context)
    IF current_setting('request.headers', true) IS NOT NULL 
       AND p_session_id IS DISTINCT FROM (current_setting('request.headers', true)::json->>'x-pedie-sid') THEN
        RAISE EXCEPTION 'Unauthorized session merge';
    END IF;

    -- 1. Find guest cart
    SELECT id INTO v_guest_cart_id
    FROM public.carts
    WHERE sid = p_session_id AND status = 'active'::public.cart_status
    FOR UPDATE;

    -- 2. Find or create auth cart (passing NULL for guest session to prevent recursive checks)
    v_auth_cart_id := public.get_or_create_cart(p_user_id, NULL);

    -- If guest cart does not exist or already matches the auth cart, return auth cart ID
    IF v_guest_cart_id IS NULL OR v_guest_cart_id = v_auth_cart_id THEN
        RETURN v_auth_cart_id;
    END IF;

    -- 3. Consolidation of guest items into auth cart
    FOR v_item IN 
        SELECT offer_id, quantity 
        FROM public.cart_items 
        WHERE cart_id = v_guest_cart_id
    LOOP
        INSERT INTO public.cart_items (cart_id, offer_id, quantity)
        VALUES (v_auth_cart_id, v_item.offer_id, v_item.quantity)
        ON CONFLICT (cart_id, offer_id) 
        DO UPDATE SET 
            quantity = public.cart_items.quantity + EXCLUDED.quantity,
            updated_at = now();
    END LOOP;

    -- 4. Delete guest cart (associated items are deleted via cascading constraint)
    DELETE FROM public.carts WHERE id = v_guest_cart_id;

    RETURN v_auth_cart_id;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.merge_guest_cart(uuid, text) TO authenticated, anon;

-- get_order_receipt_json RPC function
CREATE OR REPLACE FUNCTION public.get_order_receipt_json(
    p_order_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_receipt json;
BEGIN
    SELECT json_build_object(
        'id', o.id,
        'order_number', o.order_number,
        'discount_code', o.discount_code,
        'discount_value', o.discount_value,
        'subtotal', o.subtotal,
        'shipping_cost', o.shipping_cost,
        'total_due', o.total_due,
        'status', o.status,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'customer', json_build_object(
            'id', p.id,
            'email', p.email,
            'first_name', p.first_name,
            'last_name', p.last_name,
            'phone', p.phone,
            'avatar_url', p.avatar_url
        ),
        'shipping_address', CASE WHEN sa.id IS NOT NULL THEN json_build_object(
            'recipient_name', sa.recipient_name,
            'recipient_phone', sa.recipient_phone,
            'alternative_phone', sa.alternative_phone,
            'county', sa.county,
            'city_or_town', sa.city_or_town,
            'estate_or_suburb', sa.estate_or_suburb,
            'road_or_street', sa.road_or_street,
            'building_name', sa.building_name,
            'house_or_office_number', sa.house_or_office_number,
            'landmark', sa.landmark
        ) ELSE NULL END,
        'items', COALESCE(
            (
                SELECT json_agg(
                    json_build_object(
                        'id', oi.id,
                        'order_quantity', oi.order_quantity,
                        'unit_price', oi.unit_price,
                        'total_price', oi.total_price,
                        'offer_id', oi.offer_id,
                        'product_name', pg.name,
                        'offer_images', off.images,
                        'sku', off.sku
                    )
                )
                FROM public.order_items oi
                LEFT JOIN public.offers off ON oi.offer_id = off.id
                LEFT JOIN public.products prod ON off.product_id = prod.id
                LEFT JOIN public.product_groups pg ON prod.product_group_id = pg.id
                WHERE oi.order_id = o.id
            ),
            '[]'::json
        )
    ) INTO v_receipt
    FROM public.orders o
    JOIN public.profiles p ON o.person_id = p.id
    LEFT JOIN public.postal_addresses sa ON o.shipping_address_id = sa.id
    WHERE o.id = p_order_id AND (o.person_id = auth.uid() OR public.is_admin());

    RETURN v_receipt;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.get_order_receipt_json(uuid) TO authenticated, anon;
