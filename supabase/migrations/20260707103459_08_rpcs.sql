-- 1. Recursive Category Tree RPC
DROP FUNCTION IF EXISTS public.get_category_tree(uuid, int);
CREATE OR REPLACE FUNCTION public.get_category_tree(p_parent_id uuid DEFAULT NULL, p_depth int DEFAULT 1)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = 'public'
AS $$
DECLARE
    v_result jsonb;
BEGIN
    IF p_depth > 10 THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', c.id,
            'parent_id', c.parent_id,
            'name', c.name,
            'slug', c.slug,
            'image', c.image,
            'sort_order', c.sort_order,
            'children', public.get_category_tree(c.id, p_depth + 1)
        ) ORDER BY c.sort_order ASC
    ), '[]'::jsonb)
    INTO v_result
    FROM public.categories c
    WHERE c.is_active = true
      AND (
          (p_parent_id IS NULL AND c.parent_id IS NULL)
          OR 
          (c.parent_id = p_parent_id)
      );
    
    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_category_tree(uuid, int) TO authenticated, anon;

-- 2. Storefront Filtered Products Search RPC
CREATE OR REPLACE FUNCTION public.get_filtered_products(
    p_category_slug text DEFAULT NULL,
    p_filter_categories text[] DEFAULT NULL,
    p_filter_brands text[] DEFAULT NULL,
    p_filter_colors text[] DEFAULT NULL,
    p_conditions text[] DEFAULT NULL,
    p_storage text[] DEFAULT NULL,
    p_attributes jsonb DEFAULT NULL,
    p_price_min numeric DEFAULT NULL,
    p_price_max numeric DEFAULT NULL,
    p_has_discount boolean DEFAULT NULL,
    p_sort text DEFAULT 'newest',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0,
    p_search_query text DEFAULT NULL
)
RETURNS TABLE (
    product_id uuid,
    product_name text,
    product_slug text,
    product_images text[],
    brand_name text,
    brand_slug text,
    category_name text,
    category_slug text,
    price_min numeric,
    price_max numeric,
    offer_count bigint,
    conditions text[],
    gallery text[],
    representative_price numeric,
    discount_badge text,
    in_stock boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    IF p_conditions = '{}'::text[] THEN p_conditions := NULL; END IF;
    IF p_storage = '{}'::text[] THEN p_storage := NULL; END IF;
    IF p_filter_colors = '{}'::text[] THEN p_filter_colors := NULL; END IF;
    IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
    IF p_filter_brands = '{}'::text[] THEN p_filter_brands := NULL; END IF;

    IF p_attributes IS NOT NULL AND jsonb_typeof(p_attributes) != 'object' THEN 
        RAISE EXCEPTION 'p_attributes must be a JSON object'; 
    END IF;

    p_limit := LEAST(GREATEST(p_limit, 1), 100);
    p_offset := GREATEST(p_offset, 0);

    RETURN QUERY
    SELECT
        plp.product_id,
        plp.product_name,
        plp.product_slug,
        plp.product_images,
        plp.brand_name,
        plp.brand_slug,
        plp.category_name,
        plp.category_slug,
        plp.price_min,
        plp.price_max,
        plp.offer_count,
        plp.conditions,
        plp.gallery,
        plp.representative_price,
        plp.discount_badge,
        plp.in_stock
    FROM public.vw_storefront_plp plp
    WHERE
      (p_price_min IS NULL OR plp.price_max >= p_price_min)
      AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
      AND (
          p_search_query IS NULL
          OR plp.product_id IN (
              SELECT id FROM public.products 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          )
      )
      AND (
          p_conditions IS NULL
          OR plp.conditions && p_conditions
      )
      AND (
          p_storage IS NULL
          OR EXISTS (
              SELECT 1 FROM public.product_variants pv
              WHERE pv.product_id = plp.product_id
                AND pv.storage = ANY(p_storage)
          )
      )
      AND (
          p_filter_colors IS NULL
          OR EXISTS (
              SELECT 1
              FROM public.product_variants pv
              JOIN public.color_dictionary cd ON pv.color = cd.name
              WHERE pv.product_id = plp.product_id
                AND cd.family = ANY(p_filter_colors)
          )
      )
      AND (
          p_category_slug IS NULL
          OR plp.category_slug = p_category_slug
      )
      AND (
          p_filter_categories IS NULL
          OR plp.category_slug = ANY(p_filter_categories)
      )
      AND (
          p_filter_brands IS NULL
          OR plp.brand_slug = ANY(p_filter_brands)
      )
      AND (
          p_has_discount IS NULL
          OR (p_has_discount = true AND plp.discount_badge IS NOT NULL)
          OR (p_has_discount = false AND plp.discount_badge IS NULL)
      )
      AND (
          p_attributes IS NULL
          OR p_attributes = '{}'::jsonb
          OR NOT EXISTS (
              SELECT 1
              FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1
              FROM jsonb_array_elements_text(kv.value) val
              JOIN public.product_attribute_values pav
                ON pav.product_id IN (SELECT pr.id FROM public.product_variants pr WHERE pr.product_id = plp.product_id)
                   AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao
                    ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = val
              )
          )
      )
    ORDER BY
        CASE WHEN p_sort = 'price-asc'  THEN plp.representative_price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN plp.representative_price END DESC,
        CASE WHEN p_sort = 'newest'     THEN plp.product_id      END DESC,
        plp.product_id DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_filtered_products(
    text, text[], text[], text[], text[], text[], jsonb, numeric, numeric,
    boolean, text, integer, integer, text
) TO anon, authenticated;

