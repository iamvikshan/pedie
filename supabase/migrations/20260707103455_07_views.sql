-- 1. Reviews Stats View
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

-- 2. Storefront Offer Grid View
DROP VIEW IF EXISTS public.vw_storefront_offer_grid CASCADE;
CREATE OR REPLACE VIEW public.vw_storefront_offer_grid
WITH (security_invoker = false) AS
SELECT 
    o.id AS offer_id,
    o.sku,
    o.product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    o.condition,
    p.storage,
    p.color,
    p.product_group_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    pg.slug AS product_group_slug,
    c.name AS category_name,
    c.slug AS category_slug,
    COALESCE(
        NULLIF(o.images, '{}'::text[]),
        ARRAY[COALESCE(NULLIF(p.image, ''), 'products/generic/default.webp')]::text[]
    ) AS offer_images,
    o.msrp,
    o.list_price,
    o.is_active,
    o.offer_type,
    o.source_url,
    -- Computed pricing fields (resolving V-003 / F-001)
    p_calc.price,
    pct_calc.discount_pct,
    pct_calc.market_savings_pct,
    badge_calc.primary_badge_type,
    badge_calc.primary_badge_pct,
    -- Projected auto-promotion validity fields
    promo.valid_from,
    promo.valid_through
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
JOIN public.product_group_categories pgc ON pg.id = pgc.product_group_id AND pgc.is_primary = true
JOIN public.categories c ON pgc.category_id = c.id
-- Left join with auto-promotions (where discount_code is null and currently valid)
LEFT JOIN public.offer_promotions op ON o.id = op.offer_id
LEFT JOIN public.promotions promo ON op.promotion_id = promo.id 
     AND promo.is_active = true 
     AND promo.discount_code IS NULL 
     AND now() BETWEEN promo.valid_from AND promo.valid_through
-- Lateral calculations
LEFT JOIN LATERAL (
    SELECT GREATEST(COALESCE(
        CASE 
            WHEN promo.discount_type = 'percentage' THEN o.list_price - (o.list_price * promo.discount_value / 100)
            WHEN promo.discount_type = 'fixed_amount' THEN o.list_price - promo.discount_value
            ELSE o.list_price 
        END,
        o.list_price
    ), 0)::numeric AS price
) p_calc ON true
LEFT JOIN LATERAL (
    SELECT 
        CASE 
            WHEN promo.id IS NOT NULL THEN
                CASE 
                    WHEN promo.discount_type = 'percentage' THEN ROUND(promo.discount_value)
                    WHEN promo.discount_type = 'fixed_amount' AND o.list_price > 0 THEN ROUND((promo.discount_value / o.list_price) * 100)
                    ELSE 0
                END
            ELSE 0
        END::integer AS discount_pct,
        CASE 
            WHEN o.msrp > 0 AND o.msrp > p_calc.price THEN 
                ROUND(((o.msrp - p_calc.price) / o.msrp) * 100)
            ELSE 0 
        END::integer AS market_savings_pct
) pct_calc ON true
LEFT JOIN LATERAL (
    SELECT 
        CASE 
            WHEN pct_calc.discount_pct > 0 THEN 'sale'
            WHEN pct_calc.market_savings_pct > 0 THEN 'savings'
            ELSE NULL
        END::text AS primary_badge_type,
        CASE 
            WHEN pct_calc.discount_pct > 0 THEN pct_calc.discount_pct
            ELSE pct_calc.market_savings_pct
        END::integer AS primary_badge_pct
) badge_calc ON true
WHERE o.is_active = true
  AND o.quantity > 0
  AND p.is_active = true
  AND pg.is_active = true
  AND b.is_active = true;

GRANT SELECT ON public.vw_storefront_offer_grid TO authenticated, anon;

