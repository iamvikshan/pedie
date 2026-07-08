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
JOIN public.product_group_categories pgc ON pg.id = pgc.product_group_id AND pgc.is_primary = true
JOIN public.categories c ON pgc.category_id = c.id
WHERE o.status = 'active'::public.offer_status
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
            'offer_id', o.id, 'sku', o.sku, 'condition', o.condition, 'battery_health', o.battery_health,
            'checkout_price', o.checkout_price, 'retail_price', o.retail_price, 'sale_price', o.sale_price,
            'is_sale', o.is_sale, 'inventory_level', o.quantity, 
            'images', COALESCE(NULLIF(o.images, '{}'::text[]), ARRAY[COALESCE(NULLIF(p.image, ''), 'products/generic/default.webp')]::text[]),
            'notes', COALESCE(o.notes, '{}'::text[]), 'includes', COALESCE(o.includes, '{}'::text[])
          ) ORDER BY o.checkout_price ASC
        )
        FROM public.offers o WHERE o.product_id = p.id AND o.status = 'active' AND o.quantity > 0
      ),
      '[]'::jsonb
    ) AS active_offers,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'product_id', sib_p.id, 'slug', sib_p.slug, 'storage', sib_p.storage, 'color', sib_p.color,
            'color_hex', sib_cd.hex_code, 'is_light', sib_cd.is_light, 'image', COALESCE(NULLIF(sib_p.image, ''), 'products/generic/default.webp'),
            'min_price', (SELECT min(sib_o.checkout_price) FROM public.offers sib_o WHERE sib_o.product_id = sib_p.id AND sib_o.status = 'active' AND sib_o.quantity > 0)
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
WHERE p.is_active = true;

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
    COALESCE(SUM(ci.quantity * o.checkout_price), 0) AS subtotal
FROM public.carts c
LEFT JOIN public.cart_items ci ON c.id = ci.cart_id
LEFT JOIN public.offers o ON ci.offer_id = o.id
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
    MIN(o.checkout_price)::numeric AS min_checkout_price,
    MAX(o.checkout_price)::numeric AS max_checkout_price
FROM public.product_groups pg
LEFT JOIN public.products p ON pg.id = p.product_group_id
LEFT JOIN public.offers o ON p.id = o.product_id AND o.status = 'active'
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
    MIN(o.checkout_price)::numeric AS min_checkout_price,
    MAX(o.checkout_price)::numeric AS max_checkout_price
FROM public.products p
JOIN public.product_groups pg ON p.product_group_id = pg.id
LEFT JOIN public.offers o ON p.id = o.product_id AND o.status = 'active'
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

REVOKE ALL ON public.vw_admin_offers_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_offers_grid TO authenticated;
