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
LEFT JOIN LATERAL (
    SELECT p.*
    FROM public.offer_promotions op
    JOIN public.promotions p ON op.promotion_id = p.id
    WHERE op.offer_id = o.id
      AND p.is_active = true
      AND p.discount_code IS NULL
      AND now() BETWEEN p.valid_from AND p.valid_through
    ORDER BY p.discount_value DESC
    LIMIT 1
) promo ON true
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
                    WHEN promo.discount_type = 'percentage' THEN LEAST(ROUND(promo.discount_value), 100)
                    WHEN promo.discount_type = 'fixed_amount' AND o.list_price > 0 THEN LEAST(ROUND((promo.discount_value / o.list_price) * 100), 100)
                    ELSE 0
                END
            ELSE 0
        END::integer AS discount_pct,
        CASE 
            WHEN o.msrp > 0 AND o.msrp > p_calc.price THEN 
                LEAST(ROUND(((o.msrp - p_calc.price) / o.msrp) * 100), 100)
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
        LEFT JOIN LATERAL (
            SELECT p_promo.*
            FROM public.offer_promotions op_sub
            JOIN public.promotions p_promo ON op_sub.promotion_id = p_promo.id
            WHERE op_sub.offer_id = o_sub.id
              AND p_promo.is_active = true
              AND p_promo.discount_code IS NULL
              AND now() BETWEEN p_promo.valid_from AND p_promo.valid_through
            ORDER BY p_promo.discount_value DESC
            LIMIT 1
        ) promo_sub ON true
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
                            WHEN promo_sub.discount_type = 'percentage' THEN LEAST(ROUND(promo_sub.discount_value), 100)
                            WHEN promo_sub.discount_type = 'fixed_amount' AND o_sub.list_price > 0 THEN LEAST(ROUND((promo_sub.discount_value / o_sub.list_price) * 100), 100)
                            ELSE 0
                        END
                    ELSE 0
                END::integer AS discount_pct,
                CASE 
                    WHEN o_sub.msrp > 0 AND o_sub.msrp > p_sub.price THEN 
                        LEAST(ROUND(((o_sub.msrp - p_sub.price) / o_sub.msrp) * 100), 100)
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
               SELECT min(p_sib.price) 
               FROM public.offers sib_o 
               LEFT JOIN LATERAL (
                   SELECT p_promo.*
                   FROM public.offer_promotions op_sub
                   JOIN public.promotions p_promo ON op_sub.promotion_id = p_promo.id
                   WHERE op_sub.offer_id = sib_o.id
                     AND p_promo.is_active = true
                     AND p_promo.discount_code IS NULL
                     AND now() BETWEEN p_promo.valid_from AND p_promo.valid_through
                   ORDER BY p_promo.discount_value DESC
                   LIMIT 1
               ) promo_sub ON true
               LEFT JOIN LATERAL (
                   SELECT GREATEST(COALESCE(
                       CASE 
                           WHEN promo_sub.discount_type = 'percentage' THEN sib_o.list_price - (sib_o.list_price * promo_sub.discount_value / 100)
                           WHEN promo_sub.discount_type = 'fixed_amount' THEN sib_o.list_price - promo_sub.discount_value
                           ELSE sib_o.list_price 
                       END,
                       sib_o.list_price
                   ), 0)::numeric AS price
               ) p_sib ON true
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

-- 4. Storefront Active Order Items View
DROP VIEW IF EXISTS public.vw_storefront_active_order_items CASCADE;
CREATE OR REPLACE VIEW public.vw_storefront_active_order_items
WITH (security_invoker = true) AS
SELECT 
    oi.id AS order_item_id,
    oi.order_id,
    oi.quantity,
    oi.created_at AS added_at,
    oi.updated_at AS item_updated_at,
    g.*
FROM public.order_items oi
JOIN public.orders o ON oi.order_id = o.id
LEFT JOIN public.vw_storefront_offer_grid g ON oi.offer_id = g.offer_id
WHERE o.status = 'draft'::public.order_status;

GRANT SELECT ON public.vw_storefront_active_order_items TO authenticated, anon;

