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
    product_slug text,
    condition public.condition_grade,
    storage text,
    color text,
    product_group_id uuid,
    brand_name text,
    brand_slug text,
    product_group_slug text,
    category_name text,
    category_slug text,
    offer_images text[],
    msrp numeric,
    list_price numeric,
    is_active boolean,
    offer_type public.offer_type,
    source_url text,
    price numeric,
    discount_pct integer,
    market_savings_pct integer,
    primary_badge_type text,
    primary_badge_pct integer,
    valid_from timestamp with time zone,
    valid_through timestamp with time zone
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
        g.product_slug,
        g.condition,
        g.storage,
        g.color,
        g.product_group_id,
        g.brand_name,
        g.brand_slug,
        g.product_group_slug,
        g.category_name,
        g.category_slug,
        g.offer_images,
        g.msrp,
        g.list_price,
        g.is_active,
        g.offer_type,
        g.source_url,
        g.price,
        g.discount_pct,
        g.market_savings_pct,
        g.primary_badge_type,
        g.primary_badge_pct,
        g.valid_from,
        g.valid_through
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

-- 6. Initialize or Retrieve Active Order RPC
CREATE OR REPLACE FUNCTION public.get_or_create_active_order(
    p_user_id uuid DEFAULT NULL,
    p_session_id text DEFAULT NULL
)
RETURNS jsonb  -- Changed from uuid to jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_order_id uuid;
    v_order_status public.order_status;
    v_is_new boolean := false;