-- 3. Storefront Facet Counter RPC
CREATE OR REPLACE FUNCTION public.get_facet_counts(
    p_category_slug text DEFAULT NULL,
    p_filter_categories text[] DEFAULT NULL,
    p_filter_brands text[] DEFAULT NULL,
    p_filter_colors text[] DEFAULT NULL,
    p_conditions text[] DEFAULT NULL,
    p_storage text[] DEFAULT NULL,
    p_attributes jsonb DEFAULT NULL,
    p_price_min numeric DEFAULT NULL,
    p_price_max numeric DEFAULT NULL,
    p_search_query text DEFAULT NULL,
    p_has_discount boolean DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_result json;
BEGIN
    IF p_conditions = '{}'::text[] THEN p_conditions := NULL; END IF;
    IF p_storage = '{}'::text[] THEN p_storage := NULL; END IF;
    IF p_filter_colors = '{}'::text[] THEN p_filter_colors := NULL; END IF;
    IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
    IF p_filter_brands = '{}'::text[] THEN p_filter_brands := NULL; END IF;

    IF p_attributes IS NOT NULL AND jsonb_typeof(p_attributes) != 'object' THEN 
        RAISE EXCEPTION 'p_attributes must be a JSON object'; 
    END IF;

    WITH
    filtered AS (
        SELECT plp.*
        FROM public.vw_storefront_plp plp
        WHERE
          (p_price_min IS NULL OR plp.price_max >= p_price_min)
          AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
          AND (p_search_query IS NULL OR plp.product_id IN (
              SELECT id FROM public.products 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
          AND (p_conditions IS NULL OR plp.conditions && p_conditions)
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.product_variants pv
              WHERE pv.product_id = plp.product_id AND pv.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.product_variants pv
              JOIN public.color_dictionary cd ON pv.color = cd.name
              WHERE pv.product_id = plp.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR plp.category_slug = p_category_slug)
          AND (p_filter_categories IS NULL OR plp.category_slug = ANY(p_filter_categories))
          AND (p_filter_brands IS NULL OR plp.brand_slug = ANY(p_filter_brands))
          AND (
              p_has_discount IS NULL 
              OR (p_has_discount = true AND plp.discount_badge IS NOT NULL)
              OR (p_has_discount = false AND plp.discount_badge IS NULL)
          )
          AND (
              p_attributes IS NULL OR p_attributes = '{}'::jsonb
              OR NOT EXISTS (
                  SELECT 1 FROM jsonb_each(p_attributes) kv
                  LEFT JOIN public.attributes a ON a.code = kv.key
                  WHERE a.id IS NULL OR NOT EXISTS (
                      SELECT 1 FROM jsonb_array_elements_text(kv.value) val
                      JOIN public.product_attribute_values pav
                        ON pav.product_id IN (SELECT id FROM public.product_variants WHERE product_id = plp.product_id)
                       AND pav.attribute_id = a.id
                      LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                      WHERE COALESCE(ao.option_value, pav.text_value) = val
                  )
              )
          )
    ),
    condition_counts AS (
        SELECT unnest(f.conditions) AS val, count(*)::int AS cnt
        FROM filtered f
        GROUP BY val
    ),
    storage_counts AS (
        SELECT pv.storage AS val, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        GROUP BY pv.storage
    ),
    color_family_counts AS (
        SELECT cd.family AS val, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        JOIN public.color_dictionary cd ON pv.color = cd.name
        GROUP BY cd.family
    ),
    brand_counts AS (
        SELECT f.brand_slug AS val, f.brand_name, count(*)::int AS cnt
        FROM filtered f
        WHERE f.brand_slug IS NOT NULL
        GROUP BY f.brand_slug, f.brand_name
    ),
    category_counts AS (
        SELECT f.category_slug AS val, f.category_name AS cat_name, count(*)::int AS cnt
        FROM filtered f
        WHERE f.category_slug IS NOT NULL
        GROUP BY f.category_slug, f.category_name
    ),
    attribute_counts AS (
        SELECT a.code AS attr_code, COALESCE(ao.option_value, pav.text_value) AS attr_value, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        JOIN public.product_attribute_values pav ON pv.id = pav.product_id
        JOIN public.attributes a ON pav.attribute_id = a.id AND a.is_filterable = true
        LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
        GROUP BY a.code, COALESCE(ao.option_value, pav.text_value)
    ),
    discount_status_counts AS (
        SELECT 
            CASE WHEN f.discount_badge IS NOT NULL THEN 'true' ELSE 'false' END AS val,
            count(*)::int AS cnt
        FROM filtered f
        GROUP BY val
    ),
    price_stats AS (
        SELECT
            COALESCE(MIN(f.price_min), 0) AS min_price,
            COALESCE(MAX(f.price_max), 0) AS max_price
        FROM filtered f
    ),
    total_count AS (
        SELECT count(*)::int AS cnt FROM filtered f
    ),
    agg_conditions AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM condition_counts
    ),
    agg_storages AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM storage_counts
    ),
    agg_colors AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM color_family_counts
    ),
    agg_brands AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('name', brand_name, 'count', cnt)),
            '{}'::jsonb
        ) AS j FROM brand_counts
    ),
    agg_categories AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('name', cat_name, 'count', cnt)),
            '{}'::jsonb
        ) AS j FROM category_counts
    ),
    agg_attributes AS (
        SELECT COALESCE(
            jsonb_object_agg(attr_code, facet_vals),
            '{}'::jsonb
        ) AS j
        FROM (
            SELECT attr_code, jsonb_object_agg(attr_value, cnt) AS facet_vals
            FROM attribute_counts
            GROUP BY attr_code
        ) t
    ),
    agg_discount_status AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM discount_status_counts
    )
    SELECT json_build_object(
        'conditions',      (SELECT j FROM agg_conditions),
        'storages',        (SELECT j FROM agg_storages),
        'colors',          (SELECT j FROM agg_colors),
        'brands',          (SELECT j FROM agg_brands),
        'categories',      (SELECT j FROM agg_categories),
        'attributes',      (SELECT j FROM agg_attributes),
        'discount_status', (SELECT j FROM agg_discount_status),
        'price_range',     (SELECT jsonb_build_object('min', min_price, 'max', max_price) FROM price_stats),
        'total',           (SELECT cnt FROM total_count)
    ) INTO v_result;

    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_facet_counts(
    text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, text, boolean
) TO anon, authenticated;

