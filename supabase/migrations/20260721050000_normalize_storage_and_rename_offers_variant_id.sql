-- 20260721050000_normalize_storage_and_rename_offers_variant_id.sql
-- Batch 2c: data integrity — storage normalization + offers column rename.
--
-- 1) Normalize product_variants.storage to short form ("256GB" not "256 GB").
--    Adds a CHECK constraint to prevent re-introduction.
-- 2) Rename offers.product_id -> variant_id (the FK already references
--    product_variants.id; the column name was misleading). Cascades through
--    every view and RPC that joins on it.

-- ============================================================================
-- 1. Storage normalization
-- ============================================================================

-- Normalize existing values: strip the space between number and unit
UPDATE public.product_variants
SET storage = REPLACE(storage, ' GB', 'GB')
WHERE storage LIKE '% GB';

UPDATE public.product_variants
SET storage = REPLACE(storage, ' TB', 'TB')
WHERE storage LIKE '% TB';

-- Prevent re-introduction of spaced values
ALTER TABLE public.product_variants
ADD CONSTRAINT product_variants_storage_no_spaces
CHECK (storage !~ ' [KMGT]B$');

-- ============================================================================
-- 2. Rename offers.product_id -> variant_id
-- ============================================================================

-- 2a. Rename the column (FK constraint auto-follows)
ALTER TABLE public.offers RENAME COLUMN product_id TO variant_id;

-- 2b. Rename the FK constraint for clarity
ALTER TABLE public.offers
RENAME CONSTRAINT offers_product_id_fkey TO offers_variant_id_fkey;

-- ============================================================================
-- 2c. Recreate vw_storefront_plp (CASCADE drops its dependents too)
-- ============================================================================
DROP VIEW IF EXISTS public.vw_storefront_plp CASCADE;

