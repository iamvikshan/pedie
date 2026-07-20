-- 20260720094500_fix_payment_recovery_badge_session_logs.sql
-- Forward migration (post-alpha.0). Replaces in-place edits to 07_views.sql / 08_rpcs.sql.
-- 1) payment-recovery: vw_storefront_bag_items + vw_bag_totals include payment_due orders
-- 2) discount badge: "10% OFF" not "10.00% OFF" (vw_storefront_plp + get_pdp_data)
-- 3) security: guest session id redacted to md5 in 6 rpc RAISE LOG statements
-- Objects re-created idempotently via CREATE OR REPLACE.

-- view: vw_storefront_plp (CREATE OR REPLACE — no DROP, to preserve dependents e.g. vw_homepage_collections)
CREATE OR REPLACE VIEW public.vw_storefront_plp WITH (security_invoker = true) AS
SELECT p.id AS product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    ARRAY[COALESCE(NULLIF(p.image, ''::text), min(NULLIF(pv.images[1], ''::text)), 'products/generic/default.webp'::text)] AS product_images,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.name AS category_name,
    c.slug AS category_slug,
    min(o.price) AS price_min,
    max(o.price) AS price_max,
    count(DISTINCT o.id) AS offer_count,
    ARRAY( SELECT DISTINCT o2.condition::text AS condition
           FROM product_variants pv2
             JOIN offers o2 ON o2.product_id = pv2.id
          WHERE pv2.product_id = p.id AND o2.status = 'active'::offer_status AND o2.quantity > 0
          ORDER BY (o2.condition::text)) AS conditions,
    ARRAY[COALESCE(NULLIF(p.image, ''::text), min(NULLIF(pv.images[1], ''::text)), 'products/generic/default.webp'::text)] AS gallery,
    min(o.price) AS representative_price,
    ( SELECT
                CASE
                    WHEN d.discount_type = 'percentage'::text THEN TRIM(TRAILING '.'::text FROM TRIM(TRAILING '0'::text FROM d.discount_value::text)) || '% OFF'::text
                    WHEN d.discount_type = 'fixed'::text THEN 'SAVE KES '::text || d.discount_value::integer::text
                    ELSE 'DEAL'::text
                END AS "case"
           FROM product_variants pv_badge
             JOIN offers o_badge ON o_badge.product_id = pv_badge.id
             JOIN offer_discounts od ON od.offer_id = o_badge.id
             JOIN discounts d ON od.discount_id = d.id
          WHERE pv_badge.product_id = p.id AND o_badge.status = 'active'::offer_status AND o_badge.quantity > 0 AND d.is_active = true AND d.valid_from <= now() AND (d.valid_through IS NULL OR d.valid_through >= now())
          ORDER BY (
                CASE
                    WHEN d.discount_type = 'percentage'::text THEN d.discount_value
                    ELSE 0::numeric
                END) DESC
         LIMIT 1) AS discount_badge,
    COALESCE(bool_or(o.quantity > 0), false) AS in_stock
   FROM products p
     JOIN product_variants pv ON pv.product_id = p.id
     JOIN offers o ON o.product_id = pv.id
     LEFT JOIN brands b ON p.brand_id = b.id
     LEFT JOIN product_categories pc ON p.id = pc.product_id AND pc.is_primary = true
     LEFT JOIN categories c ON pc.category_id = c.id
  WHERE p.is_active = true AND pv.is_active = true AND (b.id IS NULL OR b.is_active = true) AND o.status = 'active'::offer_status AND o.quantity > 0
  GROUP BY p.id, p.name, p.slug, b.name, b.slug, c.name, c.slug;
GRANT SELECT ON public.vw_storefront_plp TO authenticated, anon;

