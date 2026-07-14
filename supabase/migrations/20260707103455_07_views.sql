-- 1. Reviews Stats View
DROP VIEW IF EXISTS public.vw_product_reviews_stats CASCADE;
CREATE OR REPLACE VIEW public.vw_product_reviews_stats
WITH (security_invoker = true) AS
SELECT 
    product_id, 
    COUNT(*)::int4 as total_reviews, 
    ROUND(AVG(rating)::numeric, 1)::float8 as average_rating 
FROM public.reviews 
WHERE status = 'approved' 
GROUP BY product_id;

GRANT SELECT ON public.vw_product_reviews_stats TO authenticated, anon;

-- 2. Storefront PLP (Product List Page) View
DROP VIEW IF EXISTS public.vw_storefront_plp CASCADE;
CREATE OR REPLACE VIEW public.vw_storefront_plp
WITH (security_invoker = true) AS
SELECT
  p.id AS product_id,
  p.name AS product_name,
  p.slug AS product_slug,
  ARRAY[COALESCE(NULLIF(p.image, ''), MIN(NULLIF(pv.images[1], '')), 'products/generic/default.webp')]::text[] AS product_images,
  b.name AS brand_name,
  b.slug AS brand_slug,
  c.name AS category_name,
  c.slug AS category_slug,
  MIN(o.price) AS price_min,
  MAX(o.price) AS price_max,
  COUNT(DISTINCT o.id)::bigint AS offer_count,
  ARRAY(
    SELECT DISTINCT o2.condition::text
    FROM public.product_variants pv2
    JOIN public.offers o2 ON o2.product_id = pv2.id
    WHERE pv2.product_id = p.id
      AND o2.status = 'active'::public.offer_status
      AND o2.quantity > 0
    ORDER BY o2.condition::text
  ) AS conditions,
  ARRAY[COALESCE(NULLIF(p.image, ''), MIN(NULLIF(pv.images[1], '')), 'products/generic/default.webp')]::text[] AS gallery,
  MIN(o.price) AS representative_price,
  (
    SELECT
      CASE
        WHEN d.discount_type = 'percentage'
          THEN d.discount_value::text || '% OFF'
        WHEN d.discount_type = 'fixed'
          THEN 'SAVE KES ' || d.discount_value::integer::text
        ELSE 'DEAL'
      END
    FROM public.product_variants pv_badge
    JOIN public.offers o_badge ON o_badge.product_id = pv_badge.id
    JOIN public.offer_discounts od ON od.offer_id = o_badge.id
    JOIN public.discounts d ON od.discount_id = d.id
    WHERE pv_badge.product_id = p.id
      AND o_badge.status = 'active'::public.offer_status
      AND o_badge.quantity > 0
      AND d.is_active = true
      AND d.valid_from <= now()
      AND (d.valid_through IS NULL OR d.valid_through >= now())
    ORDER BY CASE WHEN d.discount_type = 'percentage' THEN d.discount_value ELSE 0 END DESC
    LIMIT 1
  ) AS discount_badge,
  COALESCE(bool_or(o.quantity > 0), false) AS in_stock
FROM public.products p
JOIN public.product_variants pv ON pv.product_id = p.id
JOIN public.offers o ON o.product_id = pv.id
LEFT JOIN public.brands b ON p.brand_id = b.id
LEFT JOIN public.product_categories pc
  ON p.id = pc.product_id AND pc.is_primary = true
LEFT JOIN public.categories c ON pc.category_id = c.id
WHERE p.is_active = true
  AND pv.is_active = true
  AND (b.id IS NULL OR b.is_active = true)
  AND o.status = 'active'::public.offer_status
  AND o.quantity > 0
GROUP BY
  p.id, p.name, p.slug,
  b.name, b.slug,
  c.name, c.slug;

GRANT SELECT ON public.vw_storefront_plp TO authenticated, anon;

-- 3. Homepage Collections View
DROP VIEW IF EXISTS public.vw_homepage_collections CASCADE;
CREATE OR REPLACE VIEW public.vw_homepage_collections
WITH (security_invoker = true) AS
SELECT
  col.id AS collection_id,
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
  COALESCE(res.item_count, 0)::bigint AS item_count