CREATE VIEW public.vw_storefront_plp
WITH (security_invoker = true) AS
SELECT p.id AS product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    ARRAY[asset_url(COALESCE(NULLIF(p.image, ''::text), min(NULLIF(pv.images[1], ''::text)), 'products/generic/default.webp'::text))] AS product_images,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.name AS category_name,
    c.slug AS category_slug,
    min(o.price) AS price_min,
    max(o.price) AS price_max,
    count(DISTINCT o.id) AS offer_count,
    ARRAY( SELECT DISTINCT (o2.condition)::text AS condition
           FROM (product_variants pv2
             JOIN offers o2 ON ((o2.variant_id = pv2.id)))
          WHERE ((pv2.product_id = p.id) AND (o2.status = 'active'::offer_status) AND (o2.quantity > 0))
          ORDER BY (o2.condition)::text) AS conditions,
    min(o.price) AS representative_price,
    ( SELECT
                CASE
                    WHEN (d.discount_type = 'percentage'::text) THEN (TRIM(TRAILING '.'::text FROM TRIM(TRAILING '0'::text FROM (d.discount_value)::text)) || '% OFF'::text)
                    WHEN (d.discount_type = 'fixed'::text) THEN ('SAVE KES '::text || ((d.discount_value)::integer)::text)
                    ELSE 'DEAL'::text
                END AS "case"
           FROM (((product_variants pv_badge
             JOIN offers o_badge ON ((o_badge.variant_id = pv_badge.id)))
             JOIN offer_discounts od ON ((od.offer_id = o_badge.id)))
             JOIN discounts d ON ((od.discount_id = d.id)))
          WHERE ((pv_badge.product_id = p.id) AND (o_badge.status = 'active'::offer_status) AND (o_badge.quantity > 0) AND (d.is_active = true) AND (d.valid_from <= now()) AND ((d.valid_through IS NULL) OR (d.valid_through >= now())))
          ORDER BY
                CASE
                    WHEN (d.discount_type = 'percentage'::text) THEN d.discount_value
                    ELSE (0)::numeric
                END DESC
         LIMIT 1) AS discount_badge,
    COALESCE(bool_or((o.quantity > 0)), false) AS in_stock
   FROM (((((products p
     JOIN product_variants pv ON ((pv.product_id = p.id)))
     JOIN offers o ON ((o.variant_id = pv.id)))
     LEFT JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN product_categories pc ON (((p.id = pc.product_id) AND (pc.is_primary = true))))
     LEFT JOIN categories c ON ((pc.category_id = c.id)))
  WHERE ((p.is_active = true) AND (pv.is_active = true) AND ((b.id IS NULL) OR (b.is_active = true)) AND (o.status = 'active'::offer_status) AND (o.quantity > 0))
  GROUP BY p.id, p.name, p.slug, b.name, b.slug, c.name, c.slug;;
GRANT SELECT ON public.vw_storefront_plp TO authenticated, anon;

-- ============================================================================
-- 2d. Recreate other views that referenced offers.product_id
-- ============================================================================

CREATE OR REPLACE VIEW public.vw_storefront_bag_items
WITH (security_invoker = true) AS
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
    offer_image_urls(off.images, pv.images, p.image) AS offer_images,
    off.msrp,
    off.list_price,
    off.price,
    off.offer_type,
    off.source_url
   FROM (((((((order_items oi
     JOIN orders o ON ((oi.order_id = o.id)))
     JOIN offers off ON ((oi.offer_id = off.id)))
     JOIN product_variants pv ON ((off.variant_id = pv.id)))
     JOIN products p ON ((pv.product_id = p.id)))
     LEFT JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN product_categories pc ON (((p.id = pc.product_id) AND (pc.is_primary = true))))
     LEFT JOIN categories c ON ((pc.category_id = c.id)))
  WHERE (o.status = ANY (ARRAY['bag'::order_status, 'payment_due'::order_status]));;
GRANT SELECT ON public.vw_storefront_bag_items TO authenticated, anon;

CREATE OR REPLACE VIEW public.vw_admin_inventory_grid
WITH (security_invoker = true) AS
SELECT p.id AS product_id,
    p.name AS group_name,
    p.slug AS group_slug,
    p.is_active,
    (count(DISTINCT pv.id))::integer AS total_variants,
    (count(o.id))::integer AS total_offers,
    (COALESCE(sum(o.quantity), (0)::bigint))::integer AS total_physical_stock,
    COALESCE(sum((o.landed_cost * (o.quantity)::numeric)), (0)::numeric) AS total_capital_invested,
    min(o.list_price) AS min_checkout_price,
    max(o.list_price) AS max_checkout_price
   FROM ((products p
     LEFT JOIN product_variants pv ON ((p.id = pv.product_id)))
     LEFT JOIN offers o ON (((pv.id = o.variant_id) AND (o.status = 'active'::offer_status))))
  WHERE is_admin()
  GROUP BY p.id, p.name, p.slug, p.is_active;;
GRANT SELECT ON public.vw_admin_inventory_grid TO authenticated, anon;

CREATE OR REPLACE VIEW public.vw_admin_products_grid
WITH (security_invoker = true) AS
SELECT pv.id AS product_variant_id,
    pv.product_id,
    p.name AS group_name,
    pv.name AS variant_name,
    pv.slug AS variant_slug,
    pv.storage,
    pv.color,
    pv.is_active,
    (count(o.id))::integer AS total_offers,
    (COALESCE(sum(o.quantity), (0)::bigint))::integer AS total_stock,
    min(o.list_price) AS min_checkout_price,
    max(o.list_price) AS max_checkout_price
   FROM ((product_variants pv
     JOIN products p ON ((pv.product_id = p.id)))
     LEFT JOIN offers o ON (((pv.id = o.variant_id) AND (o.status = 'active'::offer_status))))
  WHERE is_admin()
  GROUP BY pv.id, pv.product_id, p.name, pv.name, pv.slug, pv.storage, pv.color, pv.is_active;;
GRANT SELECT ON public.vw_admin_products_grid TO authenticated, anon;

CREATE OR REPLACE VIEW public.vw_product_seo_jsonld
WITH (security_invoker = true) AS
SELECT p.id AS product_id,
    p.slug AS product_slug,
    (jsonb_build_object('@context', 'https://schema.org', '@type', 'ProductGroup', 'name', p.name, 'description', COALESCE(p.description, ''::text), 'image', asset_url(p.image), 'brand', jsonb_build_object('@type', 'Brand', 'name', b.name), 'url', ('https://pedie.tech/products/'::text || p.slug), 'hasVariant', COALESCE(( SELECT jsonb_agg(jsonb_build_object('@type', 'Product', 'name', pv.name, 'slug', pv.slug, 'color', pv.color, 'storage', pv.storage, 'image', asset_url(
                CASE
                    WHEN ((pv.images IS NOT NULL) AND (array_length(pv.images, 1) > 0)) THEN pv.images[1]
                    ELSE p.image
                END), 'offers', COALESCE(( SELECT jsonb_agg(jsonb_build_object('@type', 'Offer', 'url', ('https://pedie.tech/products/'::text || p.slug), 'sku', o.sku, 'price', o.price, 'priceCurrency', 'KES', 'availability',
                        CASE
                            WHEN (o.status = 'active'::offer_status) THEN 'https://schema.org/InStock'::text
                            ELSE 'https://schema.org/OutOfStock'::text
                        END, 'itemCondition', ('https://schema.org/'::text ||
                        CASE o.condition
                            WHEN 'new'::condition_grade THEN 'NewCondition'::text
                            WHEN 'premium'::condition_grade THEN 'LikeNewCondition'::text
                            WHEN 'excellent'::condition_grade THEN 'RefurbishedCondition'::text
                            WHEN 'good'::condition_grade THEN 'RefurbishedCondition'::text
                            WHEN 'acceptable'::condition_grade THEN 'UsedCondition'::text
                            WHEN 'for_parts'::condition_grade THEN 'DamagedCondition'::text
                            ELSE 'RefurbishedCondition'::text
                        END)) ORDER BY o.price) AS jsonb_agg
                   FROM offers o
                  WHERE ((o.variant_id = pv.id) AND (o.status = 'active'::offer_status))), '[]'::jsonb)) ORDER BY pv.storage, pv.color) AS jsonb_agg
           FROM product_variants pv
          WHERE ((pv.product_id = p.id) AND (pv.is_active = true))), '[]'::jsonb)) ||
        CASE
            WHEN (rs.total_reviews > 0) THEN jsonb_build_object('aggregateRating', jsonb_build_object('@type', 'AggregateRating', 'ratingValue', rs.average_rating, 'reviewCount', rs.total_reviews))
            ELSE '{}'::jsonb
        END) AS jsonld
   FROM ((products p
     JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN vw_product_reviews_stats rs ON ((rs.product_id = p.id)))
  WHERE ((p.is_active = true) AND (EXISTS ( SELECT 1
           FROM product_variants pv
          WHERE ((pv.product_id = p.id) AND (pv.is_active = true)))));;
GRANT SELECT ON public.vw_product_seo_jsonld TO authenticated, anon;

CREATE OR REPLACE VIEW public.vw_order_seo_jsonld
WITH (security_invoker = true) AS
SELECT id AS order_id,
    jsonb_build_object('@context', 'https://schema.org', '@type', 'Order', 'merchant', jsonb_build_object('@type', 'Organization', 'name', 'Pedie', 'url', 'https://pedie.tech'), 'orderNumber', order_number, 'orderDate', created_at, 'orderStatus',
        CASE status
            WHEN 'bag'::order_status THEN 'https://schema.org/OrderDraft'::text
            WHEN 'abandoned'::order_status THEN 'https://schema.org/OrderCancelled'::text
            WHEN 'payment_due'::order_status THEN 'https://schema.org/OrderPaymentDue'::text
            WHEN 'processing'::order_status THEN 'https://schema.org/OrderProcessing'::text
            WHEN 'fulfilled'::order_status THEN 'https://schema.org/OrderDelivered'::text
            WHEN 'cancelled'::order_status THEN 'https://schema.org/OrderCancelled'::text
            WHEN 'refunded'::order_status THEN 'https://schema.org/OrderReturned'::text
            ELSE 'https://schema.org/OrderPaymentDue'::text
        END, 'priceCurrency', currency, 'price', total_amount, 'acceptedOffer', COALESCE(( SELECT jsonb_agg(jsonb_build_object('@type', 'Offer', 'price', oi.unit_price, 'priceCurrency', o.currency, 'eligibleQuantity', jsonb_build_object('@type', 'QuantitativeValue', 'value', oi.quantity), 'itemOffered', jsonb_build_object('@type', 'Product', 'name', p.name, 'sku', off.sku, 'image', COALESCE(asset_url(off.images[1]), ''::text)))) AS jsonb_agg
           FROM (((order_items oi
             JOIN offers off ON ((oi.offer_id = off.id)))
             JOIN product_variants pv ON ((off.variant_id = pv.id)))
             JOIN products p ON ((pv.product_id = p.id)))
          WHERE (oi.order_id = o.id)), '[]'::jsonb), 'customer', jsonb_build_object('@type', 'Person', 'email', COALESCE(contact_email, ''::text), 'telephone', COALESCE(contact_phone, ''::text)), 'shippingAddress',
        CASE
            WHEN (shipping_address IS NOT NULL) THEN jsonb_build_object('@type', 'PostalAddress', 'name', (shipping_address ->> 'recipient_name'::text), 'telephone', (shipping_address ->> 'recipient_phone'::text), 'streetAddress', (shipping_address ->> 'road_or_street'::text), 'addressLocality', (shipping_address ->> 'city_or_town'::text), 'addressRegion', (shipping_address ->> 'county'::text), 'addressCountry', COALESCE((shipping_address ->> 'address_country'::text), 'KE'::text), 'description', (shipping_address ->> 'landmark'::text))
            ELSE NULL::jsonb
        END, 'billingAddress',
        CASE
            WHEN (billing_address IS NOT NULL) THEN jsonb_build_object('@type', 'PostalAddress', 'name', (billing_address ->> 'recipient_name'::text), 'telephone', (billing_address ->> 'recipient_phone'::text), 'streetAddress', (billing_address ->> 'road_or_street'::text), 'addressLocality', (billing_address ->> 'city_or_town'::text), 'addressRegion', (billing_address ->> 'county'::text), 'addressCountry', COALESCE((billing_address ->> 'address_country'::text), 'KE'::text), 'description', (billing_address ->> 'landmark'::text))
            ELSE NULL::jsonb
        END, 'discount',
        CASE
            WHEN (discount_amount > (0)::numeric) THEN jsonb_build_object('@type', 'MonetaryAmount', 'value', discount_amount, 'currency', currency)
            ELSE NULL::jsonb
        END, 'paymentMethod',
        CASE payment_method
            WHEN 'mpesa'::payment_method THEN 'M-Pesa'::text
            WHEN 'paypal'::payment_method THEN 'PayPal'::text
            ELSE (payment_method)::text
        END) AS jsonld
   FROM orders o;;
GRANT SELECT ON public.vw_order_seo_jsonld TO authenticated, anon;

-- ============================================================================
-- 2e. Recreate views dropped by CASCADE (no offers column refs, just
--     dependencies on vw_storefront_plp which was recreated above)
-- ============================================================================

CREATE OR REPLACE VIEW public.vw_homepage_collections
WITH (security_invoker = true) AS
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
    COALESCE(res.item_count, (0)::bigint) AS item_count
   FROM (collections col
     LEFT JOIN LATERAL ( SELECT jsonb_agg(sub.item_card ORDER BY sub.rn) AS items,
            count(sub.product_id) AS item_count
           FROM ( SELECT jsonb_build_object('product_id', plp.product_id, 'product_name', plp.product_name, 'product_slug', plp.product_slug, 'product_images', plp.product_images, 'brand_name', plp.brand_name, 'brand_slug', plp.brand_slug, 'category_name', plp.category_name, 'category_slug', plp.category_slug, 'price_min', plp.price_min, 'price_max', plp.price_max, 'offer_count', plp.offer_count, 'conditions', plp.conditions, 'representative_price', plp.representative_price, 'discount_badge', plp.discount_badge, 'in_stock', plp.in_stock) AS item_card,
                    plp.product_id,
                    row_number() OVER (ORDER BY
                        CASE
                            WHEN (col.type = 'manual'::collection_type) THEN ci.display_order
                            ELSE 0
                        END, plp.representative_price, plp.product_id) AS rn
                   FROM (collection_items ci
                     JOIN vw_storefront_plp plp ON ((ci.product_id = plp.product_id)))
                  WHERE ((ci.collection_id = col.id) AND (col.type = 'manual'::collection_type))
                UNION ALL
                 SELECT jsonb_build_object('product_id', plp.product_id, 'product_name', plp.product_name, 'product_slug', plp.product_slug, 'product_images', plp.product_images, 'brand_name', plp.brand_name, 'brand_slug', plp.brand_slug, 'category_name', plp.category_name, 'category_slug', plp.category_slug, 'price_min', plp.price_min, 'price_max', plp.price_max, 'offer_count', plp.offer_count, 'conditions', plp.conditions, 'representative_price', plp.representative_price, 'discount_badge', plp.discount_badge, 'in_stock', plp.in_stock) AS item_card,
                    plp.product_id,
                    row_number() OVER (ORDER BY plp.representative_price, plp.product_id) AS rn
                   FROM vw_storefront_plp plp
                  WHERE ((col.type = ANY (ARRAY['automatic'::collection_type, 'flash_sale'::collection_type])) AND ((col.auto_rules IS NULL) OR (((col.auto_rules ->> 'has_discount'::text))::boolean IS DISTINCT FROM true) OR (plp.discount_badge IS NOT NULL)))) sub
          WHERE (sub.rn <= COALESCE(col.max_items, 12))) res ON (true))
  WHERE ((col.is_active = true) AND ((col.starts_at IS NULL) OR (col.starts_at <= now())) AND ((col.ends_at IS NULL) OR (col.ends_at >= now())))
  ORDER BY col.display_order;;
GRANT SELECT ON public.vw_homepage_collections TO authenticated, anon;

-- vw_collection_seo_jsonld uses collection_product_ids() which reads
-- vw_storefront_plp; recreating unchanged.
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

-- ============================================================================
-- 2f. Recreate RPCs that referenced offers.product_id
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_pdp_data(text);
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
                                WHERE o.variant_id = pv.id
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
GRANT EXECUTE ON FUNCTION public.get_pdp_data(text) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_top_brands(integer);
CREATE OR REPLACE FUNCTION public.get_top_brands(limit_count integer DEFAULT 6)
 RETURNS TABLE(id uuid, name text, slug text, logo text, website text, is_active boolean, sort_order integer, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT b.id, b.name, b.slug, public.asset_url(b.logo) AS logo, b.website, b.is_active, b.sort_order, b.created_at, b.updated_at
    FROM public.brands b
    JOIN public.products p ON b.id = p.brand_id
    JOIN public.product_variants pv ON p.id = pv.product_id
    JOIN public.offers o ON pv.id = o.variant_id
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

DROP FUNCTION IF EXISTS public.get_order_receipt_json(uuid);
CREATE OR REPLACE FUNCTION public.get_order_receipt_json(p_order_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_receipt json;
BEGIN
    RAISE LOG 'get_order_receipt_json: order=%', p_order_id;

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
                        'product_name', p.name,
                        'offer_images', off.images,
                        'sku', off.sku
                    )
                )
                FROM public.order_items oi
                LEFT JOIN public.offers off ON oi.offer_id = off.id
                LEFT JOIN public.product_variants pv ON off.variant_id = pv.id
                LEFT JOIN public.products p ON pv.product_id = p.id
                WHERE oi.order_id = o.id
            ),
            '[]'::json
        )
    ) INTO v_receipt
    FROM public.orders o
    LEFT JOIN public.profiles p ON o.user_id = p.id
    WHERE o.id = p_order_id AND (o.user_id IS NULL OR o.user_id = auth.uid() OR public.is_admin());

    IF NOT FOUND THEN
        RAISE LOG 'get_order_receipt_json: DENIED. No order=% with uid=%', p_order_id, auth.uid();
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    RETURN v_receipt;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_order_receipt_json(uuid) TO anon, authenticated, service_role;