-- 3. Storefront Product Detail Page View
DROP VIEW IF EXISTS public.vw_storefront_pdp CASCADE;
CREATE OR REPLACE VIEW public.vw_storefront_pdp
WITH (security_invoker = true) AS
SELECT
    p.id AS product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    p.seo_title,
    p.seo_description,
    p.storage,
    p.color,
    cd.hex_code AS color_hex,
    cd.is_light AS color_is_light,
    p.image AS product_image,
    pg.name AS product_group_name,
    pg.slug AS product_group_slug,
    pg.description AS group_description,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.name AS category_name,
    c.slug AS category_slug,
    p.product_group_id,
    rs.average_rating,
    rs.total_reviews,
    COALESCE(
      (
        SELECT jsonb_agg(jsonb_build_object('label', a.name, 'value', COALESCE(ao.option_value, pav.text_value)))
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
            'offer_id', o_sub.id, 
            'sku', o_sub.sku, 
            'condition', o_sub.condition, 
            'battery_health', o_sub.battery_health,
            'list_price', o_sub.list_price, 
            'msrp', o_sub.msrp, 
            'inventory_level', o_sub.quantity, 
            'images', COALESCE(NULLIF(o_sub.images, '{}'::text[]), ARRAY[COALESCE(NULLIF(p.image, ''), 'products/generic/default.webp')]::text[]),
            'notes', COALESCE(o_sub.notes, '{}'::text[]), 
            'includes', COALESCE(o_sub.includes, '{}'::text[]),
            'is_active', o_sub.is_active,
            'offer_type', o_sub.offer_type,
            'source_url', o_sub.source_url,
            -- Calculated values using rules engine
            'price', p_sub.price,
            'discount_pct', pct_sub.discount_pct,
            'market_savings_pct', pct_sub.market_savings_pct,
            'primary_badge_type', badge_sub.primary_badge_type,
            'primary_badge_pct', badge_sub.primary_badge_pct,
            'valid_from', promo_sub.valid_from,
            'valid_through', promo_sub.valid_through
          ) ORDER BY p_sub.price ASC
        )
        FROM public.offers o_sub
        LEFT JOIN public.offer_promotions op_sub ON o_sub.id = op_sub.offer_id
        LEFT JOIN public.promotions promo_sub ON op_sub.promotion_id = promo_sub.id 
             AND promo_sub.is_active = true 
             AND promo_sub.discount_code IS NULL 
             AND now() BETWEEN promo_sub.valid_from AND promo_sub.valid_through
        LEFT JOIN LATERAL (
            SELECT GREATEST(COALESCE(
                CASE 
                    WHEN promo_sub.discount_type = 'percentage' THEN o_sub.list_price - (o_sub.list_price * promo_sub.discount_value / 100)
                    WHEN promo_sub.discount_type = 'fixed_amount' THEN o_sub.list_price - promo_sub.discount_value
                    ELSE o_sub.list_price 
                END,
                o_sub.list_price
            ), 0)::numeric AS price
        ) p_sub ON true
        LEFT JOIN LATERAL (
            SELECT 
                CASE 
                    WHEN promo_sub.id IS NOT NULL THEN
                        CASE 
                            WHEN promo_sub.discount_type = 'percentage' THEN ROUND(promo_sub.discount_value)
                            WHEN promo_sub.discount_type = 'fixed_amount' AND o_sub.list_price > 0 THEN ROUND((promo_sub.discount_value / o_sub.list_price) * 100)
                            ELSE 0
                        END
                    ELSE 0
                END::integer AS discount_pct,
                CASE 
                    WHEN o_sub.msrp > 0 AND o_sub.msrp > p_sub.price THEN 
                        ROUND(((o_sub.msrp - p_sub.price) / o_sub.msrp) * 100)
                    ELSE 0 
                END::integer AS market_savings_pct
        ) pct_sub ON true
        LEFT JOIN LATERAL (
            SELECT 
                CASE 
                    WHEN pct_sub.discount_pct > 0 THEN 'sale'
                    WHEN pct_sub.market_savings_pct > 0 THEN 'savings'
                    ELSE NULL
                END::text AS primary_badge_type,
                CASE 
                    WHEN pct_sub.discount_pct > 0 THEN pct_sub.discount_pct
                    ELSE pct_sub.market_savings_pct
                END::integer AS primary_badge_pct
        ) badge_sub ON true
        WHERE o_sub.product_id = p.id AND o_sub.is_active = true AND o_sub.quantity > 0
      ),
      '[]'::jsonb
    ) AS active_offers,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'product_id', sib_p.id, 'slug', sib_p.slug, 'storage', sib_p.storage, 'color', sib_p.color,
            'color_hex', sib_cd.hex_code, 'is_light', sib_cd.is_light, 'image', COALESCE(NULLIF(sib_p.image, ''), 'products/generic/default.webp'),
            'min_price', (
               SELECT min(p_sub.price) 
               FROM public.offers sib_o 
               LEFT JOIN public.offer_promotions op_sub ON sib_o.id = op_sub.offer_id
               LEFT JOIN public.promotions promo_sub ON op_sub.promotion_id = promo_sub.id 
                    AND promo_sub.is_active = true 
                    AND promo_sub.discount_code IS NULL 
                    AND now() BETWEEN promo_sub.valid_from AND promo_sub.valid_through
               LEFT JOIN LATERAL (
                   SELECT GREATEST(COALESCE(
                       CASE 
                           WHEN promo_sub.discount_type = 'percentage' THEN sib_o.list_price - (sib_o.list_price * promo_sub.discount_value / 100)
                           WHEN promo_sub.discount_type = 'fixed_amount' THEN sib_o.list_price - promo_sub.discount_value
                           ELSE sib_o.list_price 
                       END,
                       sib_o.list_price
                   ), 0)::numeric AS price
               ) p_sub ON true
               WHERE sib_o.product_id = sib_p.id AND sib_o.is_active = true AND sib_o.quantity > 0
            )
          )
        )
        FROM public.products sib_p
        LEFT JOIN public.color_dictionary sib_cd ON sib_p.color = sib_cd.name
        WHERE sib_p.product_group_id = p.product_group_id AND sib_p.is_active = true
      ),
      '[]'::jsonb
    ) AS sibling_variants
