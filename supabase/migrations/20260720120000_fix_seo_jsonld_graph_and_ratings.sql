-- 20260720120000_fix_seo_jsonld_graph_and_ratings.sql
-- Batch 1 (SEO / structured data). Forward migration (post-alpha.0).
--
-- 1) asset_url(key): resolve raw storage keys to absolute CDN URLs. Used ONLY by the
--    externally-consumed JSON-LD views (Google/social). In-app views keep raw keys; the
--    app resolves them via src/lib/utils/asset.ts. CDN base is env-invariant
--    (stuff.pedie.tech in every env) so it is hardcoded here until a settings table exists.
-- 2) vw_product_seo_jsonld: add schema.org aggregateRating (from vw_product_reviews_stats,
--    omitted when there are no approved reviews), absolute image URLs, absolute canonical urls.
-- 3) vw_order_seo_jsonld: absolute image URLs.
-- 4) vw_global_seo_jsonld: emit ONE valid `jsonld` column
--    ({@context, @graph:[Organization, WebSite]}) instead of two custom-named columns
--    (organization_jsonld/website_jsonld) that parsers cannot read — consistent with the
--    product/category SEO views which already expose a single `jsonld` column.
--
-- Idempotent: functions/views via CREATE OR REPLACE. vw_global_seo_jsonld changes its
-- column set so it is dropped first (leaf view, no DB dependents).

-- ============================================================================
-- asset_url helper
-- ============================================================================
CREATE OR REPLACE FUNCTION public.asset_url(p_key text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
    SELECT CASE
        WHEN p_key IS NULL OR btrim(p_key) = '' THEN 'https://stuff.pedie.tech/products/generic/default.webp'
        WHEN p_key LIKE 'http%' THEN p_key
        ELSE 'https://stuff.pedie.tech/' || ltrim(p_key, '/')
    END
$function$;
GRANT EXECUTE ON FUNCTION public.asset_url(text) TO anon, authenticated, service_role;

-- ============================================================================
-- vw_product_seo_jsonld — ProductGroup + hasVariant, now with aggregateRating,
-- absolute image URLs and absolute canonical urls
-- ============================================================================
CREATE OR REPLACE VIEW public.vw_product_seo_jsonld
WITH (security_invoker = true) AS
SELECT
    p.id AS product_id,
    p.slug AS product_slug,
    (
        jsonb_build_object(
            '@context', 'https://schema.org',
            '@type', 'ProductGroup',
            'name', p.name,
            'description', COALESCE(p.description, ''),
            'image', public.asset_url(p.image),
            'brand', jsonb_build_object('@type', 'Brand', 'name', b.name),
            'url', 'https://pedie.tech/products/' || p.slug,
            'hasVariant', COALESCE(
                (SELECT jsonb_agg(
                    jsonb_build_object(
                        '@type', 'Product',
                        'name', pv.name,
                        'slug', pv.slug,
                        'color', pv.color,
                        'storage', pv.storage,
                        'image', public.asset_url(
                            CASE WHEN pv.images IS NOT NULL AND array_length(pv.images, 1) > 0
                                 THEN pv.images[1] ELSE p.image END
                        ),
                        'offers', COALESCE(
                            (SELECT jsonb_agg(
                                jsonb_build_object(
                                    '@type', 'Offer',
                                    'url', 'https://pedie.tech/products/' || p.slug,
                                    'sku', o.sku,
                                    'price', o.price,
                                    'priceCurrency', 'KES',
                                    'availability', CASE WHEN o.status = 'active'
                                        THEN 'https://schema.org/InStock'
                                        ELSE 'https://schema.org/OutOfStock' END,
                                    'itemCondition', 'https://schema.org/' ||
                                        CASE o.condition
                                            WHEN 'new' THEN 'NewCondition'
                                            WHEN 'premium' THEN 'LikeNewCondition'
                                            WHEN 'excellent' THEN 'RefurbishedCondition'
                                            WHEN 'good' THEN 'RefurbishedCondition'
                                            WHEN 'acceptable' THEN 'UsedCondition'
                                            WHEN 'for_parts' THEN 'DamagedCondition'
                                            ELSE 'RefurbishedCondition'
                                        END
                                )
                                ORDER BY o.price
                            )
                            FROM public.offers o
                            WHERE o.product_id = pv.id AND o.status = 'active'),
                            '[]'::jsonb
                        )
                    )
                    ORDER BY pv.storage, pv.color
                )
                FROM public.product_variants pv
                WHERE pv.product_id = p.id AND pv.is_active = true),
                '[]'::jsonb
            )
        )
        || CASE WHEN rs.total_reviews > 0 THEN jsonb_build_object(
                'aggregateRating', jsonb_build_object(
                    '@type', 'AggregateRating',
                    'ratingValue', rs.average_rating,
                    'reviewCount', rs.total_reviews
                )
           ) ELSE '{}'::jsonb END
    ) AS jsonld
FROM public.products p
JOIN public.brands b ON p.brand_id = b.id
LEFT JOIN public.vw_product_reviews_stats rs ON rs.product_id = p.id
WHERE p.is_active = true
  AND EXISTS (
    SELECT 1 FROM public.product_variants pv
    WHERE pv.product_id = p.id AND pv.is_active = true
  );

GRANT SELECT ON public.vw_product_seo_jsonld TO authenticated, anon;

-- ============================================================================
-- vw_order_seo_jsonld — absolute image URL on itemOffered
-- ============================================================================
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
            WHEN 'bag' THEN 'https://schema.org/OrderDraft'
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
                            'image', COALESCE(public.asset_url(off.images[1]), '')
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

-- ============================================================================
-- vw_global_seo_jsonld — single valid `jsonld` column ({@context, @graph:[...]})
-- Column set changes (2 cols -> 1), so drop first. Leaf view, no DB dependents.
-- ============================================================================
DROP VIEW IF EXISTS public.vw_global_seo_jsonld;
CREATE VIEW public.vw_global_seo_jsonld
WITH (security_invoker = true) AS
SELECT jsonb_build_object(
    '@context', 'https://schema.org',
    '@graph', jsonb_build_array(
        jsonb_build_object(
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
        ),
        jsonb_build_object(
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
        )
    )
) AS jsonld;

GRANT SELECT ON public.vw_global_seo_jsonld TO authenticated, anon;

-- ============================================================================
-- get_search_suggestions — resolve the thumbnail key to an absolute CDN url in
-- the DB (CDN resolution is DB-only; the UI renders the url as-is). The image
-- field is consumed by the search-bar suggestions UI in a follow-up.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_search_suggestions(p_query text)
RETURNS TABLE (
    id uuid,
    name text,
    slug text,
    image text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
    SELECT p.id, p.name, p.slug, public.asset_url(COALESCE((SELECT pv.images[1] FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true AND pv.images[1] IS NOT NULL LIMIT 1), 'products/generic/default.webp')) AS image
    FROM public.products p
    WHERE p.is_active = true
      AND p.fts @@ websearch_to_tsquery('english', p_query)
    LIMIT 5;
$$;
GRANT EXECUTE ON FUNCTION public.get_search_suggestions(text) TO authenticated, anon;