-- 4. Search Suggestions Autocomplete RPC
CREATE OR REPLACE FUNCTION public.get_search_suggestions(p_query text)
RETURNS TABLE (
    id uuid,
    name text,
    slug text,
    image text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
    SELECT p.id, p.name, p.slug, COALESCE((SELECT pv.images[1] FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true AND pv.images[1] IS NOT NULL LIMIT 1), 'products/generic/default.webp') AS image
    FROM public.products p
    WHERE p.is_active = true 
      AND p.fts @@ websearch_to_tsquery('english', p_query)
    LIMIT 5;
$$;
GRANT EXECUTE ON FUNCTION public.get_search_suggestions(text) TO authenticated, anon;

REVOKE EXECUTE ON FUNCTION public.session_id() FROM anon, authenticated;

-- 5. Top Brands Aggregation RPC
CREATE OR REPLACE FUNCTION public.get_top_brands(limit_count int DEFAULT 6)
RETURNS SETOF public.brands
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
    SELECT b.*
    FROM public.brands b
    JOIN public.products p ON b.id = p.brand_id
    JOIN public.product_variants pv ON p.id = pv.product_id
    JOIN public.offers o ON pv.id = o.product_id
    WHERE b.is_active = true 
      AND o.status = 'active'::public.offer_status 
      AND o.quantity > 0
      AND pv.is_active = true
      AND p.is_active = true
    GROUP BY b.id
    ORDER BY COUNT(o.id) DESC
    LIMIT limit_count;
$$;
GRANT EXECUTE ON FUNCTION public.get_top_brands(int) TO authenticated, anon;

-- 6. Initialize or Retrieve Bag RPC
CREATE OR REPLACE FUNCTION public.get_or_create_bag(
    p_user_id uuid DEFAULT NULL,
    p_session_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_bag(uuid, text) TO authenticated, anon;

-- 7. Guest-to-User Order Merge RPC
CREATE OR REPLACE FUNCTION public.merge_guest_order(
    p_user_id uuid,
    p_session_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;

GRANT EXECUTE ON FUNCTION public.merge_guest_order(uuid, text) TO authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.merge_guest_order(uuid, text) FROM PUBLIC;

-- 8. Order JSON Exporter RPC
CREATE OR REPLACE FUNCTION public.get_order_receipt_json(
    p_order_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_receipt json;
BEGIN
    RAISE LOG 'get_order_receipt_json: order=%', p_order_id;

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
                'first_name', COALESCE(o.shipping_address->>'recipientName', o.shipping_address->>'recipient_name', ''),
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
                        'order_quantity', oi.order_quantity,
                        'unit_price', oi.unit_price,
                        'total_price', oi.total_price,
                        'offer_id', oi.offer_id,
                        'product_name', p.name,
                        'offer_images', off.images,
                        'sku', off.sku
                    )
                )
                FROM public.order_items oi
                LEFT JOIN public.offers off ON oi.offer_id = off.id
                LEFT JOIN public.product_variants pv ON off.product_id = pv.id
                LEFT JOIN public.products p ON pv.product_id = p.id
                WHERE oi.order_id = o.id
            ),
            '[]'::json
        )
    ) INTO v_receipt
    FROM public.orders o
    LEFT JOIN public.profiles p ON o.user_id = p.id
    WHERE o.id = p_order_id AND (o.user_id IS NULL OR o.user_id = auth.uid() OR public.is_admin());

    IF NOT FOUND THEN
        RAISE LOG 'get_order_receipt_json: DENIED. No order=% with uid=%', p_order_id, auth.uid();
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    RETURN v_receipt;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_receipt_json(uuid) TO authenticated, anon;