-- 5. Active Order Totals View
DROP VIEW IF EXISTS public.vw_active_order_totals CASCADE;
CREATE OR REPLACE VIEW public.vw_active_order_totals WITH (security_invoker = true) AS
WITH base_totals AS (
    SELECT
        o.id AS order_id,
        o.user_id,
        o.sid,
        o.promotion_id,
        COALESCE(SUM(oi.quantity * g.price), 0) AS subtotal,
        COALESCE(SUM(CASE WHEN g.offer_type = 'preorder' THEN ROUND(g.price * CASE WHEN g.price >= 70000 THEN 0.1 ELSE 0.05 END) * oi.quantity ELSE 0 END), 0) AS deposit_amount,
        0 AS shipping_cost
    FROM public.orders o
    LEFT JOIN public.order_items oi ON o.id = oi.order_id
    LEFT JOIN public.vw_storefront_offer_grid g ON oi.offer_id = g.offer_id
    WHERE o.status = 'draft'::public.order_status
    GROUP BY o.id, o.user_id, o.sid, o.promotion_id
)
SELECT
    bt.order_id,
    bt.user_id,
    bt.sid,
    bt.subtotal,
    bt.deposit_amount,
    bt.shipping_cost,
    COALESCE(LEAST(
        CASE 
            WHEN p.discount_type = 'percentage' THEN (bt.subtotal * p.discount_value / 100.0)
            WHEN p.discount_type = 'fixed_amount' THEN p.discount_value
            ELSE 0
        END, 
        bt.subtotal
    ), 0) AS discount_total,
    GREATEST(0, bt.subtotal - COALESCE(LEAST(
        CASE 
            WHEN p.discount_type = 'percentage' THEN (bt.subtotal * p.discount_value / 100.0)
            WHEN p.discount_type = 'fixed_amount' THEN p.discount_value
            ELSE 0
        END, 
        bt.subtotal
    ), 0) - bt.deposit_amount) AS balance_due
FROM base_totals bt
LEFT JOIN public.promotions p ON bt.promotion_id = p.id;

GRANT SELECT ON public.vw_active_order_totals TO authenticated, anon;

-- 5b. Order SEO JSON-LD View
DROP VIEW IF EXISTS public.vw_order_seo_jsonld CASCADE;
CREATE OR REPLACE VIEW public.vw_order_seo_jsonld
WITH (security_invoker = true) AS
SELECT
    o.id AS order_id,
    jsonb_build_object(
        '@context', 'https://schema.org',
        '@type', 'Order',
        'merchant', jsonb_build_object(
            '@type', 'Organization',
            'name', 'Pedie',
            'url', 'https://pedie.tech'
        ),
        'orderNumber', o.order_number,
        'orderDate', o.created_at,
        'orderStatus', CASE o.status
            WHEN 'draft' THEN 'https://schema.org/OrderDraft'
            WHEN 'abandoned' THEN 'https://schema.org/OrderCancelled'
            WHEN 'payment_due' THEN 'https://schema.org/OrderPaymentDue'
            WHEN 'processing' THEN 'https://schema.org/OrderProcessing'
            WHEN 'fulfilled' THEN 'https://schema.org/OrderDelivered'
            WHEN 'cancelled' THEN 'https://schema.org/OrderCancelled'
            WHEN 'refunded' THEN 'https://schema.org/OrderReturned'
            ELSE 'https://schema.org/OrderPaymentDue'
        END,
        'priceCurrency', o.currency,
        'price', o.total_amount,
        'acceptedOffer', COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        '@type', 'Offer',
                        'price', oi.unit_price,
                        'priceCurrency', o.currency,
                        'eligibleQuantity', jsonb_build_object(
                            '@type', 'QuantitativeValue',
                            'value', oi.quantity
                        ),
                        'itemOffered', jsonb_build_object(
                            '@type', 'Product',
                            'name', pg.name,
                            'sku', off.sku,
                            'image', COALESCE(off.images[1], '')
                        )
                    )
                )
                FROM public.order_items oi
                JOIN public.offers off ON oi.offer_id = off.id
                JOIN public.products p ON off.product_id = p.id
                JOIN public.product_groups pg ON p.product_group_id = pg.id
                WHERE oi.order_id = o.id
            ),
            '[]'::jsonb
        ),
        'customer', jsonb_build_object(
            '@type', 'Person',
            'email', COALESCE(o.contact_email, ''),
            'telephone', COALESCE(o.contact_phone, '')
        ),
        'shippingAddress', CASE
            WHEN o.shipping_address IS NOT NULL THEN jsonb_build_object(
                '@type', 'PostalAddress',
                'name', o.shipping_address->>'recipient_name',
                'telephone', o.shipping_address->>'recipient_phone',
                'streetAddress', o.shipping_address->>'road_or_street',
                'addressLocality', o.shipping_address->>'city_or_town',
                'addressRegion', o.shipping_address->>'county',
                'addressCountry', COALESCE(o.shipping_address->>'address_country', 'KE'),
                'description', o.shipping_address->>'landmark'
            )
            ELSE NULL
        END,
        'billingAddress', CASE
            WHEN o.billing_address IS NOT NULL THEN jsonb_build_object(
                '@type', 'PostalAddress',
                'name', o.billing_address->>'recipient_name',
                'telephone', o.billing_address->>'recipient_phone',
                'streetAddress', o.billing_address->>'road_or_street',
                'addressLocality', o.billing_address->>'city_or_town',
                'addressRegion', o.billing_address->>'county',
                'addressCountry', COALESCE(o.billing_address->>'address_country', 'KE'),
                'description', o.billing_address->>'landmark'
            )
            ELSE NULL
        END,
        'discount', CASE
            WHEN o.discount_amount > 0 THEN jsonb_build_object(
                '@type', 'MonetaryAmount',
                'value', o.discount_amount,
                'currency', o.currency
            )
            ELSE NULL
        END,
        'paymentMethod', CASE o.payment_method
            WHEN 'mpesa' THEN 'M-Pesa'
            WHEN 'paypal' THEN 'PayPal'
            ELSE o.payment_method::text
        END
    ) AS jsonld