FROM public.products p
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
JOIN public.product_group_categories pgc ON pg.id = pgc.product_group_id AND pgc.is_primary = true
JOIN public.categories c ON pgc.category_id = c.id
LEFT JOIN public.color_dictionary cd ON p.color = cd.name
LEFT JOIN public.vw_product_reviews_stats rs ON pg.id = rs.product_group_id
WHERE p.is_active = true
  AND pg.is_active = true
  AND b.is_active = true;

GRANT SELECT ON public.vw_storefront_pdp TO authenticated, anon;

-- 4. Storefront Cart Items View
DROP VIEW IF EXISTS public.vw_storefront_cart_items CASCADE;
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

GRANT SELECT ON public.vw_storefront_cart_items TO authenticated, anon;

-- 5. Cart Totals View
DROP VIEW IF EXISTS public.vw_cart_totals CASCADE;
CREATE OR REPLACE VIEW public.vw_cart_totals WITH (security_invoker = true) AS
SELECT
    c.id AS cart_id,
    c.user_id,
    COALESCE(SUM(ci.quantity * g.price), 0) AS subtotal
FROM public.carts c
LEFT JOIN public.cart_items ci ON c.id = ci.cart_id
LEFT JOIN public.vw_storefront_offer_grid g ON ci.offer_id = g.offer_id
GROUP BY c.id, c.user_id;

GRANT SELECT ON public.vw_cart_totals TO authenticated;

-- 6. Administrative Inventory Grid View
DROP VIEW IF EXISTS public.vw_admin_inventory_grid CASCADE;
CREATE OR REPLACE VIEW public.vw_admin_inventory_grid 
WITH (security_invoker = true) AS
SELECT 
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    pg.is_active,
    COUNT(DISTINCT p.id)::integer AS total_variants,
    COUNT(o.id)::integer AS total_offers,
    COALESCE(SUM(o.quantity), 0)::integer AS total_physical_stock,
    COALESCE(SUM(o.landed_cost * o.quantity), 0)::numeric AS total_capital_invested,
    MIN(o.list_price)::numeric AS min_checkout_price,
    MAX(o.list_price)::numeric AS max_checkout_price
FROM public.product_groups pg
LEFT JOIN public.products p ON pg.id = p.product_group_id
LEFT JOIN public.offers o ON p.id = o.product_id AND o.is_active = true
WHERE public.is_admin()
GROUP BY pg.id, pg.name, pg.slug, pg.is_active;

REVOKE ALL ON public.vw_admin_inventory_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_inventory_grid TO authenticated;

-- 7. Administrative Products Grid View
DROP VIEW IF EXISTS public.vw_admin_products_grid CASCADE;
CREATE OR REPLACE VIEW public.vw_admin_products_grid 
WITH (security_invoker = true) AS
SELECT 
    p.id AS product_id,
    p.product_group_id,
    pg.name AS group_name,
    p.name AS variant_name,
    p.slug AS variant_slug,
    p.storage,
    p.color,
    p.is_active,
    COUNT(o.id)::integer AS total_offers,
    COALESCE(SUM(o.quantity), 0)::integer AS total_stock,
    MIN(o.list_price)::numeric AS min_checkout_price,
    MAX(o.list_price)::numeric AS max_checkout_price
FROM public.products p
JOIN public.product_groups pg ON p.product_group_id = pg.id
LEFT JOIN public.offers o ON p.id = o.product_id AND o.is_active = true
WHERE public.is_admin()
GROUP BY p.id, p.product_group_id, pg.name, p.name, p.slug, p.storage, p.color, p.is_active;

REVOKE ALL ON public.vw_admin_products_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_products_grid TO authenticated;

-- 8. Administrative Offers Grid View
DROP VIEW IF EXISTS public.vw_admin_offers_grid CASCADE;
CREATE OR REPLACE VIEW public.vw_admin_offers_grid 
WITH (security_invoker = true) AS
SELECT 
    o.id AS offer_id,
    o.sku,
    o.product_id,
    o.condition,
    o.battery_health,
    o.landed_cost,
    o.list_price AS retail_price,
    o.list_price AS sale_price,
    o.msrp,
    o.list_price AS checkout_price,
    false AS is_sale,
    false AS featured_deal,
    false AS featured_override,
    COALESCE(o.images, '{}'::text[]) AS offer_images,
    o.quantity AS inventory_level,
    CASE WHEN o.is_active THEN 'active' ELSE 'draft' END::text AS offer_status,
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
        WHEN o.list_price > 0 AND o.landed_cost IS NOT NULL THEN 
            ROUND(((o.list_price - o.landed_cost) / o.list_price) * 100, 2)
        ELSE 0 
    END AS gross_margin_pct
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
LEFT JOIN public.color_dictionary cd ON p.color = cd.name
WHERE public.is_admin();

REVOKE ALL ON public.vw_admin_offers_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_offers_grid TO authenticated;