-- ==========================================
-- ATOMIC CART UPSERT
-- ==========================================
CREATE OR REPLACE FUNCTION public.add_to_bag(
    p_order_id uuid,
    p_offer_id uuid,
    p_quantity int DEFAULT 1,
    p_session_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;
GRANT EXECUTE ON FUNCTION public.add_to_bag(uuid, uuid, int, text) TO authenticated, anon;

-- ==========================================
-- ATOMIC BAG COUPON APPLICATION
-- ==========================================
CREATE OR REPLACE FUNCTION public.apply_bag_coupon(
    p_order_id uuid,
    p_code text,
    p_session_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;

GRANT EXECUTE ON FUNCTION public.apply_bag_coupon(uuid, text, text) TO authenticated, anon;

-- ==========================================
-- ATOMIC BAG STATE CHECKOUT
-- ==========================================
CREATE OR REPLACE FUNCTION public.checkout_bag(
    p_order_id uuid,
    p_session_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;

GRANT EXECUTE ON FUNCTION public.checkout_bag(uuid, text) TO authenticated, anon;






-- 100. Category Breadcrumb CTE (Strike 34)
CREATE OR REPLACE FUNCTION public.get_category_breadcrumb_cte(p_slug text)
RETURNS TABLE (
    name text,
    slug text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = 'public'
AS $$
    WITH RECURSIVE cat_tree AS (
        -- Anchor member: find category by slug
        SELECT id, name, slug, parent_id, 1 AS depth
        FROM public.categories
        WHERE slug = p_slug AND is_active = true
        
        UNION ALL
        
        -- Recursive member: find parents
        SELECT c.id, c.name, c.slug, c.parent_id, ct.depth + 1 AS depth
        FROM public.categories c
        JOIN cat_tree ct ON c.id = ct.parent_id
        WHERE c.is_active = true
    )
    SELECT ct.name, ct.slug
    FROM cat_tree ct
    ORDER BY ct.depth DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.get_category_breadcrumb_cte(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_category_breadcrumb_cte(text) TO authenticated, anon, service_role;

-- ==========================================
-- PDP DATA (get_pdp_data RPC)
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_pdp_data(
    p_slug text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;

GRANT EXECUTE ON FUNCTION public.get_pdp_data(text) TO authenticated, anon;

