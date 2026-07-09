-- 1. Recursive Category Tree RPC
DROP FUNCTION IF EXISTS public.get_category_tree(uuid, int);
CREATE OR REPLACE FUNCTION public.get_category_tree(p_parent_id uuid DEFAULT NULL, p_depth int DEFAULT 1)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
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

-- 2. Storefront Filtered Offers Search RPC
CREATE OR REPLACE FUNCTION public.get_filtered_offers(
    p_category_slug text DEFAULT NULL,
    p_filter_categories text[] DEFAULT NULL,
    p_filter_brands text[] DEFAULT NULL,
    p_filter_colors text[] DEFAULT NULL,
    p_conditions text[] DEFAULT NULL,
    p_storage text[] DEFAULT NULL,
    p_attributes jsonb DEFAULT NULL,
    p_price_min numeric DEFAULT NULL,
    p_price_max numeric DEFAULT NULL,
    p_sort text DEFAULT 'newest',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0,
    p_search_query text DEFAULT NULL
)
RETURNS TABLE (
    offer_id uuid,
    sku text,
    product_id uuid,
    product_name text,
    product_group_id uuid,
    offer_images text[],
    price numeric,
    list_price numeric,
    msrp numeric,
    discount_pct integer,
    market_savings_pct integer,
    primary_badge_type text,
    primary_badge_pct integer,
    valid_from timestamp with time zone,
    valid_through timestamp with time zone,
    offer_type public.offer_type,
    is_active boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
        g.offer_id,
        g.sku,
        g.product_id,
        g.product_name,
        g.product_group_id,
        g.offer_images,
        g.price,
        g.list_price,
        g.msrp,
        g.discount_pct,
        g.market_savings_pct,
        g.primary_badge_type,
        g.primary_badge_pct,
        g.valid_from,
        g.valid_through,
        g.offer_type,
        g.is_active
    FROM public.vw_storefront_offer_grid g
    WHERE
      (p_price_min IS NULL OR g.price >= p_price_min)
      AND (p_price_max IS NULL OR g.price <= p_price_max)
      AND (
          p_search_query IS NULL
          OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          )
      )
      AND (
          p_conditions IS NULL
          OR EXISTS (
              SELECT 1 FROM public.offers o
              WHERE o.id = g.offer_id
                AND o.condition::text = ANY(p_conditions)
          )
      )
      AND (
          p_storage IS NULL
          OR EXISTS (
              SELECT 1 FROM public.products p
              WHERE p.id = g.product_id
                AND p.storage = ANY(p_storage)
          )
      )
      AND (
          p_filter_colors IS NULL
          OR EXISTS (
              SELECT 1
              FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id
                AND cd.family = ANY(p_filter_colors)
          )
      )
      AND (
          p_category_slug IS NULL
          OR EXISTS (
              SELECT 1
              FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id
                AND c.slug = p_category_slug
          )
      )
      AND (
          p_filter_categories IS NULL
          OR EXISTS (
              SELECT 1
              FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id
                AND c.slug = ANY(p_filter_categories)
          )
      )
      AND (
          p_filter_brands IS NULL
          OR EXISTS (
              SELECT 1
              FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id
                AND b.slug = ANY(p_filter_brands)
          )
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
                    ON pav.product_id = g.product_id
                   AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao
                    ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = val
              )
          )
      )
    ORDER BY
        CASE WHEN p_sort = 'price-asc'  THEN g.price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN g.price END DESC,
        CASE WHEN p_sort = 'newest'     THEN g.offer_id       END DESC,
        g.offer_id DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_filtered_offers(
    text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, text,
    integer, integer, text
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
    p_search_query text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
    condition_counts AS (
        SELECT o.condition::text AS val, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.offers o ON g.offer_id = o.id
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p WHERE p.id = g.product_id AND p.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
        GROUP BY o.condition
    ),
    storage_counts AS (
        SELECT p.storage AS val, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.products p ON g.product_id = p.id
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p2
              JOIN public.color_dictionary cd ON p2.color = cd.name
              WHERE p2.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
        GROUP BY p.storage
    ),
    color_family_counts AS (
        SELECT cd.family AS val, count(DISTINCT g.offer_id) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.products p ON g.product_id = p.id
        JOIN public.color_dictionary cd ON p.color = cd.name
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p2 WHERE p2.id = g.product_id AND p2.storage = ANY(p_storage)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
        GROUP BY cd.family
    ),
    brand_counts AS (
        SELECT b.slug AS val, b.name AS brand_name, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.product_groups pg ON g.product_group_id = pg.id
        JOIN public.brands b ON pg.brand_id = b.id
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p WHERE p.id = g.product_id AND p.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
        GROUP BY b.slug, b.name
    ),
    category_counts AS (
        SELECT c.slug AS val, c.name AS cat_name, c.image AS cat_image, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.product_group_categories pgc ON g.product_group_id = pgc.product_group_id
        JOIN public.categories c ON pgc.category_id = c.id
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p WHERE p.id = g.product_id AND p.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories sub_pgc
              JOIN public.categories sub_c ON sub_pgc.category_id = sub_c.id
              WHERE sub_pgc.product_group_id = g.product_group_id AND sub_c.slug = p_category_slug
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
        GROUP BY c.slug, c.name, c.image
    ),
    attribute_counts AS (
        SELECT
            a.code AS attr_code,
            COALESCE(ao.option_value, pav.text_value) AS attr_value,
            count(DISTINCT g.offer_id) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.product_attribute_values pav ON g.product_id = pav.product_id
        JOIN public.attributes a ON pav.attribute_id = a.id AND a.is_filterable = true
        LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p WHERE p.id = g.product_id AND p.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (
              p_attributes IS NULL OR p_attributes = '{}'::jsonb
              OR NOT EXISTS (
                  SELECT 1
                  FROM jsonb_each(p_attributes) kv
                  LEFT JOIN public.attributes filter_a ON filter_a.code = kv.key
                  WHERE filter_a.id IS NULL OR (
                      filter_a.code <> a.code
                      AND NOT EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements_text(kv.value) v
                          JOIN public.product_attribute_values filter_pav
                            ON filter_pav.product_id = g.product_id AND filter_pav.attribute_id = filter_a.id
                          LEFT JOIN public.attribute_options filter_ao
                            ON filter_pav.option_id = filter_ao.id
                          WHERE COALESCE(filter_ao.option_value, filter_pav.text_value) = v
                      )
                  )
              )
          )
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
        GROUP BY a.code, COALESCE(ao.option_value, pav.text_value)
    ),
    price_stats AS (
        SELECT
            COALESCE(MIN(g.price), 0) AS min_price,
            COALESCE(MAX(g.price), 0) AS max_price
        FROM public.vw_storefront_offer_grid g
        WHERE
          (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p WHERE p.id = g.product_id AND p.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
    ),
    total_count AS (
        SELECT count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        WHERE
          (p_price_min IS NULL OR g.price >= p_price_min)
          AND (p_price_max IS NULL OR g.price <= p_price_max)
          AND (p_conditions IS NULL OR EXISTS (
              SELECT 1 FROM public.offers o WHERE o.id = g.offer_id AND o.condition::text = ANY(p_conditions)
          ))
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.products p WHERE p.id = g.product_id AND p.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.products p
              JOIN public.color_dictionary cd ON p.color = cd.name
              WHERE p.id = g.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = p_category_slug
          ))
          AND (p_filter_categories IS NULL OR EXISTS (
              SELECT 1 FROM public.product_group_categories pgc
              JOIN public.categories c ON pgc.category_id = c.id
              WHERE pgc.product_group_id = g.product_group_id AND c.slug = ANY(p_filter_categories)
          ))
          AND (p_filter_brands IS NULL OR EXISTS (
              SELECT 1 FROM public.product_groups pg
              JOIN public.brands b ON pg.brand_id = b.id
              WHERE pg.id = g.product_group_id AND b.slug = ANY(p_filter_brands)
          ))
          AND (p_attributes IS NULL OR p_attributes = '{}'::jsonb OR NOT EXISTS (
              SELECT 1 FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1 FROM jsonb_array_elements_text(kv.value) v
                  JOIN public.product_attribute_values pav ON pav.product_id = g.product_id AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = v
              )
          ))
          AND (p_search_query IS NULL OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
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
            jsonb_object_agg(val, jsonb_build_object('name', cat_name, 'image', cat_image, 'count', cnt)),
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
    )
    SELECT json_build_object(
        'conditions',    (SELECT j FROM agg_conditions),
        'storages',      (SELECT j FROM agg_storages),
        'colors',        (SELECT j FROM agg_colors),
        'brands',        (SELECT j FROM agg_brands),
        'categories',    (SELECT j FROM agg_categories),
        'attributes',    (SELECT j FROM agg_attributes),
        'price_range',   (SELECT jsonb_build_object('min', min_price, 'max', max_price) FROM price_stats),
        'total',         (SELECT cnt FROM total_count)
    ) INTO v_result;

    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_facet_counts(
    text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, text
) TO anon, authenticated;