FROM public.collections col
LEFT JOIN LATERAL (
  SELECT 
    jsonb_agg(sub.item_card ORDER BY sub.rn ASC) AS items,
    COUNT(sub.product_id)::bigint AS item_count
  FROM (
    SELECT 
      jsonb_build_object(
        'product_id', plp.product_id,
        'product_name', plp.product_name,
        'product_slug', plp.product_slug,
        'product_images', plp.product_images,
        'brand_name', plp.brand_name,
        'brand_slug', plp.brand_slug,
        'category_name', plp.category_name,
        'category_slug', plp.category_slug,
        'price_min', plp.price_min,
        'price_max', plp.price_max,
        'offer_count', plp.offer_count,
        'conditions', plp.conditions,
        'gallery', plp.gallery,
        'representative_price', plp.representative_price,
        'discount_badge', plp.discount_badge,
        'in_stock', plp.in_stock
      ) AS item_card,
      plp.product_id,
      ROW_NUMBER() OVER (
        ORDER BY 
          CASE WHEN col.type = 'manual' THEN ci.display_order ELSE 0 END ASC,
          plp.representative_price ASC,
          plp.product_id ASC
      ) AS rn
    FROM public.collection_items ci
    JOIN public.vw_storefront_plp plp ON ci.product_id = plp.product_id
    WHERE ci.collection_id = col.id AND col.type = 'manual'

    UNION ALL

    SELECT 
      jsonb_build_object(
        'product_id', plp.product_id,
        'product_name', plp.product_name,
        'product_slug', plp.product_slug,
        'product_images', plp.product_images,
        'brand_name', plp.brand_name,
        'brand_slug', plp.brand_slug,
        'category_name', plp.category_name,
        'category_slug', plp.category_slug,
        'price_min', plp.price_min,
        'price_max', plp.price_max,
        'offer_count', plp.offer_count,
        'conditions', plp.conditions,
        'gallery', plp.gallery,
        'representative_price', plp.representative_price,
        'discount_badge', plp.discount_badge,
        'in_stock', plp.in_stock
      ) AS item_card,
      plp.product_id,
      ROW_NUMBER() OVER (
        ORDER BY 
          plp.representative_price ASC,
          plp.product_id ASC
      ) AS rn
    FROM public.vw_storefront_plp plp
    WHERE col.type IN ('automatic', 'flash_sale')
      AND (
        col.auto_rules IS NULL 
        OR (col.auto_rules->>'has_discount')::boolean IS DISTINCT FROM true 
        OR plp.discount_badge IS NOT NULL
      )
  ) sub
  WHERE sub.rn <= COALESCE(col.max_items, 12)
) res ON true
WHERE col.is_active = true
  AND (col.starts_at IS NULL OR col.starts_at <= now())
  AND (col.ends_at IS NULL OR col.ends_at >= now())
ORDER BY col.display_order ASC;

GRANT SELECT ON public.vw_homepage_collections TO authenticated, anon;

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
    COALESCE(
        NULLIF(off.images, '{}'::text[]),
        ARRAY[COALESCE(NULLIF(pv.images[1], ''), 'products/generic/default.webp')]::text[]
    ) AS offer_images,
    off.msrp,
    off.list_price,
    off.price,
    off.offer_type,
    off.source_url
FROM public.order_items oi
JOIN public.orders o ON oi.order_id = o.id
JOIN public.offers off ON oi.offer_id = off.id
JOIN public.product_variants pv ON off.product_id = pv.id
JOIN public.products p ON pv.product_id = p.id
LEFT JOIN public.brands b ON p.brand_id = b.id
LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = true
LEFT JOIN public.categories c ON pc.category_id = c.id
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
        o.discount_id,
        COALESCE(SUM(oi.quantity * off.price), 0) AS subtotal,
        0 AS deposit_amount,
        0 AS shipping_cost
    FROM public.orders o
    LEFT JOIN public.order_items oi ON o.id = oi.order_id
    LEFT JOIN public.offers off ON oi.offer_id = off.id
    WHERE o.status = 'draft'::public.order_status
    GROUP BY o.id, o.user_id, o.sid, o.discount_id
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
            WHEN d.discount_type = 'percentage' THEN (bt.subtotal * d.discount_value / 100.0)
            WHEN d.discount_type = 'fixed' THEN d.discount_value
            ELSE 0
        END, 
        bt.subtotal
    ), 0) AS discount_total,
    GREATEST(0, bt.subtotal - COALESCE(LEAST(
        CASE 
            WHEN d.discount_type = 'percentage' THEN (bt.subtotal * d.discount_value / 100.0)
            WHEN d.discount_type = 'fixed' THEN d.discount_value
            ELSE 0
        END, 
        bt.subtotal
    ), 0) - bt.deposit_amount) AS balance_due
