-- ==========================================
-- PHASE 1.6: FLATTENED VIEWS (SPLIT VIEW OPTIMIZATION)
-- ==========================================

-- ==========================================
-- GAP ENGINE 1: PRODUCT REVIEW STATS
-- ==========================================
DROP VIEW IF EXISTS public.vw_product_reviews_stats CASCADE;
CREATE OR REPLACE VIEW public.vw_product_reviews_stats
WITH (security_invoker = true) AS
SELECT 
    product_group_id, 
    COUNT(*)::int4 as total_reviews, 
    ROUND(AVG(rating)::numeric, 1)::float8 as average_rating 
FROM public.reviews 
WHERE status = 'approved' 
GROUP BY product_group_id;

GRANT SELECT ON public.vw_product_reviews_stats TO authenticated, anon;

-- ==========================================
-- GAP ENGINE 2: CATEGORY TREE RPC
-- ==========================================
DROP FUNCTION IF EXISTS public.get_category_tree(uuid);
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
            'children', public.get_category_tree(c.id, p_depth + 1) -- Recursive call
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


-- 1. Storefront Lightweight Grid View
DROP VIEW IF EXISTS public.vw_storefront_offer_grid;
CREATE OR REPLACE VIEW public.vw_storefront_offer_grid
WITH (security_invoker = false) AS
SELECT 
    o.id AS offer_id,
    o.sku,
    o.product_id,
    p.name AS product_name,
    p.product_group_id,
    COALESCE(o.images, '{}'::text[]) AS offer_images,
    o.checkout_price,
    o.retail_price,
    o.msrp,
    o.sale_price,
    o.is_sale,
    o.featured_deal,
    o.featured_override,
    o.offer_type,
    o.status AS offer_status
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
WHERE o.status = 'active'::public.offer_status
  AND o.quantity > 0
  AND p.is_active = true
  AND pg.is_active = true
  AND b.is_active = true;

-- Grant permissions for public grid view
GRANT SELECT ON public.vw_storefront_offer_grid TO authenticated, anon;


-- 2. Storefront Heavyweight Detail View (PDP)
DROP VIEW IF EXISTS public.vw_storefront_pdp CASCADE;
CREATE OR REPLACE VIEW public.vw_storefront_pdp
WITH (security_invoker = true) AS
SELECT 
    g.*,
    o.condition,
    o.battery_health,
    o.quantity AS inventory_level,
    COALESCE(o.notes, '{}'::text[]) AS notes,
    COALESCE(o.includes, '{}'::text[]) AS includes,
    CASE WHEN o.offer_type = 'consignment'::public.offer_type THEN o.source_url ELSE NULL END AS source_url,
    p.storage,
    p.color,
    cd.hex_code AS color_hex,
    pg.description AS group_description,
    rs.average_rating,
    rs.total_reviews,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'label', a.name,
            'value', COALESCE(ao.option_value, pav.text_value)
          )
        )
        FROM public.product_attribute_values pav
        JOIN public.attributes a ON pav.attribute_id = a.id
        LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
        WHERE pav.product_id = p.id
      ),
      '[]'::jsonb
    ) AS attributes,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'offer_id', sib_o.id,
            'sku', sib_o.sku,
            'storage', sib_p.storage,
            'color', sib_p.color,
            'color_hex', sib_cd.hex_code,
            'price', sib_o.checkout_price,
            'inventory_level', sib_o.quantity
          )
        )
        FROM public.offers sib_o
        JOIN public.products sib_p ON sib_o.product_id = sib_p.id
        LEFT JOIN public.color_dictionary sib_cd ON sib_p.color = sib_cd.name
        WHERE sib_p.product_group_id = p.product_group_id
          AND sib_o.status = 'active'
          AND sib_o.quantity > 0
          AND sib_p.is_active = true
      ),
      '[]'::jsonb
    ) AS product_group_offers
FROM public.vw_storefront_offer_grid g
JOIN public.offers o ON g.offer_id = o.id
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
LEFT JOIN public.color_dictionary cd ON p.color = cd.name
LEFT JOIN public.vw_product_reviews_stats rs ON pg.id = rs.product_group_id;

GRANT SELECT ON public.vw_storefront_pdp TO authenticated, anon;


-- 3. Administrative Offers Grid View
DROP VIEW IF EXISTS public.vw_admin_offers_grid;
CREATE OR REPLACE VIEW public.vw_admin_offers_grid 
WITH (security_invoker = true) AS
SELECT 
    o.id AS offer_id,
    o.sku,
    o.product_id,
    o.condition,
    o.battery_health,
    o.landed_cost,
    o.retail_price,
    o.sale_price,
    o.msrp,
    o.checkout_price,
    o.is_sale,
    o.featured_deal,
    o.featured_override,
    COALESCE(o.images, '{}'::text[]) AS offer_images,
    o.quantity AS inventory_level,
    o.status AS offer_status,
    o.offer_type,
    o.admin_notes,
    COALESCE(o.notes, '{}'::text[]) AS notes,
    COALESCE(o.includes, '{}'::text[]) AS includes,
    o.source,
    o.source_url,
    o.created_at,
    o.updated_at,
    p.name AS product_name,
    p.slug AS product_slug,
    p.storage,
    p.color,
    cd.hex_code AS color_hex,
    p.is_active AS product_is_active,
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    pg.is_active AS group_is_active,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    CASE 
        WHEN o.checkout_price > 0 AND o.landed_cost IS NOT NULL THEN 
            ROUND(((o.checkout_price - o.landed_cost) / o.checkout_price) * 100, 2)
        ELSE 0 
    END AS gross_margin_pct
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
LEFT JOIN public.color_dictionary cd ON p.color = cd.name
WHERE public.is_admin();