BEGIN
    IF p_user_id IS NULL AND p_session_id IS NULL THEN
        RAISE EXCEPTION 'Either p_user_id or p_session_id must be provided';
    END IF;

    IF p_user_id IS NOT NULL AND p_user_id IS DISTINCT FROM auth.uid() THEN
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

    -- PRIORITY 2: Check for draft order
    IF p_user_id IS NOT NULL THEN
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id
          AND status = 'draft'::public.order_status
        LIMIT 1;
    ELSE
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id
          AND status = 'draft'::public.order_status
        LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        RETURN jsonb_build_object(
            'order_id', v_order_id,
            'status', v_order_status::text,
            'is_new', false
        );
    END IF;

    -- PRIORITY 3: Create new draft
    IF p_user_id IS NOT NULL THEN
        BEGIN
            INSERT INTO public.orders (user_id, status)
            VALUES (p_user_id, 'draft'::public.order_status)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id
            FROM public.orders
            WHERE user_id = p_user_id
              AND status = 'draft'::public.order_status;
        END;
    ELSE
        BEGIN
            INSERT INTO public.orders (sid, status)
            VALUES (p_session_id, 'draft'::public.order_status)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id
            FROM public.orders
            WHERE sid = p_session_id
              AND status = 'draft'::public.order_status;
        END;
    END IF;

    v_is_new := true;

    RETURN jsonb_build_object(
        'order_id', v_order_id,
        'status', 'draft',
        'is_new', v_is_new
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_active_order(uuid, text) TO authenticated, anon;

-- 7. Guest-to-User Order Merge RPC
CREATE OR REPLACE FUNCTION public.merge_guest_order(
    p_user_id uuid,
    p_session_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_guest_order_id uuid;
    v_auth_order_id uuid;
    v_item RECORD;
    v_guest_promo uuid;
    v_auth_promo uuid;
BEGIN
    IF p_user_id IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required for merging';
    END IF;

    -- Fetch guest order ID
    SELECT id, promotion_id INTO v_guest_order_id, v_guest_promo
    FROM public.orders
    WHERE sid = p_session_id AND status = 'draft'::public.order_status
    FOR UPDATE;

    -- Fetch or create authenticated active order ID
    v_auth_order_id := ((public.get_or_create_active_order(p_user_id, NULL)) ->> 'order_id')::uuid;

    -- If guest order doesn't exist, or is same as authenticated order, return auth order
    IF v_guest_order_id IS NULL OR v_guest_order_id = v_auth_order_id THEN
        RETURN v_auth_order_id;
    END IF;

    -- Fetch auth promotion
    SELECT promotion_id INTO v_auth_promo
    FROM public.orders
    WHERE id = v_auth_order_id;

    -- Copy promotion_id if auth doesn't have one but guest does
    IF v_auth_promo IS NULL AND v_guest_promo IS NOT NULL THEN
        UPDATE public.orders
        SET promotion_id = v_guest_promo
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

    RETURN v_auth_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.merge_guest_order(uuid, text) TO authenticated, anon;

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
    LEFT JOIN public.profiles p ON o.user_id = p.id
    WHERE o.id = p_order_id AND (o.user_id IS NULL OR o.user_id = auth.uid() OR public.is_admin());

    RETURN v_receipt;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_receipt_json(uuid) TO authenticated, anon;

-- ==========================================
-- ATOMIC CART UPSERT
-- ==========================================
CREATE OR REPLACE FUNCTION public.add_to_draft_order(
    p_order_id uuid,
    p_offer_id uuid,
    p_quantity int DEFAULT 1
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_status public.order_status;
BEGIN
    -- Verify the draft order is accessible by caller (owner or guest session)
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR sid = public.session_id())
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'draft'::public.order_status THEN
        RAISE EXCEPTION 'Order is not in active draft state';
    END IF;

    INSERT INTO public.order_items (order_id, offer_id, quantity)
    VALUES (p_order_id, p_offer_id, p_quantity)
    ON CONFLICT (order_id, offer_id)
    DO UPDATE SET quantity = public.order_items.quantity + EXCLUDED.quantity;
END;
$$;
GRANT EXECUTE ON FUNCTION public.add_to_draft_order(uuid, uuid, int) TO authenticated, anon;

-- ==========================================
-- ATOMIC ACTIVE-ORDER COUPON APPLICATION
-- ==========================================
CREATE OR REPLACE FUNCTION public.apply_active_order_coupon(
    p_order_id uuid,
    p_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_promo_id uuid;
    v_is_active boolean;
    v_valid_from timestamp with time zone;
    v_valid_through timestamp with time zone;
    v_current_uses integer;
    v_max_uses integer;
    v_min_value numeric;
    v_subtotal numeric;
    v_status public.order_status;
BEGIN
    -- Verify active order is accessible by caller (owner or guest session)
    -- and is still a draft before mutating promotion fields.
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR (user_id IS NULL AND sid = public.session_id()))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'draft'::public.order_status THEN
        RAISE EXCEPTION 'Order is not in active draft state';
    END IF;

    IF p_code IS NULL OR trim(p_code) = '' THEN
        UPDATE public.orders
        SET promotion_id = NULL,
            discount_code = NULL,
            updated_at = now()
        WHERE id = p_order_id;
        RETURN;
    END IF;

    -- Look up the promotion
    SELECT id, is_active, valid_from, valid_through, current_uses, max_uses, minimum_order_value
    INTO v_promo_id, v_is_active, v_valid_from, v_valid_through, v_current_uses, v_max_uses, v_min_value
    FROM public.promotions
    WHERE lower(discount_code) = lower(trim(p_code));

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid promo code';
    END IF;

    IF NOT v_is_active THEN
        RAISE EXCEPTION 'Promo code is inactive';
    END IF;

    IF v_valid_from > now() THEN
        RAISE EXCEPTION 'Promo code is not active yet';
    END IF;

    IF v_valid_through IS NOT NULL AND v_valid_through < now() THEN
        RAISE EXCEPTION 'Promo code has expired';
    END IF;

    IF v_max_uses IS NOT NULL AND v_current_uses >= v_max_uses THEN
        RAISE EXCEPTION 'Promo code usage limit reached';
    END IF;

    -- Calculate the order subtotal using the order items and offer price
    SELECT COALESCE(SUM(oi.quantity * g.price), 0) INTO v_subtotal
    FROM public.order_items oi
    JOIN public.vw_storefront_offer_grid g ON oi.offer_id = g.offer_id
    WHERE oi.order_id = p_order_id;

    IF v_subtotal < v_min_value THEN
        RAISE EXCEPTION 'Order value does not meet the minimum requirement of %', v_min_value;
    END IF;

    -- Associate with the order
    UPDATE public.orders
    SET promotion_id = v_promo_id,
        discount_code = (SELECT discount_code FROM public.promotions WHERE id = v_promo_id),
        updated_at = now()
    WHERE id = p_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_active_order_coupon(uuid, text) TO authenticated, anon;

-- ==========================================
-- ATOMIC ACTIVE-ORDER STATE CHECKOUT
-- ==========================================
CREATE OR REPLACE FUNCTION public.checkout_active_order(
    p_order_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_status public.order_status;
    v_sub numeric;
    v_disc numeric;
    v_ship numeric;
    v_dep numeric;
    v_order_number text;
BEGIN
    -- Verify order exists, is accessible by caller, and status is draft
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR sid = public.session_id())
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'draft'::public.order_status THEN
        RAISE EXCEPTION 'Order is not in active draft state';
    END IF;

    -- Ensure there are items in the order
    IF NOT EXISTS (
        SELECT 1 
        FROM public.order_items 
        WHERE order_id = p_order_id
    ) THEN
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    -- Lock the associated offers rows for the order items to prevent concurrent stock changes
    PERFORM id, quantity
    FROM public.offers
    WHERE id IN (SELECT offer_id FROM public.order_items WHERE order_id = p_order_id)
    FOR UPDATE;

    -- Check that every item actually exists in the storefront view (active and in stock)
    IF EXISTS (
        SELECT 1
        FROM public.order_items oi
        LEFT JOIN public.vw_storefront_offer_grid g ON oi.offer_id = g.offer_id
        WHERE oi.order_id = p_order_id AND g.offer_id IS NULL
    ) THEN
        RAISE EXCEPTION 'One or more items in your cart are no longer available';
    END IF;

    -- Freeze prices: Set unit_price of order_items to current offer price
    UPDATE public.order_items oi
    SET unit_price = g.price,
        updated_at = now()
    FROM public.vw_storefront_offer_grid g
    WHERE oi.offer_id = g.offer_id AND oi.order_id = p_order_id;

    -- Fetch exact math from view:
    SELECT subtotal, discount_total, shipping_cost, deposit_amount 
    INTO v_sub, v_disc, v_ship, v_dep
    FROM public.vw_active_order_totals
    WHERE order_id = p_order_id;

    IF v_sub = 0 THEN
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    -- Generate order number if not already present
    SELECT order_number INTO v_order_number FROM public.orders WHERE id = p_order_id;
    IF v_order_number IS NULL OR trim(v_order_number) = '' THEN
        v_order_number := to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));
    END IF;

    -- Flip state and store frozen totals
    -- This update will trigger reduce_stock_on_order_conversion and increment_promotion_uses_on_order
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

    RETURN p_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.checkout_active_order(uuid) TO authenticated, anon;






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