-- view: vw_storefront_bag_items (CREATE OR REPLACE — no DROP, to preserve dependents e.g. vw_homepage_collections)
CREATE OR REPLACE VIEW public.vw_storefront_bag_items WITH (security_invoker = true) AS
SELECT oi.id AS order_item_id,
    oi.order_id,
    oi.quantity,
    oi.created_at AS added_at,
    oi.updated_at AS item_updated_at,
    off.id AS offer_id,
    off.sku,
    pv.id AS product_variant_id,
    pv.name AS product_variant_name,
    pv.slug AS product_variant_slug,
    off.condition,
    pv.storage,
    pv.color,
    p.id AS product_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    p.slug AS product_slug,
    c.name AS category_name,
    c.slug AS category_slug,
    COALESCE(NULLIF(off.images, '{}'::text[]), ARRAY[COALESCE(NULLIF(pv.images[1], ''::text), 'products/generic/default.webp'::text)]) AS offer_images,
    off.msrp,
    off.list_price,
    off.price,
    off.offer_type,
    off.source_url
   FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     JOIN offers off ON oi.offer_id = off.id
     JOIN product_variants pv ON off.product_id = pv.id
     JOIN products p ON pv.product_id = p.id
     LEFT JOIN brands b ON p.brand_id = b.id
     LEFT JOIN product_categories pc ON p.id = pc.product_id AND pc.is_primary = true
     LEFT JOIN categories c ON pc.category_id = c.id
  WHERE o.status = ANY (ARRAY['bag'::order_status, 'payment_due'::order_status]);
GRANT SELECT ON public.vw_storefront_bag_items TO authenticated, anon;

-- view: vw_bag_totals (CREATE OR REPLACE — no DROP, to preserve dependents e.g. vw_homepage_collections)
CREATE OR REPLACE VIEW public.vw_bag_totals WITH (security_invoker = true) AS
WITH base_totals AS (
         SELECT o.id AS order_id,
            o.user_id,
            o.sid,
            o.discount_id,
            COALESCE(sum(oi.quantity::numeric * off.price), 0::numeric) AS subtotal,
            0 AS deposit_amount,
            0 AS shipping_cost
           FROM orders o
             LEFT JOIN order_items oi ON o.id = oi.order_id
             LEFT JOIN offers off ON oi.offer_id = off.id
          WHERE o.status = ANY (ARRAY['bag'::order_status, 'payment_due'::order_status])
          GROUP BY o.id, o.user_id, o.sid, o.discount_id
        )
 SELECT bt.order_id,
    bt.user_id,
    bt.sid,
    bt.subtotal,
    bt.deposit_amount,
    bt.shipping_cost,
    COALESCE(LEAST(
        CASE
            WHEN d.discount_type = 'percentage'::text THEN bt.subtotal * d.discount_value / 100.0
            WHEN d.discount_type = 'fixed'::text THEN d.discount_value
            ELSE 0::numeric
        END, bt.subtotal), 0::numeric) AS discount_total,
    GREATEST(0::numeric, bt.subtotal - COALESCE(LEAST(
        CASE
            WHEN d.discount_type = 'percentage'::text THEN bt.subtotal * d.discount_value / 100.0
            WHEN d.discount_type = 'fixed'::text THEN d.discount_value
            ELSE 0::numeric
        END, bt.subtotal), 0::numeric) - bt.deposit_amount::numeric) AS balance_due
   FROM base_totals bt
     LEFT JOIN discounts d ON bt.discount_id = d.id;
GRANT SELECT ON public.vw_bag_totals TO authenticated, anon;