-- Grant permissions for admin view
GRANT SELECT ON public.vw_admin_offers_grid TO authenticated;


-- =========================================================
-- VARIANT SLUG GENERATION & CASCADING FUNCTIONS (Moved from Phase 1.2)
-- =========================================================

-- Generate variant slug automatically before insert or update of keys
CREATE OR REPLACE FUNCTION public.compute_variant_slug(
    p_parent_slug text,
    p_storage text,
    p_color text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_suffix text := '';
    v_storage text;
    v_color text;
BEGIN
    IF p_parent_slug IS NULL OR length(trim(p_parent_slug)) = 0 THEN
        RAISE EXCEPTION 'Parent slug is required';
    END IF;

    IF p_storage IS NOT NULL AND trim(p_storage) <> '' AND upper(trim(p_storage)) <> 'N/A' THEN
        v_storage := btrim(lower(regexp_replace(regexp_replace(trim(p_storage), '[^a-zA-Z0-9\s\-]', '', 'g'), '[\s\-]+', '-', 'g')), '-');
        IF v_storage <> '' THEN
            v_suffix := v_suffix || '-' || v_storage;
        END IF;
    END IF;

    IF p_color IS NOT NULL AND trim(p_color) <> '' AND upper(trim(p_color)) <> 'N/A' THEN
        v_color := btrim(lower(regexp_replace(regexp_replace(trim(p_color), '[^a-zA-Z0-9\s\-]', '', 'g'), '[\s\-]+', '-', 'g')), '-');
        IF v_color <> '' THEN
            v_suffix := v_suffix || '-' || v_color;
        END IF;
    END IF;

    RETURN p_parent_slug || v_suffix;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.compute_variant_slug(text, text, text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.generate_variant_slug()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_parent_slug text;
    v_base_slug text;
    v_final_slug text;
    v_counter integer := 1;
BEGIN
    SELECT slug INTO v_parent_slug FROM public.product_groups WHERE id = NEW.product_group_id FOR UPDATE;
    IF v_parent_slug IS NULL THEN
        RAISE EXCEPTION 'Parent product_group with id % not found', NEW.product_group_id;
    END IF;

    v_base_slug := public.compute_variant_slug(v_parent_slug, NEW.storage, NEW.color);
    v_final_slug := v_base_slug;

    -- Sequential collision resolver loop
    LOOP
        IF NEW.id IS NOT NULL THEN
            IF NOT EXISTS (
                SELECT 1 FROM public.products 
                WHERE slug = v_final_slug AND id IS DISTINCT FROM NEW.id
            ) THEN
                EXIT;
            END IF;
        ELSE
            IF NOT EXISTS (
                SELECT 1 FROM public.products 
                WHERE slug = v_final_slug
            ) THEN
                EXIT;
            END IF;
        END IF;

        v_final_slug := v_base_slug || '-' || v_counter;
        v_counter := v_counter + 1;
    END LOOP;

    NEW.slug := v_final_slug;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.generate_variant_slug() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_generate_variant_slug ON public.products;
CREATE OR REPLACE TRIGGER trg_generate_variant_slug
    BEFORE INSERT OR UPDATE OF color, storage, product_group_id, slug ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.generate_variant_slug();

-- Cascade parent slug changes to variant slugs
CREATE OR REPLACE FUNCTION public.cascade_variant_slug_on_group_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF OLD.slug IS DISTINCT FROM NEW.slug THEN
        UPDATE public.products
        SET slug = ''
        WHERE product_group_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cascade_variant_slug_on_group_update() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_cascade_variant_slug_on_group_update ON public.product_groups;
CREATE OR REPLACE TRIGGER trg_cascade_variant_slug_on_group_update
    AFTER UPDATE OF slug ON public.product_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.cascade_variant_slug_on_group_update();


-- =========================================================
-- STOREFRONT RPC APIs (Idempotent Views Boundary)
-- =========================================================

-- 1. get_filtered_offers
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
    checkout_price numeric,
    retail_price numeric,
    msrp numeric,
    sale_price numeric,
    is_sale boolean,
    featured_deal boolean,
    featured_override boolean,
    offer_type public.offer_type,
    offer_status public.offer_status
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
        g.checkout_price,
        g.retail_price,
        g.msrp,
        g.sale_price,
        g.is_sale,
        g.featured_deal,
        g.featured_override,
        g.offer_type,
        g.offer_status
    FROM public.vw_storefront_offer_grid g
    WHERE
      -- Price range
      (p_price_min IS NULL OR g.checkout_price >= p_price_min)
      AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
      -- Search query
      AND (
          p_search_query IS NULL
          OR g.product_group_id IN (
              SELECT id FROM public.product_groups 
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          )
      )
      -- Condition (multi-select, checked via raw offers table using EXISTS)
      AND (
          p_conditions IS NULL
          OR EXISTS (
              SELECT 1 FROM public.offers o
              WHERE o.id = g.offer_id
                AND o.condition::text = ANY(p_conditions)
          )
      )
      -- Storage (multi-select, checked via raw products table using EXISTS)
      AND (
          p_storage IS NULL
          OR EXISTS (
              SELECT 1 FROM public.products p
              WHERE p.id = g.product_id
                AND p.storage = ANY(p_storage)
          )
      )
      -- Color family filter via 3NF relational check against color_dictionary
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
      -- Parent category (routing context slug, e.g. /shop/iphones)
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
      -- Sidebar category filters (multi-select)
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
      -- Brand filters (multi-select, semi-join)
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
      -- Dynamic EAV attribute filters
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
        CASE WHEN p_sort = 'price-asc'  THEN g.checkout_price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN g.checkout_price END DESC,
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


-- 2. get_facet_counts (Independent Facets)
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
    -- ----------------------------------------------------------------
    -- CONDITION COUNTS: apply all filters EXCEPT p_conditions
    -- ----------------------------------------------------------------
    condition_counts AS (
        SELECT o.condition::text AS val, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.offers o ON g.offer_id = o.id
        WHERE
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- STORAGE COUNTS: apply all filters EXCEPT p_storage
    -- ----------------------------------------------------------------
    storage_counts AS (
        SELECT p.storage AS val, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.products p ON g.product_id = p.id
        WHERE
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- COLOR FAMILY COUNTS: apply all filters EXCEPT p_filter_colors
    -- ----------------------------------------------------------------
    color_family_counts AS (
        SELECT cd.family AS val, count(DISTINCT g.offer_id) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.products p ON g.product_id = p.id
        JOIN public.color_dictionary cd ON p.color = cd.name
        WHERE
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- BRAND COUNTS: apply all filters EXCEPT p_filter_brands
    -- ----------------------------------------------------------------
    brand_counts AS (
        SELECT b.slug AS val, b.name AS brand_name, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.product_groups pg ON g.product_group_id = pg.id
        JOIN public.brands b ON pg.brand_id = b.id
        WHERE
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- CATEGORY COUNTS: apply all filters EXCEPT p_filter_categories
    -- ----------------------------------------------------------------
    category_counts AS (
        SELECT c.slug AS val, c.name AS cat_name, c.image AS cat_image, count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        JOIN public.product_group_categories pgc ON g.product_group_id = pgc.product_group_id
        JOIN public.categories c ON pgc.category_id = c.id
        WHERE
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- EAV ATTRIBUTE COUNTS: independent facet for dynamic specs
    -- ----------------------------------------------------------------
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
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- PRICE RANGE: apply all filters (fully filtered)
    -- ----------------------------------------------------------------
    -- INTENTIONAL UX: We do not apply p_price_min/max filters to the price_stats CTE so the frontend slider bounds do not shrink dynamically during selection.
    price_stats AS (
        SELECT
            COALESCE(MIN(g.checkout_price), 0) AS min_price,
            COALESCE(MAX(g.checkout_price), 0) AS max_price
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
    -- ----------------------------------------------------------------
    -- TOTAL COUNT: fully filtered result count for pagination
    -- ----------------------------------------------------------------
    total_count AS (
        SELECT count(*) AS cnt
        FROM public.vw_storefront_offer_grid g
        WHERE
          (p_price_min IS NULL OR g.checkout_price >= p_price_min)
          AND (p_price_max IS NULL OR g.checkout_price <= p_price_max)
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
    -- ----------------------------------------------------------------
    -- AGGREGATE: build the nested JSON objects
    -- ----------------------------------------------------------------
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


-- ==========================================
-- SEARCH AUTOCOMPLETE RPC
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_search_suggestions(p_query text)
RETURNS TABLE (
    id uuid,
    name text,
    slug text,
    image text
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT id, name, slug, image
    FROM public.product_groups
    WHERE is_active = true 
      AND fts @@ websearch_to_tsquery('english', p_query)
    LIMIT 5;
$$;
GRANT EXECUTE ON FUNCTION public.get_search_suggestions(text) TO authenticated, anon;

-- ==========================================
-- TOP BRANDS (BY ACTIVE INVENTORY)
-- ==========================================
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
      AND o.status = 'active' 
      AND o.quantity > 0
      AND p.is_active = true
      AND pg.is_active = true
    GROUP BY b.id
    ORDER BY COUNT(o.id) DESC
    LIMIT limit_count;
$$;
GRANT EXECUTE ON FUNCTION public.get_top_brands(int) TO authenticated, anon;