-- 4. Search Suggestions Autocomplete RPC
CREATE OR REPLACE FUNCTION public.get_search_suggestions(p_query text)
RETURNS TABLE (
    id uuid,
    name text,
    slug text,
    image text
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT pg.id, pg.name, pg.slug, COALESCE((SELECT p.image FROM public.products p WHERE p.product_group_id = pg.id AND p.is_active = true AND p.image IS NOT NULL LIMIT 1), 'products/generic/default.webp') AS image
    FROM public.product_groups pg
    WHERE pg.is_active = true 
      AND pg.fts @@ websearch_to_tsquery('english', p_query)
    LIMIT 5;
$$;
GRANT EXECUTE ON FUNCTION public.get_search_suggestions(text) TO authenticated, anon;

-- 5. Top Brands Aggregation RPC
CREATE OR REPLACE FUNCTION public.get_top_brands(limit_count int DEFAULT 6)
RETURNS SETOF public.brands
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT b.*
    FROM public.brands b
    JOIN public.product_groups pg ON b.id = pg.brand_id
    JOIN public.products p ON pg.id = p.product_group_id
    JOIN public.offers o ON p.id = o.product_id
    WHERE b.is_active = true 
      AND o.is_active = true 
      AND o.quantity > 0
      AND p.is_active = true
      AND pg.is_active = true
    GROUP BY b.id
    ORDER BY COUNT(o.id) DESC
    LIMIT limit_count;
$$;
GRANT EXECUTE ON FUNCTION public.get_top_brands(int) TO authenticated, anon;

-- 6. Initialize or Retrieve Cart RPC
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
    IF p_user_id IS NULL AND p_session_id IS NULL THEN
        RAISE EXCEPTION 'Either p_user_id or p_session_id must be provided';
    END IF;

    IF p_user_id IS NOT NULL AND p_user_id IS DISTINCT FROM auth.uid() THEN 
        RAISE EXCEPTION 'Unauthorized cart access'; 
    END IF;

    IF p_user_id IS NOT NULL THEN
        SELECT id INTO v_cart_id
        FROM public.carts
        WHERE user_id = p_user_id AND status = 'active'::public.cart_status;
        
        IF v_cart_id IS NOT NULL THEN
            RETURN v_cart_id;
        END IF;

        BEGIN
            INSERT INTO public.carts (user_id, status)
            VALUES (p_user_id, 'active'::public.cart_status)
            RETURNING id INTO v_cart_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_cart_id
            FROM public.carts
            WHERE user_id = p_user_id AND status = 'active'::public.cart_status;
        END;
    ELSE
        SELECT id INTO v_cart_id
        FROM public.carts
        WHERE sid = p_session_id AND status = 'active'::public.cart_status;
        
        IF v_cart_id IS NOT NULL THEN
            RETURN v_cart_id;
        END IF;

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

GRANT EXECUTE ON FUNCTION public.get_or_create_cart(uuid, text) TO authenticated, anon;

-- 7. Guest-to-User Cart Merge RPC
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
    IF p_user_id IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required for merging';
    END IF;

    IF current_setting('request.headers', true) IS NOT NULL 
       AND p_session_id IS DISTINCT FROM (current_setting('request.headers', true)::json->>'x-store-session') THEN
        RAISE EXCEPTION 'Unauthorized session merge';
    END IF;

    SELECT id INTO v_guest_cart_id
    FROM public.carts
    WHERE sid = p_session_id AND status = 'active'::public.cart_status
    FOR UPDATE;

    v_auth_cart_id := public.get_or_create_cart(p_user_id, NULL);

    IF v_guest_cart_id IS NULL OR v_guest_cart_id = v_auth_cart_id THEN
        RETURN v_auth_cart_id;
    END IF;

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

    DELETE FROM public.carts WHERE id = v_guest_cart_id;

    RETURN v_auth_cart_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.merge_guest_cart(uuid, text) TO authenticated, anon;

-- 8. Order JSON Exporter RPC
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
    JOIN public.profiles p ON o.user_id = p.id
    WHERE o.id = p_order_id AND (o.user_id = auth.uid() OR public.is_admin());

    RETURN v_receipt;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_receipt_json(uuid) TO authenticated, anon;

-- ==========================================
-- ATOMIC CART UPSERT
-- ==========================================
CREATE OR REPLACE FUNCTION public.add_to_cart(p_cart_id uuid, p_offer_id uuid, p_quantity int DEFAULT 1)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
AS $$
    INSERT INTO public.cart_items (cart_id, offer_id, quantity)
    VALUES (p_cart_id, p_offer_id, p_quantity)
    ON CONFLICT (cart_id, offer_id) 
    DO UPDATE SET quantity = public.cart_items.quantity + EXCLUDED.quantity;
$$;
GRANT EXECUTE ON FUNCTION public.add_to_cart(uuid, uuid, int) TO authenticated, anon;

-- ==========================================
-- ATOMIC CART-TO-ORDER CHECKOUT
-- ==========================================
CREATE OR REPLACE FUNCTION public.checkout_cart_to_order(
    p_cart_id uuid,
    p_shipping_address jsonb,
    p_billing_address jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id uuid;
    v_order_id uuid;
    v_subtotal numeric;
    v_order_number text;
    v_cart_status public.cart_status;
BEGIN
    -- Verify auth.uid() is not null (Checkout requires Auth)
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required for checkout';
    END IF;

    -- Lock the cart (FOR UPDATE) and verify it exists, belongs to auth.uid(), and status = 'active'
    SELECT status INTO v_cart_status
    FROM public.carts
    WHERE id = p_cart_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cart not found or access denied';
    END IF;

    IF v_cart_status IS DISTINCT FROM 'active'::public.cart_status THEN
        RAISE EXCEPTION 'Cart is not active';
    END IF;

    -- Lock the associated offers rows for the cart items to prevent concurrent stock changes
    PERFORM id, quantity
    FROM public.offers
    WHERE id IN (SELECT offer_id FROM public.cart_items WHERE cart_id = p_cart_id)
    FOR UPDATE;

    -- Calculate v_subtotal: Sum of (cart_items.quantity * g.price)
    SELECT COALESCE(SUM(ci.quantity * g.price), 0) INTO v_subtotal
    FROM public.cart_items ci
    JOIN public.vw_storefront_offer_grid g ON ci.offer_id = g.offer_id
    WHERE ci.cart_id = p_cart_id;

    IF v_subtotal = 0 THEN
        RAISE EXCEPTION 'Cannot checkout an empty cart';
    END IF;

    -- Generate v_order_number
    v_order_number := to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));

    -- Insert into public.orders
    INSERT INTO public.orders (
        order_number,
        user_id,
        shipping_address,
        billing_address,
        subtotal,
        status
    )
    VALUES (
        v_order_number,
        v_user_id,
        p_shipping_address,
        p_billing_address,
        v_subtotal,
        'payment_due'::public.order_status
    )
    RETURNING id INTO v_order_id;

    -- Insert into public.order_items (this automatically triggers stock reduction and unit_price validation)
    INSERT INTO public.order_items (
        order_id,
        offer_id,
        order_quantity,
        unit_price
    )
    SELECT 
        v_order_id,
        ci.offer_id,
        ci.quantity,
        g.price
    FROM public.cart_items ci
    JOIN public.vw_storefront_offer_grid g ON ci.offer_id = g.offer_id
    WHERE ci.cart_id = p_cart_id;

    -- Update public.carts: Set status = 'converted'
    UPDATE public.carts
    SET status = 'converted'::public.cart_status,
        updated_at = now()
    WHERE id = p_cart_id;

    RETURN v_order_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.checkout_cart_to_order(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_cart_to_order(uuid, jsonb, jsonb) TO authenticated;



-- 99. CLEANUP OF DEPRECATED COLUMNS AND TRIGGERS (Strike 32)
-- Drop temporary triggers and functions created in 06_triggers.sql
DROP TRIGGER IF EXISTS trg_compute_offer_checkout_price ON public.offers CASCADE;
DROP FUNCTION IF EXISTS public.compute_offer_checkout_price() CASCADE;

-- Drop temporary columns from offers table
ALTER TABLE public.offers DROP COLUMN IF EXISTS checkout_price CASCADE;
ALTER TABLE public.offers DROP COLUMN IF EXISTS retail_price CASCADE;
ALTER TABLE public.offers DROP COLUMN IF EXISTS sale_price CASCADE;
ALTER TABLE public.offers DROP COLUMN IF EXISTS is_sale CASCADE;
ALTER TABLE public.offers DROP COLUMN IF EXISTS featured_deal CASCADE;
ALTER TABLE public.offers DROP COLUMN IF EXISTS featured_override CASCADE;
ALTER TABLE public.offers DROP COLUMN IF EXISTS status CASCADE;
DROP TYPE IF EXISTS public.offer_status CASCADE;

-- Drop temporary columns from promotions table
ALTER TABLE public.promotions DROP COLUMN IF EXISTS code CASCADE;
ALTER TABLE public.promotions DROP COLUMN IF EXISTS minimum_order_value CASCADE;
ALTER TABLE public.promotions DROP COLUMN IF EXISTS current_uses CASCADE;
ALTER TABLE public.promotions DROP COLUMN IF EXISTS max_uses CASCADE;
ALTER TABLE public.promotions DROP COLUMN IF EXISTS starts_at CASCADE;

-- Redefine trigger functions referencing updated columns
CREATE OR REPLACE FUNCTION public.validate_cart_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_offer record;
BEGIN
    SELECT quantity, is_active INTO v_offer
    FROM public.offers
    WHERE id = NEW.offer_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer not found';
    END IF;

    IF NOT v_offer.is_active THEN
        RAISE EXCEPTION 'Offer is currently inactive';
    END IF;

    IF NEW.quantity > v_offer.quantity THEN
        RAISE EXCEPTION 'Requested quantity (%) exceeds available stock (%)', NEW.quantity, v_offer.quantity;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_order_item_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_offer record;
BEGIN
    SELECT o.quantity, g.price INTO v_offer
    FROM public.offers o
    JOIN public.vw_storefront_offer_grid g ON o.id = g.offer_id
    WHERE o.id = NEW.offer_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer not found or inactive';
    END IF;

    IF NEW.order_quantity > v_offer.quantity THEN
        RAISE EXCEPTION 'Requested quantity (%) exceeds available stock (%)', NEW.order_quantity, v_offer.quantity;
    END IF;

    IF NEW.unit_price IS DISTINCT FROM v_offer.price THEN
        RAISE EXCEPTION 'Order item unit_price (%) does not match current offer price (%)',
            NEW.unit_price, v_offer.price;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_promotion_uses_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_promo record;
BEGIN
    IF NEW.promotion_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT id, is_active, valid_from, valid_through
    INTO v_promo
    FROM public.promotions
    WHERE id = NEW.promotion_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Promotion with ID % not found', NEW.promotion_id;
    END IF;

    IF NOT v_promo.is_active THEN
        RAISE EXCEPTION 'Promotion code is currently inactive';
    END IF;

    IF now() < v_promo.valid_from THEN
        RAISE EXCEPTION 'Promotion has not started yet (scheduled to start at %)', v_promo.valid_from;
    END IF;

    IF v_promo.valid_through IS NOT NULL AND now() > v_promo.valid_through THEN
        RAISE EXCEPTION 'Promotion has expired (expired at %)', v_promo.valid_through;
    END IF;

    UPDATE public.promotions
    SET updated_at = now()
    WHERE id = NEW.promotion_id;

    RETURN NEW;
END;
$$;


-- 100. Category Breadcrumb CTE (Strike 34)
CREATE OR REPLACE FUNCTION public.get_category_breadcrumb_cte(p_slug text)
RETURNS TABLE (
    name text,
    slug text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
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