-- function: get_pdp_data(p_slug text)
CREATE OR REPLACE FUNCTION public.get_pdp_data(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    SELECT jsonb_build_object(
        'product_id', p.id,
        'product_name', p.name,
        'product_slug', p.slug,
        'description', p.description,
        'image', p.image,
        'brand', jsonb_build_object('name', b.name, 'slug', b.slug),
        'category', jsonb_build_object('name', c.name, 'slug', c.slug),
        'seo', jsonb_build_object(
            'title', (SELECT pv.seo_title FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true LIMIT 1),
            'description', (SELECT pv.seo_description FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true LIMIT 1)
        ),
        'reviews', jsonb_build_object(
            'average_rating', rs.average_rating,
            'total_reviews', rs.total_reviews
        ),
        'variants', COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'product_id', pv.id,
                        'storage', pv.storage,
                        'color', pv.color,
                        'color_hex', cd.hex_code,
                        'color_is_light', cd.is_light,
                        'image', COALESCE(
                            NULLIF(pv.images[1], ''),
                            p.image,
                            'products/generic/default.webp'
                        ),
                        'slug', pv.slug,
                        'offers', COALESCE(
                            (
                                SELECT jsonb_agg(
                                    jsonb_build_object(
                                        'offer_id', o.id,
                                        'sku', o.sku,
                                        'condition', o.condition,
                                        'battery_health', o.battery_health,
                                        'list_price', o.list_price,
                                        'price', o.price,
                                        'msrp', o.msrp,
                                        'inventory_level', o.quantity,
                                        'images', COALESCE(
                                            NULLIF(o.images, '{}'::text[]),
                                            ARRAY[p.image]::text[],
                                            ARRAY['products/generic/default.webp']::text[]
                                        ),
                                        'metadata', o.metadata,
                                        'includes', o.includes,
                                        'offer_type', o.offer_type,
                                        'source_url', o.source_url,
                                        'discount_badge', (
                                            SELECT CASE
                                                WHEN d.discount_type = 'percentage' THEN trim(trailing '.' from trim(trailing '0' from d.discount_value::text)) || '% OFF'
                                                WHEN d.discount_type = 'fixed' THEN 'SAVE KES ' || d.discount_value::integer::text
                                                ELSE 'DEAL'
                                            END
                                            FROM public.offer_discounts od
                                            JOIN public.discounts d ON od.discount_id = d.id
                                            WHERE od.offer_id = o.id
                                              AND d.is_active = true
                                              AND d.valid_from <= now()
                                              AND (d.valid_through IS NULL OR d.valid_through >= now())
                                            ORDER BY CASE WHEN d.discount_type = 'percentage' THEN d.discount_value ELSE 0 END DESC
                                            LIMIT 1
                                        )
                                    ) ORDER BY o.price ASC
                                )
                                FROM public.offers o
                                WHERE o.product_id = pv.id
                                  AND o.status = 'active'::public.offer_status
                                  AND o.quantity > 0
                            ),
                            '[]'::jsonb
                        )
                    ) ORDER BY pv.storage, pv.color
                )
                FROM public.product_variants pv
                LEFT JOIN public.color_dictionary cd ON pv.color = cd.name
                WHERE pv.product_id = p.id AND pv.is_active = true
            ),
            '[]'::jsonb
        )
    ) INTO v_result
    FROM public.products p
    JOIN public.brands b ON p.brand_id = b.id
    LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = true
    LEFT JOIN public.categories c ON pc.category_id = c.id
    LEFT JOIN public.vw_product_reviews_stats rs ON p.id = rs.product_id
    WHERE (p.slug = p_slug OR p.id = (SELECT product_id FROM public.product_variants WHERE slug = p_slug LIMIT 1))
      AND p.is_active = true
      AND b.is_active = true;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Product not found: %', p_slug
            USING ERRCODE = 'no_data_found';
    END IF;

    RETURN v_result;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_pdp_data(p_slug text) TO anon, authenticated, service_role;