FROM public.orders o;

GRANT SELECT ON public.vw_order_seo_jsonld TO authenticated, anon;

-- 5c. Product SEO JSON-LD View
DROP VIEW IF EXISTS public.vw_product_seo_jsonld CASCADE;
CREATE OR REPLACE VIEW public.vw_product_seo_jsonld
WITH (security_invoker = true) AS
SELECT
    p.id AS product_id,
    p.slug AS product_slug,
    pg.id AS product_group_id,
    jsonb_build_object(
        '@context', 'https://schema.org',
        '@type', 'Product',
        'name', pg.name,
        'description', COALESCE(pg.description, ''),
        'image', 'https://stuff.pedie.tech/' || COALESCE(
            (SELECT off.images[1]
             FROM public.offers off
             WHERE off.product_id = p.id
               AND off.status = 'active'
               AND off.is_active = true
             ORDER BY off.list_price ASC
             LIMIT 1),
            p.image,
            ''
        ),
        'sku', (SELECT off.sku
                FROM public.offers off
                WHERE off.product_id = p.id
                  AND off.status = 'active'
                ORDER BY off.list_price ASC
                LIMIT 1),
        'brand', jsonb_build_object(
            '@type', 'Brand',
            'name', b.name
        ),
        'additionalProperty', jsonb_build_array(
            jsonb_build_object(
                '@type', 'PropertyValue',
                'name', 'Storage',
                'value', p.storage
            ),
            jsonb_build_object(
                '@type', 'PropertyValue',
                'name', 'Color',
                'value', p.color
            )
        ),
        'offers', COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    '@type', 'Offer',
                    'url', 'https://pedie.tech/products/' || p.slug,
                    'sku', off.sku,
                    'price', off.list_price,
                    'priceCurrency', 'KES',
                    'availability', CASE
                        WHEN off.quantity > 0
                            THEN 'https://schema.org/InStock'
                        ELSE 'https://schema.org/OutOfStock'
                    END,
                    'itemCondition', CASE off.condition
                        WHEN 'new' THEN 'https://schema.org/NewCondition'
                        WHEN 'premium' THEN 'https://schema.org/RefurbishedCondition'
                        WHEN 'excellent' THEN 'https://schema.org/RefurbishedCondition'
                        WHEN 'good' THEN 'https://schema.org/RefurbishedCondition'
                        WHEN 'acceptable' THEN 'https://schema.org/RefurbishedCondition'
                        WHEN 'for_parts' THEN 'https://schema.org/DamagedCondition'
                        ELSE 'https://schema.org/UsedCondition'
                    END,
                    'seller', jsonb_build_object(
                        '@type', 'Organization',
                        'name', 'Pedie'
                    )
                )
                ORDER BY off.list_price ASC
            )
            FROM public.offers off
            WHERE off.product_id = p.id
              AND off.status = 'active'
              AND off.is_active = true
            ),
            '[]'::jsonb
        ),
        'aggregateRating', CASE
            WHEN COALESCE(pg.review_count, 0) > 0 THEN
                jsonb_build_object(
                    '@type', 'AggregateRating',
                    'ratingValue', pg.average_rating,
                    'reviewCount', pg.review_count,
                    'bestRating', 5
                )
            ELSE NULL
        END
    ) AS jsonld
FROM public.products p
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
WHERE p.is_active = true;

GRANT SELECT ON public.vw_product_seo_jsonld TO authenticated, anon;

