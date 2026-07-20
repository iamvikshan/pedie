-- 20260720180000_resolve_asset_urls_in_db.sql
-- CDN resolution moves fully into the database (Decision 51); the app-side
-- resolver src/lib/utils/asset.ts (getCdnUrl) is retired. Storefront reads go
-- through cdn-resolving views/RPCs; no raw table selects for image resolution.
--
-- asset_urls(text[]) + offer_image_urls(offer, variant, product): the offer
--   image waterfall (offer images -> variant images -> product image -> generic),
--   never mixing tiers. This is the PDP carousel source (get_pdp_data offers).
-- vw_storefront_plp: product_images -> absolute (single card thumbnail). The
--   redundant gallery column is dropped (a PDP concept with no plp consumer; the
--   real gallery is get_pdp_data.offers[].images). Cascades: vw_homepage_collections
--   and get_filtered_products are recreated without gallery.
-- vw_storefront_bag_items + get_pdp_data: offer images via offer_image_urls.
-- vw_storefront_categories view + get_top_brands (resolved logo) replace raw reads.
-- get_category_tree dropped (YAGNI, no consumer).

-- ============================================================================
-- Array + waterfall helpers
-- ============================================================================
CREATE OR REPLACE FUNCTION public.asset_urls(p_keys text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
    SELECT CASE
        WHEN p_keys IS NULL THEN NULL
        ELSE array(SELECT public.asset_url(k) FROM unnest(p_keys) AS k)
    END
$function$;
GRANT EXECUTE ON FUNCTION public.asset_urls(text[]) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.offer_image_urls(p_offer_images text[], p_variant_images text[], p_product_image text)
RETURNS text[]
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
    SELECT public.asset_urls(COALESCE(
        NULLIF(p_offer_images, '{}'::text[]),
        NULLIF(p_variant_images, '{}'::text[]),
        NULLIF(ARRAY[p_product_image]::text[], ARRAY[''::text]),
        ARRAY['products/generic/default.webp'::text]
    ))
$function$;
GRANT EXECUTE ON FUNCTION public.offer_image_urls(text[], text[], text) TO anon, authenticated, service_role;

-- ============================================================================
-- vw_storefront_plp (gallery dropped). Cascade drops vw_homepage_collections,
-- recreated below. get_filtered_products (a function) is recreated further down.
-- ============================================================================
DROP VIEW IF EXISTS public.vw_storefront_plp CASCADE;
CREATE VIEW public.vw_storefront_plp WITH (security_invoker = true) AS
SELECT p.id AS product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    ARRAY[public.asset_url(COALESCE(NULLIF(p.image, ''::text), min(NULLIF(pv.images[1], ''::text)), 'products/generic/default.webp'::text))] AS product_images,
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

-- ============================================================================
-- vw_homepage_collections (recreated after the cascade drop; no gallery key)
-- ============================================================================
CREATE VIEW public.vw_homepage_collections WITH (security_invoker = true) AS
SELECT col.id AS collection_id,
    col.title,
    col.slug,
    col.description,
    col.type,
    col.placement,
    col.display_order,
    col.max_items,
    col.starts_at,
    col.ends_at,
    col.show_timer,
    col.badge_text,
    COALESCE(res.items, '[]'::jsonb) AS items,
    COALESCE(res.item_count, 0::bigint) AS item_count
   FROM collections col
     LEFT JOIN LATERAL ( SELECT jsonb_agg(sub.item_card ORDER BY sub.rn) AS items,
            count(sub.product_id) AS item_count
           FROM ( SELECT jsonb_build_object('product_id', plp.product_id, 'product_name', plp.product_name, 'product_slug', plp.product_slug, 'product_images', plp.product_images, 'brand_name', plp.brand_name, 'brand_slug', plp.brand_slug, 'category_name', plp.category_name, 'category_slug', plp.category_slug, 'price_min', plp.price_min, 'price_max', plp.price_max, 'offer_count', plp.offer_count, 'conditions', plp.conditions, 'representative_price', plp.representative_price, 'discount_badge', plp.discount_badge, 'in_stock', plp.in_stock) AS item_card,
                    plp.product_id,
                    row_number() OVER (ORDER BY (
                        CASE
                            WHEN col.type = 'manual'::collection_type THEN ci.display_order
                            ELSE 0
                        END), plp.representative_price, plp.product_id) AS rn
                   FROM collection_items ci
                     JOIN vw_storefront_plp plp ON ci.product_id = plp.product_id
                  WHERE ci.collection_id = col.id AND col.type = 'manual'::collection_type
                UNION ALL
                 SELECT jsonb_build_object('product_id', plp.product_id, 'product_name', plp.product_name, 'product_slug', plp.product_slug, 'product_images', plp.product_images, 'brand_name', plp.brand_name, 'brand_slug', plp.brand_slug, 'category_name', plp.category_name, 'category_slug', plp.category_slug, 'price_min', plp.price_min, 'price_max', plp.price_max, 'offer_count', plp.offer_count, 'conditions', plp.conditions, 'representative_price', plp.representative_price, 'discount_badge', plp.discount_badge, 'in_stock', plp.in_stock) AS item_card,
                    plp.product_id,
                    row_number() OVER (ORDER BY plp.representative_price, plp.product_id) AS rn
                   FROM vw_storefront_plp plp
                  WHERE (col.type = ANY (ARRAY['automatic'::collection_type, 'flash_sale'::collection_type])) AND (col.auto_rules IS NULL OR ((col.auto_rules ->> 'has_discount'::text)::boolean) IS DISTINCT FROM true OR plp.discount_badge IS NOT NULL)) sub
          WHERE sub.rn <= COALESCE(col.max_items, 12)) res ON true
  WHERE col.is_active = true AND (col.starts_at IS NULL OR col.starts_at <= now()) AND (col.ends_at IS NULL OR col.ends_at >= now())
  ORDER BY col.display_order;
GRANT SELECT ON public.vw_homepage_collections TO authenticated, anon;

-- ============================================================================
-- vw_storefront_bag_items
-- ============================================================================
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
    public.offer_image_urls(off.images, pv.images, p.image) AS offer_images,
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

-- ============================================================================
-- vw_storefront_categories (replaces raw categories select in the app)
-- ============================================================================
CREATE OR REPLACE VIEW public.vw_storefront_categories WITH (security_invoker = true) AS
SELECT
    c.id,
    c.name,
    c.slug,
    c.description,
    public.asset_url(c.image) AS image,
    c.parent_id,
    c.is_active,
    c.sort_order,
    c.show_in_nav,
    c.created_at,
    c.updated_at
FROM public.categories c;
GRANT SELECT ON public.vw_storefront_categories TO authenticated, anon;

-- ============================================================================
-- get_pdp_data
-- ============================================================================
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
        'image', public.asset_url(p.image),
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
                        'image', public.asset_url(COALESCE(
                            NULLIF(pv.images[1], ''),
                            p.image,
                            'products/generic/default.webp'
                        )),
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
                                        'images', public.offer_image_urls(o.images, pv.images, p.image),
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

-- ============================================================================
-- get_top_brands -> RETURNS TABLE with resolved logo (was SETOF brands)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_top_brands(integer);
CREATE FUNCTION public.get_top_brands(limit_count integer DEFAULT 6)
RETURNS TABLE(
    id uuid,
    name text,
    slug text,
    logo text,
    website text,
    is_active boolean,
    sort_order integer,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
    SELECT b.id, b.name, b.slug, public.asset_url(b.logo) AS logo, b.website, b.is_active, b.sort_order, b.created_at, b.updated_at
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
$function$;
GRANT EXECUTE ON FUNCTION public.get_top_brands(integer) TO anon, authenticated, service_role;

-- ============================================================================
-- get_filtered_products (recreated without gallery; reads the rebuilt plp)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_filtered_products(text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, boolean, text, integer, integer, text);
CREATE OR REPLACE FUNCTION public.get_filtered_products(p_category_slug text DEFAULT NULL::text, p_filter_categories text[] DEFAULT NULL::text[], p_filter_brands text[] DEFAULT NULL::text[], p_filter_colors text[] DEFAULT NULL::text[], p_conditions text[] DEFAULT NULL::text[], p_storage text[] DEFAULT NULL::text[], p_attributes jsonb DEFAULT NULL::jsonb, p_price_min numeric DEFAULT NULL::numeric, p_price_max numeric DEFAULT NULL::numeric, p_has_discount boolean DEFAULT NULL::boolean, p_sort text DEFAULT 'newest'::text, p_limit integer DEFAULT 25, p_offset integer DEFAULT 0, p_search_query text DEFAULT NULL::text)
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
$function$;
GRANT EXECUTE ON FUNCTION public.get_filtered_products(text, text[], text[], text[], text[], text[], jsonb, numeric, numeric, boolean, text, integer, integer, text) TO anon, authenticated, service_role;

-- ============================================================================
-- get_category_tree: dropped (YAGNI, no consumer)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_category_tree(uuid, integer);
