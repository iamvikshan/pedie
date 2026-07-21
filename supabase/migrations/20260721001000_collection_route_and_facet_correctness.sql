-- 20260721001000_collection_route_and_facet_correctness.sql
-- Batch 2b: collection route + facet correctness (Decision 54).
--
-- 1) collection_product_ids(slug) helper — resolves manual (collection_items),
--    automatic, and flash_sale collection membership in one place; retires the
--    app-side getCollectionProductIds and mirrors vw_homepage_collections'
--    membership semantics.
-- 2) get_filtered_products + get_facet_counts gain p_collection_slug — filters
--    via the helper. Consolidates the two fetch paths: the facet-blind
--    getStorefrontProducts.collection_slug is retired in the app.
-- 3) get_facet_counts colors CTE joins color_dictionary and returns per-family
--    { count, hex_code, is_light } instead of just count. Kills the hardcoded
--    "#000000" swatch in the app.
-- 4) vw_storefront_collections — projection of active/in-window collections.
-- 5) vw_collection_seo_jsonld — schema.org CollectionPage + BreadcrumbList +
--    ItemList per active collection, mirrors vw_category_seo_jsonld.

-- ============================================================================
-- collection_product_ids — single source of truth for collection membership
-- ============================================================================
CREATE OR REPLACE FUNCTION public.collection_product_ids(p_collection_slug text)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
    WITH col AS (
        SELECT id, type, auto_rules
        FROM public.collections
        WHERE slug = p_collection_slug
          AND is_active = true
          AND (starts_at IS NULL OR starts_at <= now())
          AND (ends_at IS NULL OR ends_at >= now())
    )
    SELECT ci.product_id
    FROM public.collection_items ci
    JOIN col ON ci.collection_id = col.id
    WHERE col.type = 'manual'::public.collection_type
    UNION
    SELECT plp.product_id
    FROM public.vw_storefront_plp plp
    CROSS JOIN col
    WHERE col.type IN ('automatic'::public.collection_type, 'flash_sale'::public.collection_type)
      AND (
          col.auto_rules IS NULL
          OR (col.auto_rules->>'has_discount')::boolean IS DISTINCT FROM true
          OR plp.discount_badge IS NOT NULL
      );
$function$;
GRANT EXECUTE ON FUNCTION public.collection_product_ids(text) TO anon, authenticated, service_role;

-- ============================================================================
-- get_filtered_products (recreated: signature changes)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_filtered_products(text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, boolean, text, integer, integer, text);
CREATE OR REPLACE FUNCTION public.get_filtered_products(p_category_slug text DEFAULT NULL::text, p_filter_categories text[] DEFAULT NULL::text[], p_filter_brands text[] DEFAULT NULL::text[], p_filter_colors text[] DEFAULT NULL::text[], p_conditions text[] DEFAULT NULL::text[], p_storage text[] DEFAULT NULL::text[], p_attributes jsonb DEFAULT NULL::jsonb, p_price_min numeric DEFAULT NULL::numeric, p_price_max numeric DEFAULT NULL::numeric, p_has_discount boolean DEFAULT NULL::boolean, p_sort text DEFAULT 'newest'::text, p_limit integer DEFAULT 25, p_offset integer DEFAULT 0, p_search_query text DEFAULT NULL::text, p_collection_slug text DEFAULT NULL::text)
 RETURNS TABLE(product_id uuid, product_name text, product_slug text, product_images text[], brand_name text, brand_slug text, category_name text, category_slug text, price_min numeric, price_max numeric, offer_count bigint, conditions text[], representative_price numeric, discount_badge text, in_stock boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        plp.representative_price,
        plp.discount_badge,
        plp.in_stock
    FROM public.vw_storefront_plp plp
    WHERE
      (p_price_min IS NULL OR plp.price_max >= p_price_min)
      AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
      AND (
          p_collection_slug IS NULL
          OR plp.product_id IN (SELECT public.collection_product_ids(p_collection_slug))
      )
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
                ON pav.product_id = plp.product_id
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
$function$;
GRANT EXECUTE ON FUNCTION public.get_filtered_products(text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, boolean, text, integer, integer, text, text) TO anon, authenticated, service_role;

-- ============================================================================
-- get_facet_counts (recreated: signature + colors shape both change)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_facet_counts(text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, text, boolean);
CREATE OR REPLACE FUNCTION public.get_facet_counts(p_category_slug text DEFAULT NULL::text, p_filter_categories text[] DEFAULT NULL::text[], p_filter_brands text[] DEFAULT NULL::text[], p_filter_colors text[] DEFAULT NULL::text[], p_conditions text[] DEFAULT NULL::text[], p_storage text[] DEFAULT NULL::text[], p_attributes jsonb DEFAULT NULL::jsonb, p_price_min numeric DEFAULT NULL::numeric, p_price_max numeric DEFAULT NULL::numeric, p_search_query text DEFAULT NULL::text, p_has_discount boolean DEFAULT NULL::boolean, p_collection_slug text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
          AND (
              p_collection_slug IS NULL
              OR plp.product_id IN (SELECT public.collection_product_ids(p_collection_slug))
          )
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
                        ON pav.product_id = plp.product_id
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
        SELECT cd.family AS val,
               count(DISTINCT f.product_id)::int AS cnt,
               (array_agg(cd.hex_code ORDER BY cd.hex_code))[1] AS hex_code,
               (array_agg(cd.is_light ORDER BY cd.hex_code))[1] AS is_light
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
        -- product_attribute_values is keyed by product (FK -> products.id), so
        -- join directly on the PLP product id (no product_variants bridge).
        SELECT a.code AS attr_code, COALESCE(ao.option_value, pav.text_value) AS attr_value, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_attribute_values pav ON pav.product_id = f.product_id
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
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('count', cnt, 'hex_code', hex_code, 'is_light', is_light)),
            '{}'::jsonb
        ) AS j FROM color_family_counts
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
$function$;
GRANT EXECUTE ON FUNCTION public.get_facet_counts(text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, text, boolean, text) TO anon, authenticated, service_role;