-- 5d. Category SEO JSON-LD View
DROP VIEW IF EXISTS public.vw_category_seo_jsonld CASCADE;
CREATE OR REPLACE VIEW public.vw_category_seo_jsonld
WITH (security_invoker = true) AS
WITH RECURSIVE ancestry AS (
    -- Anchor: the category itself
    SELECT
        c.id AS leaf_id,
        c.id,
        c.name,
        c.slug,
        c.parent_id,
        1 AS depth
    FROM public.categories c

    UNION ALL

    -- Recursive: walk up to parent
    SELECT
        a.leaf_id,
        c.id,
        c.name,
        c.slug,
        c.parent_id,
        a.depth + 1
    FROM public.categories c
    JOIN ancestry a ON a.parent_id = c.id
),
breadcrumb_agg AS (
    SELECT
        leaf_id AS category_id,
        -- Home link + category chain
        jsonb_build_array(
            jsonb_build_object(
                '@type', 'ListItem',
                'position', 1,
                'name', 'Home',
                'item', 'https://pedie.tech'
            )
        ) || COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    '@type', 'ListItem',
                    'position', item_row.pos,
                    'name', item_row.name,
                    'item', 'https://pedie.tech/shop/' || item_row.slug
                )
                ORDER BY item_row.depth DESC
             )
             FROM (
                 SELECT 
                     a.name, 
                     a.slug,
                     a.depth,
                     row_number() OVER (ORDER BY a.depth DESC) + 1 AS pos
                 FROM ancestry a
                 WHERE a.leaf_id = ancestry.leaf_id
             ) item_row),
            '[]'::jsonb
        ) AS elements
    FROM ancestry
    WHERE parent_id IS NULL  -- only process at the root anchor
    GROUP BY leaf_id
)
SELECT
    c.id AS category_id,
    c.slug AS category_slug,
    jsonb_build_object(
        '@context', 'https://schema.org',
        '@type', 'CollectionPage',
        'name', c.name,
        'description', COALESCE(c.description, ''),
        'breadcrumb', jsonb_build_object(
            '@type', 'BreadcrumbList',
            'itemListElement', COALESCE(ba.elements, '[]'::jsonb)
        ),
        'mainEntity', jsonb_build_object(
            '@type', 'ItemList',
            'numberOfItems', COUNT(pgc.product_group_id),
            'itemListElement', COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        '@type', 'ListItem',
                        'position', item.pos,
                        'url', 'https://pedie.tech/products/' || item.slug,
                        'name', item.name
                    )
                 )
                 FROM (
                     SELECT 
                         p.slug, 
                         pg.name,
                         row_number() OVER (ORDER BY pg.name) as pos
                     FROM public.product_group_categories pgc2
                     JOIN public.product_groups pg ON pgc2.product_group_id = pg.id
                     JOIN public.products p ON p.product_group_id = pg.id
                     WHERE pgc2.category_id = c.id
                       AND p.is_active = true
                 ) item
                ),
                '[]'::jsonb
            )
        )
    ) AS jsonld
FROM public.categories c
LEFT JOIN breadcrumb_agg ba ON ba.category_id = c.id
LEFT JOIN public.product_group_categories pgc ON pgc.category_id = c.id
GROUP BY c.id, c.slug, c.name, c.description, ba.elements;

GRANT SELECT ON public.vw_category_seo_jsonld TO authenticated, anon;

-- 5e. Global SEO JSON-LD View
DROP VIEW IF EXISTS public.vw_global_seo_jsonld CASCADE;
CREATE OR REPLACE VIEW public.vw_global_seo_jsonld
WITH (security_invoker = true) AS
SELECT jsonb_build_object(
    '@context', 'https://schema.org',
    '@type', 'Organization',
    'name', 'Pedie',
    'url', 'https://pedie.tech',
    'logo', 'https://pedie.tech/logo.png',
    'sameAs', jsonb_build_array(
        'https://x.com/thepedie',
        'https://instagram.com/thepedie',
        'https://youtube.com/@thepedie',
        'https://tiktok.com/@thepedie'
    )
) AS organization_jsonld,
jsonb_build_object(
    '@context', 'https://schema.org',
    '@type', 'WebSite',
    'name', 'Pedie',
    'url', 'https://pedie.tech',
    'potentialAction', jsonb_build_object(
        '@type', 'SearchAction',
        'target', jsonb_build_object(
            '@type', 'EntryPoint',
            'urlTemplate', 'https://pedie.tech/search?q={search_term_string}'
        ),
        'query-input', 'required name=search_term_string'
    )
) AS website_jsonld;

GRANT SELECT ON public.vw_global_seo_jsonld TO authenticated, anon;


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
