-- 20260720180000_resolve_asset_urls_in_db.sql
-- CDN resolution moves fully into the database (Decision 51); the app-side
-- resolver src/lib/utils/asset.ts (getCdnUrl) is retired. No direct table
-- selects for image resolution in the app: storefront reads go through views/RPCs.
--
-- asset_urls(text[]): array companion to asset_url(text).
-- offer_image_urls(offer_images, variant_images, product_image): the offer image
--   waterfall (offer images -> variant images -> product image -> generic), absolute.
-- vw_storefront_plp: product_images + gallery -> absolute (cascades to
--   vw_homepage_collections and get_filtered_products, which both read plp).
-- vw_storefront_bag_items + get_pdp_data: offer images via offer_image_urls.
-- vw_storefront_categories: categories projection with asset_url(image) AS image
--   (replaces the raw .from("categories") select in the app).
-- get_top_brands: now RETURNS TABLE with asset_url(logo) AS logo (was SETOF brands).
-- get_category_tree: dropped (YAGNI, no consumer; admin-prep leftover).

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
-- vw_storefront_plp (cascades to vw_homepage_collections + get_filtered_products)
-- ============================================================================
CREATE OR REPLACE VIEW public.vw_storefront_plp WITH (security_invoker = true) AS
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
    COALESCE(
        ( SELECT array_agg(DISTINCT public.asset_url(gi.img))
          FROM ( SELECT p.image AS img
                 UNION ALL
                 SELECT unnest(pvg.images)
                 FROM product_variants pvg
                 WHERE pvg.product_id = p.id AND pvg.is_active = true ) gi
          WHERE NULLIF(gi.img, ''::text) IS NOT NULL ),
        ARRAY[public.asset_url('products/generic/default.webp'::text)]
    ) AS gallery,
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
-- get_category_tree: dropped (YAGNI, no consumer)
-- ============================================================================
DROP FUNCTION IF EXISTS public.get_category_tree(uuid, integer);