-- ============================================================================
-- vw_storefront_collections — collections projection for the storefront
-- ============================================================================
DROP VIEW IF EXISTS public.vw_storefront_collections;
CREATE VIEW public.vw_storefront_collections
WITH (security_invoker = true) AS
SELECT
    col.id,
    col.slug,
    col.title,
    col.description,
    col.type,
    col.placement,
    col.display_order,
    col.max_items,
    col.starts_at,
    col.ends_at,
    col.show_timer,
    col.badge_text,
    col.auto_rules,
    col.is_active,
    col.created_at,
    col.updated_at
FROM public.collections col
WHERE col.is_active = true
  AND (col.starts_at IS NULL OR col.starts_at <= now())
  AND (col.ends_at IS NULL OR col.ends_at >= now());
GRANT SELECT ON public.vw_storefront_collections TO authenticated, anon;

-- ============================================================================
-- vw_collection_seo_jsonld — CollectionPage + BreadcrumbList + ItemList
-- ============================================================================
CREATE OR REPLACE VIEW public.vw_collection_seo_jsonld
WITH (security_invoker = true) AS
SELECT
    col.id AS collection_id,
    col.slug AS collection_slug,
    jsonb_build_object(
        '@context', 'https://schema.org',
        '@type', 'CollectionPage',
        'name', col.title,
        'description', COALESCE(col.description, ''),
        'url', 'https://pedie.tech/shop/collection/' || col.slug,
        'breadcrumb', jsonb_build_object(
            '@type', 'BreadcrumbList',
            'itemListElement', jsonb_build_array(
                jsonb_build_object('@type', 'ListItem', 'position', 1, 'name', 'Home', 'item', 'https://pedie.tech'),
                jsonb_build_object('@type', 'ListItem', 'position', 2, 'name', 'Shop', 'item', 'https://pedie.tech/shop'),
                jsonb_build_object('@type', 'ListItem', 'position', 3, 'name', col.title, 'item', 'https://pedie.tech/shop/collection/' || col.slug)
            )
        ),
        'mainEntity', jsonb_build_object(
            '@type', 'ItemList',
            'numberOfItems', COALESCE(members.n, 0),
            'itemListElement', COALESCE(members.items, '[]'::jsonb)
        )
    ) AS jsonld
FROM public.collections col
LEFT JOIN LATERAL (
    SELECT
        count(*)::int AS n,
        jsonb_agg(
            jsonb_build_object(
                '@type', 'ListItem',
                'position', pos,
                'url', 'https://pedie.tech/products/' || slug,
                'name', name
            )
            ORDER BY pos
        ) AS items
    FROM (
        -- Source from vw_storefront_plp (not products) so the ItemList matches
        -- exactly what the collection route renders: only products with a
        -- storefront-visible offer appear, and numberOfItems stays in sync.
        SELECT
            plp.product_slug AS slug,
            plp.product_name AS name,
            row_number() OVER (ORDER BY plp.product_name) AS pos
        FROM public.vw_storefront_plp plp
        WHERE plp.product_id IN (SELECT public.collection_product_ids(col.slug))
    ) ranked
) members ON true
WHERE col.is_active = true
  AND (col.starts_at IS NULL OR col.starts_at <= now())
  AND (col.ends_at IS NULL OR col.ends_at >= now());
GRANT SELECT ON public.vw_collection_seo_jsonld TO authenticated, anon;