FROM base_totals bt
LEFT JOIN public.discounts d ON bt.discount_id = d.id;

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
                            'name', p.name,
                            'sku', off.sku,
                            'image', COALESCE(off.images[1], '')
                        )
                    )
                )
                FROM public.order_items oi
                JOIN public.offers off ON oi.offer_id = off.id
                JOIN public.product_variants pv ON off.product_id = pv.id
                JOIN public.products p ON pv.product_id = p.id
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
    pv.id AS product_variant_id,
    pv.slug AS product_variant_slug,
    p.id AS product_id,
    p.slug AS product_slug,
    jsonb_build_object(
        '@context', 'https://schema.org',
        '@type', 'Product',
        'name', p.name,
        'description', COALESCE(p.description, ''),
        'image', 'https://stuff.pedie.tech/' || COALESCE(
            (SELECT off.images[1]
              FROM public.offers off
              WHERE off.product_id = pv.id
                AND off.status = 'active'
              ORDER BY off.list_price ASC
              LIMIT 1),
            pv.images[1],
            ''
        ),
        'sku', (SELECT off.sku
                FROM public.offers off
                WHERE off.product_id = pv.id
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
                'value', pv.storage
            ),
            jsonb_build_object(
                '@type', 'PropertyValue',
                'name', 'Color',
                'value', pv.color
            )
        ),
        'offers', COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    '@type', 'Offer',
                    'url', 'https://pedie.tech/products/' || pv.slug,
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
            WHERE off.product_id = pv.id
              AND off.status = 'active'
            ),
            '[]'::jsonb
        ),
        'aggregateRating', CASE
            WHEN COALESCE(p.review_count, 0) > 0 THEN
                jsonb_build_object(
                    '@type', 'AggregateRating',
                    'ratingValue', p.average_rating,
                    'reviewCount', p.review_count,
                    'bestRating', 5
                )
            ELSE NULL
        END
    ) AS jsonld
FROM public.product_variants pv
JOIN public.products p ON pv.product_id = p.id
JOIN public.brands b ON p.brand_id = b.id
WHERE pv.is_active = true;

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
            'numberOfItems', COUNT(pc.product_id),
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
                         p.name,
                         row_number() OVER (ORDER BY p.name) as pos
                     FROM public.product_categories pc2
                     JOIN public.products p ON pc2.product_id = p.id
                     WHERE pc2.category_id = c.id
                       AND p.is_active = true
                 ) item
                ),
                '[]'::jsonb
            )
        )
    ) AS jsonld
FROM public.categories c
LEFT JOIN breadcrumb_agg ba ON ba.category_id = c.id
LEFT JOIN public.product_categories pc ON pc.category_id = c.id
WHERE c.show_in_nav = true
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
    p.id AS product_id,
    p.name AS group_name,
    p.slug AS group_slug,
    p.is_active,
    COUNT(DISTINCT pv.id)::integer AS total_variants,
    COUNT(o.id)::integer AS total_offers,
    COALESCE(SUM(o.quantity), 0)::integer AS total_physical_stock,
    COALESCE(SUM(o.landed_cost * o.quantity), 0)::numeric AS total_capital_invested,
    MIN(o.list_price)::numeric AS min_checkout_price,
    MAX(o.list_price)::numeric AS max_checkout_price
FROM public.products p
LEFT JOIN public.product_variants pv ON p.id = pv.product_id
LEFT JOIN public.offers o ON pv.id = o.product_id AND o.status = 'active'::public.offer_status
WHERE public.is_admin()
GROUP BY p.id, p.name, p.slug, p.is_active;

REVOKE ALL ON public.vw_admin_inventory_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_inventory_grid TO authenticated;

-- 7. Administrative Products Grid View
DROP VIEW IF EXISTS public.vw_admin_products_grid CASCADE;
CREATE OR REPLACE VIEW public.vw_admin_products_grid 
WITH (security_invoker = true) AS
SELECT 
    pv.id AS product_variant_id,
    pv.product_id,
    p.name AS group_name,
    pv.name AS variant_name,
    pv.slug AS variant_slug,
    pv.storage,
    pv.color,
    pv.is_active,
    COUNT(o.id)::integer AS total_offers,
    COALESCE(SUM(o.quantity), 0)::integer AS total_stock,
    MIN(o.list_price)::numeric AS min_checkout_price,
    MAX(o.list_price)::numeric AS max_checkout_price
FROM public.product_variants pv
JOIN public.products p ON pv.product_id = p.id
LEFT JOIN public.offers o ON pv.id = o.product_id AND o.status = 'active'::public.offer_status
WHERE public.is_admin()
GROUP BY pv.id, pv.product_id, p.name, pv.name, pv.slug, pv.storage, pv.color, pv.is_active;

REVOKE ALL ON public.vw_admin_products_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_products_grid TO authenticated;