-- function: get_or_create_bag(p_user_id uuid, p_session_id text)
CREATE OR REPLACE FUNCTION public.get_or_create_bag(p_user_id uuid DEFAULT NULL::uuid, p_session_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_order_id uuid;
    v_order_status public.order_status;
    v_is_new boolean := false;
BEGIN
    RAISE LOG 'get_or_create_bag: user=%, sid_hash=%', p_user_id, md5(coalesce(p_session_id, ''));

    IF p_user_id IS NULL AND p_session_id IS NULL THEN
        RAISE LOG 'get_or_create_bag: DENIED. Neither user nor session provided';
        RAISE EXCEPTION 'Either p_user_id or p_session_id must be provided';
    END IF;

    IF p_user_id IS NOT NULL AND p_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE LOG 'get_or_create_bag: DENIED. uid mismatch: % vs %', p_user_id, auth.uid();
        RAISE EXCEPTION 'Unauthorized order access';
    END IF;

    -- PRIORITY 1: Check for payment_due order (stock is held,
    -- user needs to complete or cancel payment)
    IF p_user_id IS NOT NULL THEN
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id
          AND status = 'payment_due'::public.order_status
        ORDER BY created_at DESC
        LIMIT 1;
    ELSE
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id
          AND status = 'payment_due'::public.order_status
        ORDER BY created_at DESC
        LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        RETURN jsonb_build_object(
            'order_id', v_order_id,
            'status', v_order_status::text,
            'is_new', false
        );
    END IF;

    -- PRIORITY 2: Check for bag order
    IF p_user_id IS NOT NULL THEN
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id
          AND status = 'bag'::public.order_status
        LIMIT 1;
    ELSE
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id
          AND status = 'bag'::public.order_status
        LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        RAISE LOG 'get_or_create_bag: found existing bag=%', v_order_id;
        RETURN jsonb_build_object(
            'order_id', v_order_id,
            'status', v_order_status::text,
            'is_new', false
        );
    END IF;

    -- PRIORITY 3: Create new bag
    IF p_user_id IS NOT NULL THEN
        BEGIN
            INSERT INTO public.orders (user_id, status)
            VALUES (p_user_id, 'bag'::public.order_status)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id
            FROM public.orders
            WHERE user_id = p_user_id
              AND status = 'bag'::public.order_status;
        END;
    ELSE
        BEGIN
            INSERT INTO public.orders (sid, status)
            VALUES (p_session_id, 'bag'::public.order_status)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id
            FROM public.orders
            WHERE sid = p_session_id
              AND status = 'bag'::public.order_status;
        END;
    END IF;

    v_is_new := true;
    RAISE LOG 'get_or_create_bag: created new bag=%', v_order_id;

    RETURN jsonb_build_object(
        'order_id', v_order_id,
        'status', 'bag',
        'is_new', v_is_new
    );
END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_or_create_bag(p_user_id uuid, p_session_id text) TO anon, authenticated, service_role;

-- function: merge_guest_order(p_user_id uuid, p_session_id text)
CREATE OR REPLACE FUNCTION public.merge_guest_order(p_user_id uuid, p_session_id text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_guest_order_id uuid;
    v_auth_order_id uuid;
    v_item RECORD;
    v_guest_discount uuid;
    v_auth_discount uuid;
BEGIN
    RAISE LOG 'merge_guest_order: user=%, sid_hash=%', p_user_id, md5(coalesce(p_session_id, ''));

    IF p_user_id IS NULL OR p_session_id IS NULL THEN
        RAISE LOG 'merge_guest_order: DENIED. Missing user or session';
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required for merging';
    END IF;

    -- Fetch guest order ID
    SELECT id, discount_id INTO v_guest_order_id, v_guest_discount
    FROM public.orders
    WHERE sid = p_session_id AND status = 'bag'::public.order_status
    FOR UPDATE;

    -- Fetch or create authenticated bag
    v_auth_order_id := ((public.get_or_create_bag(p_user_id, NULL)) ->> 'order_id')::uuid;

    -- If guest order doesn't exist, or is same as authenticated order, return auth order
    IF v_guest_order_id IS NULL OR v_guest_order_id = v_auth_order_id THEN
        RAISE LOG 'merge_guest_order: no-op. No guest order to merge';
        RETURN v_auth_order_id;
    END IF;

    -- Fetch auth discount
    SELECT discount_id INTO v_auth_discount
    FROM public.orders
    WHERE id = v_auth_order_id;

    -- Copy discount_id if auth doesn't have one but guest does
    IF v_auth_discount IS NULL AND v_guest_discount IS NOT NULL THEN
        UPDATE public.orders
        SET discount_id = v_guest_discount
        WHERE id = v_auth_order_id;
    END IF;

    -- Transfer items from guest order to authenticated order
    FOR v_item IN 
        SELECT offer_id, quantity 
        FROM public.order_items 
        WHERE order_id = v_guest_order_id
    LOOP
        INSERT INTO public.order_items (order_id, offer_id, quantity)
        VALUES (v_auth_order_id, v_item.offer_id, v_item.quantity)
        ON CONFLICT (order_id, offer_id) 
        DO UPDATE SET 
            quantity = LEAST(
                public.order_items.quantity + EXCLUDED.quantity, 
                (SELECT quantity FROM public.offers WHERE id = EXCLUDED.offer_id)
            ),
            updated_at = now();
    END LOOP;

    -- Delete the guest order
    DELETE FROM public.orders WHERE id = v_guest_order_id;
    RAISE LOG 'merge_guest_order: merged guest order % into %', v_guest_order_id, v_auth_order_id;

    RETURN v_auth_order_id;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.merge_guest_order(p_user_id uuid, p_session_id text) TO anon, authenticated, service_role;

-- function: add_to_bag(p_order_id uuid, p_offer_id uuid, p_quantity integer, p_session_id text)
CREATE OR REPLACE FUNCTION public.add_to_bag(p_order_id uuid, p_offer_id uuid, p_quantity integer DEFAULT 1, p_session_id text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_status public.order_status;
BEGIN
    RAISE LOG 'add_to_bag: order=%, offer=%, qty=%, uid=%, sid_hash=%',
        p_order_id, p_offer_id, p_quantity, auth.uid(), md5(coalesce(p_session_id, ''));

    IF p_quantity <= 0 THEN
        RAISE LOG 'add_to_bag: DENIED. Invalid quantity=%', p_quantity;
        RAISE EXCEPTION 'Quantity must be positive' USING ERRCODE = 'check_violation';
    END IF;

    -- Verify the bag order is accessible by caller (owner or guest session)
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'add_to_bag: DENIED. No matching order=% with uid=% or sid_hash=%',
            p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'add_to_bag: DENIED. Order=% has status=%, expected bag',
            p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    INSERT INTO public.order_items (order_id, offer_id, quantity)
    VALUES (p_order_id, p_offer_id, p_quantity)
    ON CONFLICT (order_id, offer_id)
    DO UPDATE SET quantity = public.order_items.quantity + EXCLUDED.quantity;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.add_to_bag(p_order_id uuid, p_offer_id uuid, p_quantity integer, p_session_id text) TO anon, authenticated, service_role;

-- function: apply_bag_coupon(p_order_id uuid, p_code text, p_session_id text)
CREATE OR REPLACE FUNCTION public.apply_bag_coupon(p_order_id uuid, p_code text, p_session_id text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_discount_id uuid;
    v_is_active boolean;
    v_valid_from timestamp with time zone;
    v_valid_through timestamp with time zone;
    v_current_uses integer;
    v_max_uses integer;
    v_min_value numeric;
    v_subtotal numeric;
    v_status public.order_status;
BEGIN
    RAISE LOG 'apply_bag_coupon: order=%, code=%, uid=%, sid_hash=%',
        p_order_id, p_code, auth.uid(), md5(coalesce(p_session_id, ''));

    -- Verify bag order is accessible by caller (owner or guest session)
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR (user_id IS NULL AND sid = p_session_id))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Order not found or access denied for order=%', p_order_id;
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Order=% has status=%, expected bag', p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    IF p_code IS NULL OR trim(p_code) = '' THEN
        UPDATE public.orders
        SET discount_id = NULL,
            discount_code = NULL,
            updated_at = now()
        WHERE id = p_order_id;
        RETURN;
    END IF;

    -- Look up the discount
    SELECT id, is_active, valid_from, valid_through, current_uses, max_uses, minimum_order_value
    INTO v_discount_id, v_is_active, v_valid_from, v_valid_through, v_current_uses, v_max_uses, v_min_value
    FROM public.discounts
    WHERE lower(discount_code) = lower(trim(p_code));

    IF NOT FOUND THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Invalid code=%', p_code;
        RAISE EXCEPTION 'Invalid promo code';
    END IF;

    IF NOT v_is_active THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% is inactive', p_code;
        RAISE EXCEPTION 'Promo code is inactive';
    END IF;

    IF v_valid_from > now() THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% not active yet (starts %)', p_code, v_valid_from;
        RAISE EXCEPTION 'Promo code is not active yet';
    END IF;

    IF v_valid_through IS NOT NULL AND v_valid_through < now() THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% expired at %', p_code, v_valid_through;
        RAISE EXCEPTION 'Promo code has expired';
    END IF;

    IF v_max_uses IS NOT NULL AND v_current_uses >= v_max_uses THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% usage limit reached (%)', p_code, v_max_uses;
        RAISE EXCEPTION 'Promo code usage limit reached';
    END IF;

    -- Calculate the order subtotal using the order items and offer price
    SELECT COALESCE(SUM(oi.quantity * off.price), 0) INTO v_subtotal
    FROM public.order_items oi
    JOIN public.offers off ON oi.offer_id = off.id
    WHERE oi.order_id = p_order_id;

    IF v_subtotal < v_min_value THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Subtotal=% below minimum=% for code=%',
            v_subtotal, v_min_value, p_code;
        RAISE EXCEPTION 'Order value does not meet the minimum requirement of %', v_min_value;
    END IF;

    -- Associate with the order
    UPDATE public.orders
    SET discount_id = v_discount_id,
        discount_code = (SELECT discount_code FROM public.discounts WHERE id = v_discount_id),
        updated_at = now()
    WHERE id = p_order_id;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.apply_bag_coupon(p_order_id uuid, p_code text, p_session_id text) TO anon, authenticated, service_role;

-- function: checkout_bag(p_order_id uuid, p_session_id text)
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
    v_dep numeric;
    v_order_number text;
BEGIN
    RAISE LOG 'checkout_bag: order=%, uid=%, sid_hash=%', p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));

    -- Verify order exists, is accessible by caller, and status is bag
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'checkout_bag: DENIED. Order not found or access denied for order=%', p_order_id;
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'checkout_bag: DENIED. Order=% has status=%, expected bag', p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    -- Ensure there are items in the order
    IF NOT EXISTS (
        SELECT 1 
        FROM public.order_items 
        WHERE order_id = p_order_id
    ) THEN
        RAISE LOG 'checkout_bag: DENIED. Empty order=%', p_order_id;
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    -- Lock the associated offers rows for the order items to prevent concurrent stock changes
    PERFORM id, quantity
    FROM public.offers
    WHERE id IN (SELECT offer_id FROM public.order_items WHERE order_id = p_order_id)
    FOR UPDATE;

    -- Check that every item exists and is active/in-stock
    IF EXISTS (
        SELECT 1
        FROM public.order_items oi
        LEFT JOIN public.offers off ON oi.offer_id = off.id AND off.status = 'active'::public.offer_status AND off.quantity > 0
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE LOG 'checkout_bag: DENIED. One or more items in order=% unavailable', p_order_id;
        RAISE EXCEPTION 'One or more items in your cart are no longer available';
    END IF;

    -- Freeze prices: Set unit_price of order_items to current offer price
    UPDATE public.order_items oi
    SET unit_price = off.price,
        updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    -- Fetch exact math from view:
    SELECT subtotal, discount_total, shipping_cost, deposit_amount 
    INTO v_sub, v_disc, v_ship, v_dep
    FROM public.vw_bag_totals
    WHERE order_id = p_order_id;

    IF v_sub = 0 THEN
        RAISE LOG 'checkout_bag: DENIED. Empty order=% (zero subtotal)', p_order_id;
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    -- Generate order number if not already present
    SELECT order_number INTO v_order_number FROM public.orders WHERE id = p_order_id;
    IF v_order_number IS NULL OR trim(v_order_number) = '' THEN
        v_order_number := to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));
    END IF;

    -- Flip state and store frozen totals
    UPDATE public.orders
    SET status = 'payment_due'::public.order_status,
        order_number = v_order_number,
        subtotal_amount = v_sub,
        discount_amount = v_disc,
        shipping_amount = v_ship,
        deposit_amount = v_dep,
        total_amount = (v_sub - v_disc + v_ship),
        updated_at = now()
    WHERE id = p_order_id;

    RAISE LOG 'checkout_bag: success. order=% transitioned to payment_due', p_order_id;
    RETURN p_order_id;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.checkout_bag(p_order_id uuid, p_session_id text) TO anon, authenticated, service_role;

